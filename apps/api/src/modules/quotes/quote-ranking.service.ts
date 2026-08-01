import { Injectable } from '@nestjs/common';
import type {
  BestValueMethodology,
  Quote,
  QuoteSort,
} from '@ridemitra/contracts';

export const BEST_VALUE_METHODOLOGY: BestValueMethodology = {
  fareWeight: 0.55,
  etaWeight: 0.3,
  availabilityWeight: 0.15,
  description:
    'Score = 55% lower fare, 30% lower pickup ETA, and 15% confirmed availability, normalised within the current result set.',
};

@Injectable()
export class QuoteRankingService {
  rank(quotes: Quote[], sort: QuoteSort = 'DEFAULT'): Quote[] {
    if (quotes.length === 0) {
      return [];
    }

    const scored = this.scoreBestValue(quotes);
    const available = scored.filter(
      (quote) => quote.availability === 'AVAILABLE',
    );
    const cheapestFare =
      available.length === 0
        ? null
        : Math.min(...available.map((quote) => quote.fareMinimum));
    const etaValues = available
      .map((quote) => quote.pickupEtaMinutes)
      .filter((eta): eta is number => eta !== null);
    const fastestEta =
      etaValues.length === 0 ? null : Math.min(...etaValues);
    const bestValueScore =
      available.length === 0
        ? null
        : Math.max(
            ...available.map((quote) => quote.bestValueScore ?? -1),
          );

    const badged = scored.map((quote) => ({
      ...quote,
      badges: [
        ...(quote.availability === 'AVAILABLE' &&
        quote.fareMinimum === cheapestFare
          ? (['CHEAPEST'] as const)
          : []),
        ...(quote.availability === 'AVAILABLE' &&
        quote.pickupEtaMinutes === fastestEta
          ? (['FASTEST'] as const)
          : []),
        ...(quote.availability === 'AVAILABLE' &&
        quote.bestValueScore === bestValueScore
          ? (['BEST_VALUE'] as const)
          : []),
      ],
    }));

    return badged.sort((left, right) => this.compare(left, right, sort));
  }

  private scoreBestValue(quotes: Quote[]): Quote[] {
    const fareValues = quotes.map((quote) => quote.fareMinimum);
    const etaValues = quotes
      .map((quote) => quote.pickupEtaMinutes)
      .filter((eta): eta is number => eta !== null);
    const fareRange = this.range(fareValues);
    const etaRange = this.range(etaValues);

    return quotes.map((quote) => {
      const fareScore = this.inverseNormalise(quote.fareMinimum, fareRange);
      const etaScore =
        quote.pickupEtaMinutes === null
          ? 0
          : this.inverseNormalise(quote.pickupEtaMinutes, etaRange);
      const availabilityScore =
        quote.availability === 'AVAILABLE' ? 1 : 0;
      const score =
        fareScore * BEST_VALUE_METHODOLOGY.fareWeight +
        etaScore * BEST_VALUE_METHODOLOGY.etaWeight +
        availabilityScore * BEST_VALUE_METHODOLOGY.availabilityWeight;
      const recommendationReasons: string[] = [];
      if (fareScore >= 0.67) recommendationReasons.push('lower relative fare');
      if (etaScore >= 0.67) recommendationReasons.push('shorter relative pickup ETA');
      if (availabilityScore === 1) recommendationReasons.push('confirmed availability');

      return {
        ...quote,
        bestValueScore: Math.round(score * 1000) / 10,
        recommendationReasons,
      };
    });
  }

  private compare(left: Quote, right: Quote, sort: QuoteSort): number {
    const availabilityOrder =
      this.availabilityRank(left) - this.availabilityRank(right);
    if (availabilityOrder !== 0) return availabilityOrder;

    if (sort === 'FASTEST') {
      return (
        this.nullLast(left.pickupEtaMinutes) -
          this.nullLast(right.pickupEtaMinutes) ||
        left.fareMinimum - right.fareMinimum
      );
    }
    if (sort === 'BEST_VALUE') {
      return (
        (right.bestValueScore ?? -1) - (left.bestValueScore ?? -1) ||
        left.fareMinimum - right.fareMinimum
      );
    }
    return (
      left.fareMinimum - right.fareMinimum ||
      this.nullLast(left.pickupEtaMinutes) -
        this.nullLast(right.pickupEtaMinutes)
    );
  }

  private availabilityRank(quote: Quote): number {
    if (quote.availability === 'AVAILABLE') return 0;
    if (quote.availability === 'UNKNOWN') return 1;
    return 2;
  }

  private nullLast(value: number | null): number {
    return value ?? Number.POSITIVE_INFINITY;
  }

  private range(values: number[]): { minimum: number; maximum: number } {
    if (values.length === 0) return { minimum: 0, maximum: 0 };
    return {
      minimum: Math.min(...values),
      maximum: Math.max(...values),
    };
  }

  private inverseNormalise(
    value: number,
    range: { minimum: number; maximum: number },
  ): number {
    if (range.maximum === range.minimum) return 1;
    return 1 - (value - range.minimum) / (range.maximum - range.minimum);
  }

}
