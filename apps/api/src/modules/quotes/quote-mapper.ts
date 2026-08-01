import type { Quote } from '@ridemitra/contracts';

import type { RawProviderQuote } from '../providers/provider-adapter';

export function toPublicQuote(
  quoteId: string,
  providerName: string,
  quote: RawProviderQuote,
): Quote {
  return {
    quoteId,
    providerId: '',
    providerName,
    providerProductId: quote.providerProductId,
    providerProductName: quote.providerProductName,
    normalisedMode: quote.normalisedMode,
    fareMinimum: quote.fareMinimum,
    fareMaximum: quote.fareMaximum,
    currency: quote.currency,
    pickupEtaMinutes: quote.pickupEtaMinutes,
    tripDurationMinutes: quote.tripDurationMinutes,
    distanceKm: quote.distanceKm,
    surgeMultiplier: quote.surgeMultiplier,
    quoteExpiresAt: quote.quoteExpiresAt.toISOString(),
    driverRating: quote.driverRating,
    bookingMethod: quote.bookingMethod,
    deepLink: null,
    availability: quote.availability,
    retrievedAt: quote.retrievedAt.toISOString(),
    isCached: quote.isCached,
    isPredicted: quote.isPredicted,
    provenance: 'SANDBOX',
    bestValueScore: null,
    recommendationReasons: [],
    badges: [],
  };
}
