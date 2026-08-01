import { BadGatewayException, ConflictException } from '@nestjs/common';
import type { BookingView } from '@ridemitra/contracts';

import type { RawProviderQuote } from '../providers/provider-adapter';
import type { ProviderRegistry } from '../providers/provider-registry.service';
import type { QuoteValidationService } from '../quotes/quote-validation.service';
import type { RideService } from '../rides/ride.service';
import type { BookingRepository } from './booking.repository';
import { BookingService } from './booking.service';

const rawQuote: RawProviderQuote = {
  externalQuoteId: 'external-quote',
  providerProductId: 'sedan',
  providerProductName: 'Sedan (Sandbox)',
  normalisedMode: 'CAR',
  fareMinimum: 220,
  fareMaximum: 260,
  currency: 'INR',
  pickupEtaMinutes: 4,
  tripDurationMinutes: 18,
  distanceKm: 6,
  surgeMultiplier: null,
  quoteExpiresAt: new Date(Date.now() + 60_000),
  driverRating: null,
  bookingMethod: 'API',
  deepLink: null,
  availability: 'AVAILABLE',
  retrievedAt: new Date(),
  isCached: false,
  isPredicted: false,
  sandbox: true,
};

const booking: BookingView = {
  bookingId: 'booking-id',
  quoteId: 'quote-id',
  providerId: 'mock-ola',
  providerName: 'Ola Sandbox',
  bookingMethod: 'API',
  status: 'SUBMITTING',
  fareMinimum: 220,
  fareMaximum: 260,
  currency: 'INR',
  handoffDeepLink: null,
  failureCode: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  sandbox: true,
};

function setup(overrides?: Partial<RawProviderQuote>) {
  const bookings = {
    findByIdempotency: jest.fn().mockResolvedValue(null),
    begin: jest.fn().mockResolvedValue({ created: true, booking }),
    completeApi: jest.fn().mockResolvedValue({
      ...booking,
      status: 'CONFIRMED',
    }),
    completeHandoff: jest.fn(),
    fail: jest.fn(),
    list: jest.fn(),
    findOwned: jest.fn(),
    cancel: jest.fn(),
  } as unknown as jest.Mocked<BookingRepository>;
  const quoteValidation = {
    validateOwned: jest.fn().mockResolvedValue({
      evidence: {
        quoteId: 'quote-id',
        providerCode: 'mock-ola',
        providerName: 'Ola Sandbox',
        rawQuote,
      },
      quote: { ...rawQuote, ...overrides },
      priceChanged: false,
    }),
  } as unknown as jest.Mocked<QuoteValidationService>;
  const adapter = {
    createBooking: jest.fn().mockResolvedValue({
      ok: true,
      value: {
        externalBookingReference: 'provider-booking',
        status: 'CONFIRMED',
        sandbox: true,
      },
    }),
    generateBookingDeepLink: jest.fn(),
  };
  const providers = {
    getAdapter: jest.fn().mockReturnValue(adapter),
  } as unknown as ProviderRegistry;
  const rides = {
    ensureFromBooking: jest.fn(),
    cancelFromBooking: jest.fn(),
    assertBookingCancellable: jest.fn(),
  } as unknown as jest.Mocked<RideService>;
  const service = new BookingService(
    bookings,
    quoteValidation,
    providers,
    rides,
  );
  return { service, bookings, adapter, quoteValidation, rides };
}

describe('BookingService', () => {
  it('rejects a changed fare before creating a booking boundary record', async () => {
    const { service, bookings } = setup({ fareMinimum: 230 });

    await expect(
      service.create('user-id', 'idempotency-id', {
        quoteId: 'quote-id',
        explicitConfirmation: true,
        confirmedFareMinimum: 220,
        confirmedFareMaximum: 260,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(bookings.begin).not.toHaveBeenCalled();
  });

  it('returns an existing idempotent result without calling the provider', async () => {
    const { service, bookings, adapter, quoteValidation } = setup();
    bookings.findByIdempotency = jest.fn().mockResolvedValue(booking);

    await expect(
      service.create('user-id', 'idempotency-id', {
        quoteId: 'quote-id',
        explicitConfirmation: true,
        confirmedFareMinimum: 220,
        confirmedFareMaximum: 260,
      }),
    ).resolves.toBe(booking);
    expect(adapter.createBooking).not.toHaveBeenCalled();
    expect(bookings.begin).not.toHaveBeenCalled();
    expect(quoteValidation.validateOwned).not.toHaveBeenCalled();
  });

  it('persists the provider reference after a successful API booking', async () => {
    const { service, bookings, rides } = setup();

    await service.create('user-id', 'idempotency-id', {
      quoteId: 'quote-id',
      explicitConfirmation: true,
      confirmedFareMinimum: 220,
      confirmedFareMaximum: 260,
    });

    expect(bookings.completeApi).toHaveBeenCalledWith(
      'booking-id',
      'provider-booking',
      'CONFIRMED',
    );
    expect(rides.ensureFromBooking).toHaveBeenCalledWith(
      'user-id',
      'booking-id',
      'CONFIRMED',
    );
  });

  it('marks deep-link flows as handoffs instead of confirmed bookings', async () => {
    const { service, bookings, adapter } = setup({
      bookingMethod: 'DEEP_LINK',
      deepLink: 'ridemitra-sandbox://mock-uber/book',
    });
    bookings.completeHandoff = jest.fn().mockResolvedValue({
      ...booking,
      bookingMethod: 'DEEP_LINK',
      status: 'HANDED_OFF',
    });
    adapter.generateBookingDeepLink.mockResolvedValue({
      ok: true,
      value: { deepLink: 'ridemitra-sandbox://mock-uber/book' },
    });

    const result = await service.create('user-id', 'idempotency-id', {
      quoteId: 'quote-id',
      explicitConfirmation: true,
      confirmedFareMinimum: 220,
      confirmedFareMaximum: 260,
    });

    expect(result.status).toBe('HANDED_OFF');
    expect(adapter.createBooking).not.toHaveBeenCalled();
  });

  it('records a terminal failure when the provider rejects submission', async () => {
    const { service, bookings, adapter } = setup();
    adapter.createBooking.mockResolvedValue({
      ok: false,
      code: 'PROVIDER_UNAVAILABLE',
      providerId: 'mock-ola',
      retryable: true,
      message: 'Provider unavailable',
    });

    await expect(
      service.create('user-id', 'idempotency-id', {
        quoteId: 'quote-id',
        explicitConfirmation: true,
        confirmedFareMinimum: 220,
        confirmedFareMaximum: 260,
      }),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(bookings.fail).toHaveBeenCalledWith(
      'booking-id',
      'PROVIDER_UNAVAILABLE',
    );
  });

  it('does not mislabel an accepted provider booking when completion persistence fails', async () => {
    const { service, bookings } = setup();
    bookings.completeApi = jest
      .fn()
      .mockRejectedValue(new Error('database unavailable'));

    await expect(
      service.create('user-id', 'idempotency-id', {
        quoteId: 'quote-id',
        explicitConfirmation: true,
        confirmedFareMinimum: 220,
        confirmedFareMaximum: 260,
      }),
    ).rejects.toThrow('database unavailable');
    expect(bookings.fail).not.toHaveBeenCalled();
  });
});
