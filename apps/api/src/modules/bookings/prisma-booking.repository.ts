import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, type Booking, type Provider } from '@prisma/client';
import type { BookingStatus, BookingView } from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import {
  BookingRepository,
  type BeginBookingInput,
  type BeginBookingResult,
  type StoredBooking,
} from './booking.repository';

type BookingWithProvider = Booking & { provider: Provider };

@Injectable()
export class PrismaBookingRepository extends BookingRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {
    super();
  }

  async findByIdempotency(
    userId: string,
    idempotencyKey: string,
  ): Promise<BookingView | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      include: { provider: true },
    });
    return booking === null ? null : this.toView(booking);
  }

  async begin(input: BeginBookingInput): Promise<BeginBookingResult> {
    const existing = await this.prisma.booking.findFirst({
      where: {
        userId: input.userId,
        OR: [
          { idempotencyKey: input.idempotencyKey },
          { quoteId: input.quoteId },
        ],
      },
      include: { provider: true },
    });
    if (existing !== null) {
      this.assertSameRequest(existing, input);
      return { created: false, booking: this.toView(existing) };
    }

    const quote = await this.prisma.quote.findFirst({
      where: { id: input.quoteId, comparison: { userId: input.userId } },
      select: { providerId: true, bookingMethod: true },
    });
    if (quote === null) {
      throw new ConflictException('Quotation is no longer available');
    }
    try {
      const booking = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.booking.create({
          data: {
            userId: input.userId,
            quoteId: input.quoteId,
            providerId: quote.providerId,
            idempotencyKey: input.idempotencyKey,
            bookingMethod: quote.bookingMethod,
            status: 'SUBMITTING',
            explicitConfirmationAt: input.confirmedAt,
            finalFareMinimum: input.fareMinimum,
            finalFareMaximum: input.fareMaximum,
            currency: 'INR',
          },
          include: { provider: true },
        });
        await transaction.auditEvent.create({
          data: {
            userId: input.userId,
            actorType: 'USER',
            actorId: input.userId,
            action: 'BOOKING_SUBMISSION_STARTED',
            entityType: 'Booking',
            entityId: created.id,
            outcome: 'SUCCESS',
            metadata: {
              bookingMethod: created.bookingMethod,
              provider: created.provider.code,
              sandbox: true,
            },
          },
        });
        return created;
      });
      return { created: true, booking: this.toView(booking) };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.prisma.booking.findFirstOrThrow({
          where: {
            userId: input.userId,
            OR: [
              { idempotencyKey: input.idempotencyKey },
              { quoteId: input.quoteId },
            ],
          },
          include: { provider: true },
        });
        this.assertSameRequest(raced, input);
        return { created: false, booking: this.toView(raced) };
      }
      throw error;
    }
  }

  async completeApi(
    bookingId: string,
    externalReference: string,
    status: Extract<BookingStatus, 'REQUESTED' | 'CONFIRMED'>,
  ): Promise<BookingView> {
    return this.update(
      bookingId,
      {
        status,
        externalReferenceCiphertext:
          this.sensitiveData.encrypt(externalReference),
        failureCode: null,
      },
      'BOOKING_PROVIDER_ACCEPTED',
    );
  }

  async completeHandoff(
    bookingId: string,
    deepLink: string,
  ): Promise<BookingView> {
    return this.update(
      bookingId,
      {
        status: 'HANDED_OFF',
        handoffDeepLinkCiphertext: this.sensitiveData.encrypt(deepLink),
        failureCode: null,
      },
      'BOOKING_HANDOFF_RECORDED',
    );
  }

  fail(bookingId: string, code: string): Promise<BookingView> {
    return this.update(
      bookingId,
      { status: 'FAILED', failureCode: code },
      'BOOKING_PROVIDER_FAILED',
      'FAILURE',
    );
  }

  async list(userId: string): Promise<BookingView[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId, deletedAt: null },
      include: { provider: true },
      orderBy: { createdAt: 'desc' },
    });
    return bookings.map((booking) => this.toView(booking));
  }

  async findOwned(
    userId: string,
    bookingId: string,
  ): Promise<StoredBooking | null> {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, userId, deletedAt: null },
      include: { provider: true },
    });
    if (booking === null) return null;
    return {
      view: this.toView(booking),
      externalReference:
        booking.externalReferenceCiphertext === null
          ? null
          : this.sensitiveData.decrypt(
              booking.externalReferenceCiphertext,
            ),
    };
  }

  cancel(bookingId: string): Promise<BookingView> {
    return this.update(
      bookingId,
      { status: 'CANCELLED' },
      'BOOKING_CANCELLED',
    );
  }

  private async update(
    bookingId: string,
    data: Prisma.BookingUpdateInput,
    action: string,
    outcome = 'SUCCESS',
  ): Promise<BookingView> {
    const booking = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.booking.update({
        where: { id: bookingId },
        data,
        include: { provider: true },
      });
      await transaction.auditEvent.create({
        data: {
          userId: updated.userId,
          actorType: 'SYSTEM',
          action,
          entityType: 'Booking',
          entityId: updated.id,
          outcome,
          metadata: {
            status: updated.status,
            provider: updated.provider.code,
            sandbox: true,
          },
        },
      });
      return updated;
    });
    return this.toView(booking);
  }

  private assertSameRequest(
    existing: BookingWithProvider,
    input: BeginBookingInput,
  ): void {
    if (
      existing.quoteId !== input.quoteId ||
      existing.idempotencyKey !== input.idempotencyKey
    ) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED',
        message:
          'The idempotency key or quotation is already bound to another booking request',
      });
    }
  }

  private toView(booking: BookingWithProvider): BookingView {
    return {
      bookingId: booking.id,
      quoteId: booking.quoteId,
      providerId: booking.provider.code,
      providerName: booking.provider.name,
      bookingMethod: booking.bookingMethod,
      status: booking.status,
      fareMinimum:
        booking.finalFareMinimum === null
          ? null
          : Number(booking.finalFareMinimum),
      fareMaximum:
        booking.finalFareMaximum === null
          ? null
          : Number(booking.finalFareMaximum),
      currency: 'INR',
      handoffDeepLink:
        booking.handoffDeepLinkCiphertext === null
          ? null
          : this.sensitiveData.decrypt(
              booking.handoffDeepLinkCiphertext,
            ),
      failureCode: booking.failureCode,
      createdAt: booking.createdAt.toISOString(),
      updatedAt: booking.updatedAt.toISOString(),
      sandbox: booking.provider.environment === 'SANDBOX',
    };
  }
}
