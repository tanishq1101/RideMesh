import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  BookingView,
  CreateBookingRequest,
} from '@ridemitra/contracts';

import { ProviderRegistry } from '../providers/provider-registry.service';
import { QuoteValidationService } from '../quotes/quote-validation.service';
import { RideService } from '../rides/ride.service';
import { BookingRepository } from './booking.repository';

@Injectable()
export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly quoteValidation: QuoteValidationService,
    private readonly providers: ProviderRegistry,
    private readonly rides: RideService,
  ) {}

  async create(
    userId: string,
    idempotencyKey: string,
    request: CreateBookingRequest,
  ): Promise<BookingView> {
    const existing = await this.bookings.findByIdempotency(
      userId,
      idempotencyKey,
    );
    if (existing !== null) {
      if (
        existing.quoteId !== request.quoteId ||
        existing.fareMinimum === null ||
        existing.fareMaximum === null ||
        !this.sameMoney(
          existing.fareMinimum,
          request.confirmedFareMinimum,
        ) ||
        !this.sameMoney(
          existing.fareMaximum,
          request.confirmedFareMaximum,
        )
      ) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED',
          message:
            'The idempotency key is already bound to another booking request',
        });
      }
      if (['REQUESTED', 'CONFIRMED'].includes(existing.status)) {
        await this.rides.ensureFromBooking(
          userId,
          existing.bookingId,
          existing.status,
        );
      }
      return existing;
    }
    const validated = await this.quoteValidation.validateOwned(
      userId,
      request.quoteId,
    );
    const quote = validated.quote;
    if (quote.availability !== 'AVAILABLE') {
      throw new ConflictException({
        code: 'QUOTE_UNAVAILABLE',
        message: 'The selected quotation is no longer available',
      });
    }
    if (
      !this.sameMoney(quote.fareMinimum, request.confirmedFareMinimum) ||
      !this.sameMoney(quote.fareMaximum, request.confirmedFareMaximum)
    ) {
      throw new ConflictException({
        code: 'QUOTE_CHANGED',
        message: 'The provider fare changed before confirmation',
        latestFareMinimum: quote.fareMinimum,
        latestFareMaximum: quote.fareMaximum,
        currency: quote.currency,
      });
    }

    const begun = await this.bookings.begin({
      userId,
      quoteId: request.quoteId,
      idempotencyKey,
      fareMinimum: quote.fareMinimum,
      fareMaximum: quote.fareMaximum,
      confirmedAt: new Date(),
    });
    if (!begun.created) return begun.booking;

    const adapter = this.providers.getAdapter(
      validated.evidence.providerCode,
    );
    if (adapter === undefined) {
      await this.bookings.fail(begun.booking.bookingId, 'PROVIDER_UNAVAILABLE');
      throw new BadGatewayException('Provider is unavailable');
    }

    if (quote.bookingMethod === 'DEEP_LINK') {
      let handoff;
      try {
        handoff = await adapter.generateBookingDeepLink(quote);
      } catch {
        await this.bookings.fail(
          begun.booking.bookingId,
          'PROVIDER_UNAVAILABLE',
        );
        throw new BadGatewayException('Provider handoff request failed');
      }
      if (!handoff.ok) {
        await this.bookings.fail(begun.booking.bookingId, handoff.code);
        throw new BadGatewayException({
          code: handoff.code,
          message: handoff.message,
        });
      }
      // Persist before releasing the URI. A persistence failure therefore
      // cannot create an unrecorded provider-app handoff.
      return this.bookings.completeHandoff(
        begun.booking.bookingId,
        handoff.value.deepLink,
      );
    }

    let result;
    try {
      result = await adapter.createBooking({
        quote,
        idempotencyKey,
        userConfirmedAt: new Date(),
      });
    } catch {
      await this.bookings.fail(
        begun.booking.bookingId,
        'PROVIDER_UNAVAILABLE',
      );
      throw new BadGatewayException('Provider booking request failed');
    }
    if (!result.ok) {
      await this.bookings.fail(begun.booking.bookingId, result.code);
      throw new BadGatewayException({
        code: result.code,
        message: result.message,
      });
    }
    // Keep SUBMITTING if this local persistence step fails after the provider
    // accepted the idempotent request. A retry returns that record and never
    // sends a second provider booking.
    const completed = await this.bookings.completeApi(
      begun.booking.bookingId,
      result.value.externalBookingReference,
      result.value.status === 'REQUESTED' ? 'REQUESTED' : 'CONFIRMED',
    );
    await this.rides.ensureFromBooking(
      userId,
      begun.booking.bookingId,
      result.value.status,
    );
    return completed;
  }

  list(userId: string): Promise<BookingView[]> {
    return this.bookings.list(userId);
  }

  async get(userId: string, bookingId: string): Promise<BookingView> {
    const booking = await this.bookings.findOwned(userId, bookingId);
    if (booking === null) throw new NotFoundException('Booking was not found');
    return booking.view;
  }

  async cancel(userId: string, bookingId: string): Promise<BookingView> {
    const stored = await this.bookings.findOwned(userId, bookingId);
    if (stored === null) throw new NotFoundException('Booking was not found');
    if (stored.view.status === 'CANCELLED') {
      await this.rides.cancelFromBooking(userId, bookingId);
      return stored.view;
    }
    if (stored.view.bookingMethod === 'DEEP_LINK') {
      throw new ConflictException({
        code: 'PROVIDER_APP_ACTION_REQUIRED',
        message:
          'This was a provider-app handoff, not a confirmed RideMitra booking. Manage it in the provider app.',
      });
    }
    if (
      stored.externalReference === null ||
      !['REQUESTED', 'CONFIRMED'].includes(stored.view.status)
    ) {
      throw new ConflictException({
        code: 'BOOKING_NOT_CANCELLABLE',
        message: 'This booking cannot be cancelled in its current state',
      });
    }
    await this.rides.assertBookingCancellable(userId, bookingId);
    const adapter = this.providers.getAdapter(stored.view.providerId);
    if (adapter === undefined) {
      throw new BadGatewayException('Provider is unavailable');
    }
    const result = await adapter.cancelBooking(stored.externalReference);
    if (!result.ok) {
      throw new BadGatewayException({
        code: result.code,
        message: result.message,
      });
    }
    const cancelled = await this.bookings.cancel(bookingId);
    await this.rides.cancelFromBooking(userId, bookingId);
    return cancelled;
  }

  private sameMoney(left: number, right: number): boolean {
    return Math.round(left * 100) === Math.round(right * 100);
  }
}
