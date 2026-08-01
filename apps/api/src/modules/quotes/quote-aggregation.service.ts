import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type {
  CompareQuotesRequest,
  CompareQuotesResponse,
  ProviderQuoteOutcome,
  Quote,
} from '@ridemitra/contracts';

import type {
  RawProviderQuote,
  TransportProviderAdapter,
} from '../providers/provider-adapter';
import { ProviderRegistry } from '../providers/provider-registry.service';
import {
  BEST_VALUE_METHODOLOGY,
  QuoteRankingService,
} from './quote-ranking.service';
import {
  QuoteComparisonRepository,
  type PersistableProviderQuote,
} from './quote-comparison.repository';

interface AdapterOutcome {
  outcome: ProviderQuoteOutcome;
  quotes: PersistableProviderQuote[];
}

@Injectable()
export class QuoteAggregationService {
  private readonly timeoutMs = 2_500;

  constructor(
    private readonly registry: ProviderRegistry,
    private readonly ranking: QuoteRankingService,
    private readonly comparisons: QuoteComparisonRepository,
  ) {}

  async compare(
    userId: string,
    request: CompareQuotesRequest,
  ): Promise<CompareQuotesResponse> {
    await this.comparisons.assertRouteOwned(userId, request);
    const adapters = this.registry.getEnabledAdapters();
    const results = await Promise.all(
      adapters.map((adapter) => this.queryAdapter(adapter, request)),
    );
    const persistableQuotes = results.flatMap((result) => result.quotes);
    const quotes = this.ranking.rank(
      persistableQuotes.map((item) => item.publicQuote),
      request.sort ?? 'DEFAULT',
    );
    const providerOutcomes = results.map((result) => result.outcome);
    const partial = providerOutcomes.some(
      (outcome) => outcome.status !== 'SUCCESS',
    );
    const retrievedAt = new Date();
    const rankedById = new Map(quotes.map((quote) => [quote.quoteId, quote]));
    const comparisonId = await this.comparisons.save({
      userId,
      request,
      partial,
      retrievedAt,
      bestValueMethodology: BEST_VALUE_METHODOLOGY,
      quotes: persistableQuotes.map((item) => ({
        ...item,
        publicQuote: rankedById.get(item.publicQuote.quoteId)!,
      })),
    });

    return {
      comparisonId,
      sandbox: true,
      partial,
      retrievedAt: retrievedAt.toISOString(),
      quotes,
      providerOutcomes,
      bestValueMethodology: BEST_VALUE_METHODOLOGY,
    };
  }

  private async queryAdapter(
    adapter: TransportProviderAdapter,
    request: CompareQuotesRequest,
  ): Promise<AdapterOutcome> {
    const providerRequest = { ...request, requestedAt: new Date() };

    try {
      const result = await this.withTimeout(
        adapter.getQuotes(providerRequest),
        this.timeoutMs,
      );
      if (!result.ok) {
        return {
          outcome: {
            providerId: adapter.providerId,
            providerName: adapter.providerName,
            status:
              result.code === 'ACCOUNT_CONNECTION_REQUIRED'
                ? 'NOT_CONNECTED'
                : 'FAILED',
            quoteCount: 0,
            code: result.code,
            message: result.message,
          },
          quotes: [],
        };
      }

      return {
        outcome: {
          providerId: adapter.providerId,
          providerName: adapter.providerName,
          status: 'SUCCESS',
          quoteCount: result.value.length,
        },
        quotes: result.value.map((quote) => ({
          publicQuote: this.normalise(adapter, quote),
          rawQuote: quote,
          providerCode: adapter.providerId,
        })),
      };
    } catch (error) {
      const timedOut = error instanceof ProviderTimeoutError;
      return {
        outcome: {
          providerId: adapter.providerId,
          providerName: adapter.providerName,
          status: timedOut ? 'TIMED_OUT' : 'FAILED',
          quoteCount: 0,
          code: timedOut ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
          message: timedOut
            ? `Provider did not respond within ${this.timeoutMs} ms`
            : 'Provider request failed',
        },
        quotes: [],
      };
    }
  }

  private normalise(
    adapter: TransportProviderAdapter,
    quote: RawProviderQuote,
  ): Quote {
    return {
      quoteId: randomUUID(),
      providerId: adapter.providerId,
      providerName: adapter.providerName,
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

  private async withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    let timeout: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new ProviderTimeoutError()), timeoutMs);
    });
    try {
      return await Promise.race([operation, timeoutPromise]);
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }
}

class ProviderTimeoutError extends Error {}
