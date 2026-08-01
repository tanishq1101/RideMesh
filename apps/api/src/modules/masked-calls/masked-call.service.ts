import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { MaskedCallSessionView } from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';

const CALLABLE_STATUSES = [
  'DRIVER_ASSIGNED',
  'DRIVER_ARRIVING',
  'DRIVER_ARRIVED',
  'IN_PROGRESS',
] as const;

@Injectable()
export class MaskedCallService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {}

  async createOrReuse(
    userId: string,
    rideId: string,
  ): Promise<MaskedCallSessionView> {
    const ride = await this.prisma.ride.findFirst({
      where: { id: rideId, userId, deletedAt: null },
      include: { booking: true },
    });
    if (ride === null) throw new NotFoundException('Ride was not found');
    if (!CALLABLE_STATUSES.includes(ride.status as (typeof CALLABLE_STATUSES)[number])) {
      throw new ConflictException({
        code: 'MASKED_CALL_NOT_AVAILABLE',
        message: 'Masked calling is unavailable in the current ride state',
      });
    }
    const now = new Date();
    const existing = await this.prisma.maskedCallSession.findFirst({
      where: {
        rideId,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (existing !== null) return this.toView(existing);

    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    let session;
    try {
      session = await this.prisma.$transaction(async (transaction) => {
        await transaction.maskedCallSession.updateMany({
          where: { rideId, status: 'ACTIVE', expiresAt: { lte: now } },
          data: { status: 'EXPIRED', revokedAt: now, activeKey: null },
        });
        const created = await transaction.maskedCallSession.create({
          data: {
            bookingId: ride.bookingId,
            rideId,
            activeKey: rideId,
            providerReferenceCiphertext: this.sensitiveData.encrypt(
              `sandbox-relay:${ride.providerId}:${ride.id}`,
            ),
            virtualNumberCiphertext: this.sensitiveData.encrypt(
              'SANDBOX-NOT-DIALABLE',
            ),
            status: 'ACTIVE',
            expiresAt,
            metadata: {
              sandbox: true,
              recordingEnabled: false,
              providerApprovalRequired: true,
            },
          },
        });
        await transaction.auditEvent.create({
          data: {
            userId,
            actorType: 'USER',
            actorId: userId,
            action: 'MASKED_CALL_SESSION_CREATED',
            entityType: 'MaskedCallSession',
            entityId: created.id,
            outcome: 'SUCCESS',
            metadata: {
              rideId,
              sandbox: true,
              recordingEnabled: false,
            },
          },
        });
        return created;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        session = await this.prisma.maskedCallSession.findFirstOrThrow({
          where: { activeKey: rideId, status: 'ACTIVE' },
        });
      } else {
        throw error;
      }
    }
    return this.toView(session);
  }

  async getCurrent(
    userId: string,
    rideId: string,
  ): Promise<MaskedCallSessionView | null> {
    const ride = await this.prisma.ride.findFirst({
      where: { id: rideId, userId, deletedAt: null },
      select: { status: true },
    });
    if (ride === null) throw new NotFoundException('Ride was not found');
    if (['COMPLETED', 'CANCELLED', 'FAILED'].includes(ride.status)) {
      await this.revokeForRide(rideId);
      return null;
    }
    const session = await this.prisma.maskedCallSession.findFirst({
      where: {
        rideId,
        ride: { userId },
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    return session === null ? null : this.toView(session);
  }

  async revokeForRide(rideId: string): Promise<void> {
    await this.prisma.maskedCallSession.updateMany({
      where: { rideId, status: { in: ['PENDING', 'ACTIVE'] } },
      data: { status: 'REVOKED', revokedAt: new Date(), activeKey: null },
    });
  }

  private toView(session: {
    id: string;
    rideId: string | null;
    status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'FAILED';
    expiresAt: Date;
  }): MaskedCallSessionView {
    return {
      sessionId: session.id,
      rideId: session.rideId!,
      status: session.status,
      displayLabel: 'Sandbox privacy relay (not dialable)',
      dialUri:
        session.status === 'ACTIVE'
          ? `ridemitra-sandbox-call://session/${session.id}`
          : null,
      expiresAt: session.expiresAt.toISOString(),
      recordingEnabled: false,
      sandbox: true,
    };
  }
}
