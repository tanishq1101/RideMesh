import { createHash, randomUUID } from 'node:crypto';

import type {
  NormalisedMode,
  ProviderResult,
} from '@ridemitra/contracts';

import {
  notSupported,
  type ProviderBooking,
  type ProviderBookingRequest,
  type ProviderBookingStatus,
  type ProviderConnectionContext,
  type ProviderConnectionCredentials,
  type ProviderProduct,
  type ProviderQuoteRequest,
  type ProviderWebhook,
  type RawProviderQuote,
  type TransportProviderAdapter,
  type ValidatedProviderQuote,
} from '../provider-adapter';

export interface MockProviderBehaviour {
  minDelayMs: number;
  maxDelayMs: number;
  forceTimeout: boolean;
  unavailableModes: NormalisedMode[];
  expireQuotes: boolean;
  priceChangePercent: number;
  failBooking: boolean;
  assignDriver: boolean;
}

interface ProductDefinition {
  id: string;
  name: string;
  mode: NormalisedMode;
  baseFare: number;
  perKm: number;
  bookingMethod: 'API' | 'DEEP_LINK';
}

const DEFAULT_BEHAVIOUR: MockProviderBehaviour = {
  minDelayMs: 10,
  maxDelayMs: 40,
  forceTimeout: false,
  unavailableModes: [],
  expireQuotes: false,
  priceChangePercent: 0,
  failBooking: false,
  assignDriver: true,
};

