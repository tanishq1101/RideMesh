import type {
  Availability,
  BookingMethod,
  DataProvenance,
  NormalisedMode,
  RouteRequest,
} from './providers';

export const QUOTE_SORTS = ['DEFAULT', 'CHEAPEST', 'FASTEST', 'BEST_VALUE'] as const;
export type QuoteSort = (typeof QUOTE_SORTS)[number];

export interface CompareQuotesRequest extends RouteRequest {
  searchRequestId: string;
  routeSnapshotId: string;
  mode: NormalisedMode;
  sort?: QuoteSort;
}

export interface Quote {
  quoteId: string;
  providerId: string;
  providerName: string;
  providerProductId: string;
  providerProductName: string;
  normalisedMode: NormalisedMode;
  fareMinimum: number;
  fareMaximum: number;
  currency: 'INR';
  pickupEtaMinutes: number | null;
  tripDurationMinutes: number | null;
  distanceKm: number | null;
  surgeMultiplier: number | null;
  quoteExpiresAt: string;
  driverRating: number | null;
  bookingMethod: BookingMethod;
  deepLink: string | null;
  availability: Availability;
  retrievedAt: string;
  isCached: boolean;
  isPredicted: boolean;
  provenance: DataProvenance;
  bestValueScore: number | null;
  recommendationReasons: string[];
  badges: Array<'CHEAPEST' | 'FASTEST' | 'BEST_VALUE'>;
}

export interface ProviderQuoteOutcome {
  providerId: string;
  providerName: string;
  status: 'SUCCESS' | 'FAILED' | 'TIMED_OUT' | 'NOT_CONNECTED';
  quoteCount: number;
  code?: string;
  message?: string;
}

export interface BestValueMethodology {
  fareWeight: number;
  etaWeight: number;
  availabilityWeight: number;
  description: string;
}

export interface CompareQuotesResponse {
  comparisonId: string;
  sandbox: boolean;
  partial: boolean;
  retrievedAt: string;
  quotes: Quote[];
  providerOutcomes: ProviderQuoteOutcome[];
  bestValueMethodology: BestValueMethodology;
}

export interface RefreshQuoteResponse {
  quote: Quote;
  priceChanged: boolean;
  refreshedAt: string;
  sandbox: boolean;
}
