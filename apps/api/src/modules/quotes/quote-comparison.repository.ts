import type {
  BestValueMethodology,
  CompareQuotesRequest,
  Quote,
} from '@ridemitra/contracts';

import type { RawProviderQuote } from '../providers/provider-adapter';

export interface PersistableProviderQuote {
  publicQuote: Quote;
  rawQuote: RawProviderQuote;
  providerCode: string;
}

export interface SaveQuoteComparison {
  userId: string;
  request: CompareQuotesRequest;
  quotes: PersistableProviderQuote[];
  partial: boolean;
  retrievedAt: Date;
  bestValueMethodology: BestValueMethodology;
}

export abstract class QuoteComparisonRepository {
  abstract assertRouteOwned(
    userId: string,
    request: CompareQuotesRequest,
  ): Promise<void>;
  abstract save(input: SaveQuoteComparison): Promise<string>;
}