export abstract class MockProviderAdapter
  implements TransportProviderAdapter
{
  readonly environment = 'SANDBOX' as const;
  abstract readonly providerId: string;
  abstract readonly providerName: string;
  protected abstract readonly products: ProductDefinition[];

  private readonly behaviour: MockProviderBehaviour;

  constructor(behaviour: Partial<MockProviderBehaviour> = {}) {
    this.behaviour = { ...DEFAULT_BEHAVIOUR, ...behaviour };
  }

  async connectAccount(
    context: ProviderConnectionContext,
  ): Promise<ProviderResult<ProviderConnectionCredentials>> {
    await this.delay();
    return {
      ok: true,
      value: {
        externalAccountId: `sandbox-${this.providerId}-${context.userId}`,
      },
    };
  }

  async refreshConnection(
    _context: ProviderConnectionContext,
  ): Promise<ProviderResult<{ expiresAt: Date }>> {
    await this.delay();
    return {
      ok: true,
      value: { expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    };
  }

  async disconnectAccount(
    _context: ProviderConnectionContext,
  ): Promise<ProviderResult<void>> {
    await this.delay();
    return { ok: true, value: undefined };
  }

  async getAvailableProducts(
    request: ProviderQuoteRequest,
  ): Promise<ProviderResult<ProviderProduct[]>> {
    await this.delay();
    return {
      ok: true,
      value: this.products
        .filter((product) => product.mode === request.mode)
        .map((product) => ({
          providerProductId: product.id,
          providerProductName: product.name,
          normalisedMode: product.mode,
          bookingMethod: product.bookingMethod,
        })),
    };
  }

  async getQuotes(
    request: ProviderQuoteRequest,
  ): Promise<ProviderResult<RawProviderQuote[]>> {
    await this.delay();

    if (this.behaviour.forceTimeout) {
      await new Promise<void>(() => undefined);
    }

    const products = this.products.filter(
      (product) => product.mode === request.mode,
    );
    if (products.length === 0) {
      return {
        ok: false,
        code: 'PROVIDER_UNAVAILABLE',
        providerId: this.providerId,
        retryable: false,
        message: `No ${request.mode} sandbox products are configured`,
      };
    }

    const unavailable = this.behaviour.unavailableModes.includes(request.mode);
    const distanceKm = this.estimateDistanceKm(
      request.pickup.latitude,
      request.pickup.longitude,
      request.destination.latitude,
      request.destination.longitude,
    );
    const now = new Date();

    return {
      ok: true,
      value: products.map((product) => {
        const deterministicVariation =
          this.stableFraction(
            `${this.providerId}:${request.pickup.placeId}:${request.destination.placeId}:${product.id}`,
          ) * 30;
        const minimum = Math.round(
          product.baseFare + product.perKm * distanceKm + deterministicVariation,
        );
        const expiresInMs = this.behaviour.expireQuotes ? -1_000 : 90_000;
        const deepLink =
          product.bookingMethod === 'DEEP_LINK'
            ? `ridemitra-sandbox://${this.providerId}/book?product=${encodeURIComponent(product.id)}`
            : null;

        return {
          externalQuoteId: `sandbox-${this.providerId}-${randomUUID()}`,
          providerProductId: product.id,
          providerProductName: `${product.name} (Sandbox)`,
          normalisedMode: product.mode,
          fareMinimum: minimum,
          fareMaximum: minimum + Math.max(20, Math.round(minimum * 0.12)),
          currency: 'INR',
          pickupEtaMinutes: unavailable
            ? null
            : 2 + Math.round(deterministicVariation / 6),
          tripDurationMinutes: Math.max(5, Math.round(distanceKm * 3.4)),
          distanceKm,
          surgeMultiplier: null,
          quoteExpiresAt: new Date(now.getTime() + expiresInMs),
          driverRating: null,
          bookingMethod: product.bookingMethod,
          deepLink,
          availability: unavailable ? 'UNAVAILABLE' : 'AVAILABLE',
          retrievedAt: now,
          isCached: false,
          isPredicted: false,
          sandbox: true,
        };
      }),
    };
  }

  async validateQuote(
    quote: RawProviderQuote,
  ): Promise<ProviderResult<ValidatedProviderQuote>> {
    await this.delay();
    if (quote.quoteExpiresAt.getTime() <= Date.now()) {
      return {
        ok: false,
        code: 'QUOTE_EXPIRED',
        providerId: this.providerId,
        retryable: true,
        message: 'The sandbox quotation has expired',
      };
    }
    const priceChanged = this.behaviour.priceChangePercent !== 0;
    const multiplier = 1 + this.behaviour.priceChangePercent / 100;
    return {
      ok: true,
      value: {
        quote: priceChanged
          ? {
              ...quote,
              fareMinimum: Math.round(quote.fareMinimum * multiplier),
              fareMaximum: Math.round(quote.fareMaximum * multiplier),
            }
          : quote,
        priceChanged,
      },
    };
  }

  async createBooking(
    _request: ProviderBookingRequest,
  ): Promise<ProviderResult<ProviderBooking>> {
    await this.delay();
    if (this.behaviour.failBooking) {
      return {
        ok: false,
        code: 'PROVIDER_UNAVAILABLE',
        providerId: this.providerId,
        retryable: true,
        message: 'Configured sandbox booking failure',
      };
    }
    return {
      ok: true,
      value: {
        externalBookingReference: `sandbox-booking-${randomUUID()}`,
        status: this.behaviour.assignDriver ? 'DRIVER_ASSIGNED' : 'CONFIRMED',
        sandbox: true,
      },
    };
  }

  async generateBookingDeepLink(
    quote: RawProviderQuote,
  ): Promise<ProviderResult<{ deepLink: string }>> {
    if (quote.deepLink === null) {
      return notSupported(this.providerId, 'GENERATE_BOOKING_DEEP_LINK');
    }
    return { ok: true, value: { deepLink: quote.deepLink } };
  }

  async getBookingStatus(
    externalBookingReference: string,
  ): Promise<ProviderResult<ProviderBookingStatus>> {
    await this.delay();
    return {
      ok: true,
      value: {
        externalBookingReference,
        status: this.behaviour.assignDriver ? 'DRIVER_ASSIGNED' : 'CONFIRMED',
        occurredAt: new Date(),
        sandbox: true,
      },
    };
  }

  async cancelBooking(
    externalBookingReference: string,
  ): Promise<ProviderResult<ProviderBookingStatus>> {
    await this.delay();
    return {
      ok: true,
      value: {
        externalBookingReference,
        status: 'CANCELLED',
        occurredAt: new Date(),
        sandbox: true,
      },
    };
  }

  async handleWebhook(
    _payload: unknown,
    _headers: Readonly<Record<string, string>>,
  ): Promise<ProviderResult<ProviderWebhook>> {
    return notSupported(this.providerId, 'HANDLE_WEBHOOK');
  }

  private async delay(): Promise<void> {
    const range = Math.max(
      0,
      this.behaviour.maxDelayMs - this.behaviour.minDelayMs,
    );
    const delayMs =
      this.behaviour.minDelayMs + Math.round(Math.random() * range);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  private stableFraction(value: string): number {
    const hash = createHash('sha256').update(value).digest();
    return hash.readUInt32BE(0) / 0xffffffff;
  }

  private estimateDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
    const radiusKm = 6371;
    const deltaLat = toRadians(lat2 - lat1);
    const deltaLon = toRadians(lon2 - lon1);
    const a =
      Math.sin(deltaLat / 2) ** 2 +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(deltaLon / 2) ** 2;
    return Math.round(
      radiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10,
    ) / 10;
  }
}
