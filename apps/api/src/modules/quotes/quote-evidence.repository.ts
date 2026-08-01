import type { Quote } from '@ridemitra/contracts';

import type { RawProviderQuote } from '../providers/provider-adapter';

export interface StoredQuoteEvidence {
  quoteId: string;
  providerCode: string;
  providerName: string;
  rawQuote: RawProviderQuote;
}

export abstract class QuoteEvidenceRepository {
  abstract findOwned(
    userId: string,
    quoteId: string,
  ): Promise<StoredQuoteEvidence | null>;
  abstract updateValidated(
    quoteId: string,
    providerName: string,
    quote: RawProviderQuote,
  ): Promise<Quote>;
}
