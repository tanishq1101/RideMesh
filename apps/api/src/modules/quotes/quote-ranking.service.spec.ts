import type { Quote } from '@ridemitra/contracts';

import { QuoteRankingService } from './quote-ranking.service';

function quote(
  quoteId: string,
  fareMinimum: number,
  pickupEtaMinutes: number | null,
  availability: Quote['availability'] = 'AVAILABLE',
): Quote {
  return {
    quoteId,
    providerId: `provider-${quoteId}`,
    providerName: `Provider ${quoteId}`,
    providerProductId: `product-${quoteId}`,
    providerProductName: `Product ${quoteId} (Sandbox)`,
    normalisedMode: 'CAR',
    fareMinimum,
    fareMaximum: fareMinimum + 20,
    currency: 'INR',
    pickupEtaMinutes,
    tripDurationMinutes: 20,
    distanceKm: 8,
    surgeMultiplier: null,
    quoteExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    driverRating: null,
    bookingMethod: 'API',
    deepLink: null,
    availability,
    retrievedAt: new Date().toISOString(),
    isCached: false,
    isPredicted: false,
    provenance: 'SANDBOX',
    bestValueScore: null,
    recommendationReasons: [],
    badges: [],
  };
}

describe('QuoteRankingService', () => {
  const service = new QuoteRankingService();

  it('sorts available quotes before cheaper unavailable quotes', () => {
    const ranked = service.rank([
      quote('unavailable', 50, null, 'UNAVAILABLE'),
      quote('available', 100, 8),
    ]);

    expect(ranked.map((value) => value.quoteId)).toEqual([
      'available',
      'unavailable',
    ]);
  });

  it('uses fare then ETA for default ordering and applies badges', () => {
    const ranked = service.rank([
      quote('fast', 120, 2),
      quote('cheap-slow', 90, 12),
      quote('cheap-fast', 90, 5),
    ]);

    expect(ranked.map((value) => value.quoteId)).toEqual([
      'cheap-fast',
      'cheap-slow',
      'fast',
    ]);
    expect(
      ranked.find((value) => value.quoteId === 'cheap-fast')?.badges,
    ).toContain('CHEAPEST');
    expect(ranked.find((value) => value.quoteId === 'fast')?.badges).toContain(
      'FASTEST',
    );
  });

  it('scores best value deterministically with disclosed weights', () => {
    const first = service.rank(
      [quote('balanced', 100, 5), quote('cheap', 80, 15)],
      'BEST_VALUE',
    );
    const second = service.rank(
      [quote('balanced', 100, 5), quote('cheap', 80, 15)],
      'BEST_VALUE',
    );

    expect(first.map((value) => value.bestValueScore)).toEqual(
      second.map((value) => value.bestValueScore),
    );
    expect(first[0]?.badges).toContain('BEST_VALUE');
  });
});

