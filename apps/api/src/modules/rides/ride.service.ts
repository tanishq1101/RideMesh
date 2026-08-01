import { randomUUID } from 'node:crypto';
import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type RideStatus as PrismaRideStatus } from '@prisma/client';
import type {
  ActiveRidesResponse,
  RideStatus,
  RideView,
} from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { MaskedCallService } from '../masked-calls/masked-call.service';
import { NotificationService } from '../notifications/notification.service';
import { ProviderRegistry } from '../providers/provider-registry.service';
import { RideStateMachine } from './ride-state-machine';

const RIDE_INCLUDE = {
  provider: true,
  booking: {
    include: {
      quote: { include: { searchRequest: true } },
    },
  },
  statusEvents: { orderBy: { occurredAt: 'asc' as const } },
} satisfies Prisma.RideInclude;

type RideWithContext = Prisma.RideGetPayload<{ include: typeof RIDE_INCLUDE }>;

@Injectable()
export class RideService {
  private readonly logger = new Logger(RideService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
    private readonly stateMachine: RideStateMachine,
    private readonly providers: ProviderRegistry,
    private readonly notifications: NotificationService,
    private readonly maskedCalls: MaskedCallService,
    private readonly config: ConfigService,
  ) {}

  async ensureFromBooking(
    userId: string,
    bookingId: string,
    providerStatus: string,
  ): Promise<RideView> {
    const existing = await this.prisma.ride.findUnique({
      where: { bookingId },
      include: RIDE_INCLUDE,
    });
    if (existing !== null) {
      if (existing.userId !== userId) throw new NotFoundException('Ride was not found');
      return this.toView(existing);
    }
    const booking = await this.prisma.booking.findFirst({
      where: {
        id: bookingId,
        userId,
        bookingMethod: 'API',
        status: { in: ['REQUESTED', 'CONFIRMED'] },
      },
      select: { id: true, providerId: true },
    });
    if (booking === null) {
      throw new ConflictException('Only accepted API bookings can create rides');
    }
    const initialStatus = this.normaliseProviderStatus(providerStatus) ?? 'CONFIRMED';
    const eventHash = this.sensitiveData.secretHash(
      `${bookingId}:initial:${initialStatus}`,
      'ride-status-event',
    );
    let created: RideWithContext;
    let wasCreated = true;
    try {
      created = await this.prisma.$transaction(async (transaction) => {
        const ride = await transaction.ride.create({
          data: {
            userId,
            bookingId,
            providerId: booking.providerId,
            status: initialStatus as PrismaRideStatus,
            ...(initialStatus === 'DRIVER_ASSIGNED'
              ? this.sandboxDriverData()
              : {}),
          },
        });
        await transaction.rideStatusEvent.create({
          data: {
            rideId: ride.id,
            status: initialStatus as PrismaRideStatus,
            externalEventHash: eventHash,
            payloadCiphertext: this.sensitiveData.encrypt(
              JSON.stringify({ source: 'BOOKING', sandbox: true }),
            ),
            occurredAt: new Date(),
          },
        });
        await transaction.auditEvent.create({
          data: {
            userId,
            actorType: 'SYSTEM',
            action: 'RIDE_CREATED',
            entityType: 'Ride',
            entityId: ride.id,
            outcome: 'SUCCESS',
            metadata: { bookingId, status: initialStatus, sandbox: true },
          },
        });
        return transaction.ride.findUniqueOrThrow({
          where: { id: ride.id },
          include: RIDE_INCLUDE,
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        wasCreated = false;
        created = await this.prisma.ride.findUniqueOrThrow({
          where: { bookingId },
          include: RIDE_INCLUDE,
        });
      } else {
        throw error;
      }
    }
    if (wasCreated) {
      await this.notifySafely(created.userId, created.id, initialStatus);
    }
    return this.toView(created);
  }

  async cancelFromBooking(
    userId: string,
    bookingId: string,
  ): Promise<RideView | null> {
    const ride = await this.prisma.ride.findFirst({
      where: { userId, bookingId, deletedAt: null },
      include: RIDE_INCLUDE,
    });
    if (ride === null) return null;
    if (ride.status === 'CANCELLED') return this.toView(ride);
    return this.transition(
      ride,
      'CANCELLED',
      `booking-cancelled:${bookingId}:${ride.version + 1}`,
      new Date(),
      'BOOKING_CANCELLATION',
    );
  }

  async assertBookingCancellable(
    userId: string,
    bookingId: string,
  ): Promise<void> {
    const ride = await this.prisma.ride.findFirst({
      where: { userId, bookingId, deletedAt: null },
      select: { status: true },
    });
    if (
      ride !== null &&
      ['COMPLETED', 'CANCELLED', 'FAILED'].includes(ride.status)
    ) {
      throw new ConflictException({
        code: 'RIDE_NOT_CANCELLABLE',
        message: `A ${ride.status.toLowerCase()} ride cannot be cancelled`,
      });
    }
  }

  async listActive(userId: string): Promise<ActiveRidesResponse> {
    const rides = await this.prisma.ride.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { notIn: ['COMPLETED', 'CANCELLED', 'FAILED'] },
      },
      include: RIDE_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    const views = rides.map((ride) => this.toView(ride));
    const providerIds = [...new Set(views.map((ride) => ride.providerId))];
    return {
      rides: views,
      concurrencyWarning:
        views.length > 1
          ? {
              activeRideCount: views.length,
              providerIds,
              message:
                'Multiple sandbox rides are active. Each provider and booking has an independent event stream.',
            }
          : null,
    };
  }

  async get(userId: string, rideId: string): Promise<RideView> {
    const ride = await this.findOwned(userId, rideId);
    return this.toView(ride);
  }

  async reconcile(userId: string, rideId: string): Promise<RideView> {
    const ride = await this.findOwned(userId, rideId);
    const reference = ride.booking.externalReferenceCiphertext;
    if (reference === null) {
      throw new ConflictException('Ride has no provider booking reference');
    }
    const adapter = this.providers.getAdapter(ride.provider.code);
    if (adapter === undefined) throw new BadGatewayException('Provider is unavailable');
    const result = await adapter.getBookingStatus(
      this.sensitiveData.decrypt(reference),
    );
    if (!result.ok) {
      throw new BadGatewayException({ code: result.code, message: result.message });
    }
    const target = this.normaliseProviderStatus(result.value.status);
    if (target === null) {
      throw new BadGatewayException({
        code: 'INVALID_PROVIDER_RESPONSE',
        message: 'Provider returned an unsupported ride status',
      });
    }
    return this.transition(
      ride,
      target,
      `provider:${ride.provider.code}:${result.value.status}:${result.value.occurredAt.toISOString()}`,
      result.value.occurredAt,
      'PROVIDER_RECONCILIATION',
    );
  }

  async advanceSandbox(userId: string, rideId: string): Promise<RideView> {
    if (this.config.get<string>('NODE_ENV') === 'production') {
      throw new ForbiddenException('Sandbox progression is disabled in production');
    }
    const ride = await this.findOwned(userId, rideId);
    const next = this.stateMachine.nextSandboxStatus(ride.status);
    if (next === null) {
      throw new ConflictException('Ride is already in a terminal state');
    }
    return this.transition(
      ride,
      next,
      `sandbox:${ride.id}:${ride.version + 1}:${next}:${randomUUID()}`,
      new Date(),
      'SANDBOX_ADVANCE',
    );
  }

  private async transition(
    ride: RideWithContext,
    target: RideStatus,
    externalEventId: string,
    occurredAt: Date,
    source: string,
  ): Promise<RideView> {
    this.stateMachine.assertTransition(ride.status, target);
    if (ride.status === target) return this.toView(ride);
    const terminal = this.stateMachine.isTerminal(target);
    const eventHash = this.sensitiveData.secretHash(
      externalEventId,
      'ride-status-event',
    );
    const updated = await this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.ride.updateMany({
        where: {
          id: ride.id,
          userId: ride.userId,
          version: ride.version,
          status: ride.status,
        },
        data: {
          status: target as PrismaRideStatus,
          version: { increment: 1 },
          ...(target === 'DRIVER_ASSIGNED' ? this.sandboxDriverData() : {}),
          ...(target === 'IN_PROGRESS' ? { startedAt: occurredAt } : {}),
          ...(target === 'COMPLETED' ? { completedAt: occurredAt } : {}),
          ...(target === 'CANCELLED' ? { cancelledAt: occurredAt } : {}),
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException({
          code: 'RIDE_VERSION_CONFLICT',
          message: 'Ride changed while this event was being applied',
        });
      }
      await transaction.rideStatusEvent.create({
        data: {
          rideId: ride.id,
          status: target as PrismaRideStatus,
          externalEventHash: eventHash,
          payloadCiphertext: this.sensitiveData.encrypt(
            JSON.stringify({ source, sandbox: true }),
          ),
          occurredAt,
        },
      });
      await transaction.auditEvent.create({
        data: {
          userId: ride.userId,
          actorType: source === 'SANDBOX_ADVANCE' ? 'USER' : 'PROVIDER',
          action: 'RIDE_STATUS_CHANGED',
          entityType: 'Ride',
          entityId: ride.id,
          outcome: 'SUCCESS',
          metadata: {
            from: ride.status,
            to: target,
            source,
            bookingId: ride.bookingId,
            sandbox: true,
          },
        },
      });
      return transaction.ride.findUniqueOrThrow({
        where: { id: ride.id },
        include: RIDE_INCLUDE,
      });
    });
    if (terminal) await this.maskedCalls.revokeForRide(ride.id);
    await this.notifySafely(ride.userId, ride.id, target);
    return this.toView(updated);
  }

  private findOwned(userId: string, rideId: string): Promise<RideWithContext> {
    return this.prisma.ride
      .findFirst({
        where: { id: rideId, userId, deletedAt: null },
        include: RIDE_INCLUDE,
      })
      .then((ride) => {
        if (ride === null) throw new NotFoundException('Ride was not found');
        return ride;
      });
  }

  private normaliseProviderStatus(status: string): RideStatus | null {
    const normalised = status.toUpperCase();
    return [
      'REQUESTED',
      'CONFIRMED',
      'DRIVER_ASSIGNED',
      'DRIVER_ARRIVING',
      'DRIVER_ARRIVED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
      'FAILED',
    ].includes(normalised)
      ? (normalised as RideStatus)
      : null;
  }

  private sandboxDriverData() {
    return {
      driverNameCiphertext: this.sensitiveData.encrypt('Sandbox Driver'),
      driverRating: 4.9,
      vehicleModel: 'Sandbox Vehicle',
      vehicleColour: 'Purple',
      registrationCiphertext: this.sensitiveData.encrypt('SANDBOX-0000'),
      pickupEtaMinutes: 4,
    };
  }

  private async notifySafely(
    userId: string,
    rideId: string,
    status: RideStatus,
  ): Promise<void> {
    try {
      await this.notifications.notifyRideStatus(userId, rideId, status);
    } catch (error) {
      this.logger.warn(
        `Ride notification enqueue failed for ${rideId}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  private toView(ride: RideWithContext): RideView {
    const search = ride.booking.quote.searchRequest;
    return {
      rideId: ride.id,
      bookingId: ride.bookingId,
      providerId: ride.provider.code,
      providerName: ride.provider.name,
      status: ride.status,
      version: ride.version,
      pickupAddress: this.sensitiveData.decrypt(
        search.pickupAddressCiphertext,
      ),
      destinationAddress: this.sensitiveData.decrypt(
        search.destinationAddressCiphertext,
      ),
      driverName:
        ride.driverNameCiphertext === null
          ? null
          : this.sensitiveData.decrypt(ride.driverNameCiphertext),
      driverRating:
        ride.driverRating === null ? null : Number(ride.driverRating),
      vehicleModel: ride.vehicleModel,
      vehicleColour: ride.vehicleColour,
      registration:
        ride.registrationCiphertext === null
          ? null
          : this.sensitiveData.decrypt(ride.registrationCiphertext),
      pickupEtaMinutes: ride.pickupEtaMinutes,
      startedAt: ride.startedAt?.toISOString() ?? null,
      completedAt: ride.completedAt?.toISOString() ?? null,
      cancelledAt: ride.cancelledAt?.toISOString() ?? null,
      createdAt: ride.createdAt.toISOString(),
      updatedAt: ride.updatedAt.toISOString(),
      sandbox: ride.provider.environment === 'SANDBOX',
      events: ride.statusEvents.map((event) => ({
        eventId: event.id,
        status: event.status,
        occurredAt: event.occurredAt.toISOString(),
        receivedAt: event.receivedAt.toISOString(),
      })),
    };
  }
}
