import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { RefreshQuoteResponse } from '@ridemitra/contracts';

import type { RawProviderQuote } from '../providers/provider-adapter';
import { ProviderRegistry } from '../providers/provider-registry.service';
import {
  QuoteEvidenceRepository,
  type StoredQuoteEvidence,
} from './quote-evidence.repository';
import { toPublicQuote } from './quote-mapper';

export interface ValidatedOwnedQuote {
  evidence: StoredQuoteEvidence;
  quote: RawProviderQuote;
  priceChanged: boolean;
}

@Injectable()
export class QuoteValidationService {
  constructor(
    private readonly evidence: QuoteEvidenceRepository,
    private readonly registry: ProviderRegistry,
  ) {}

  async validateOwned(
    userId: string,
    quoteId: string,
  ): Promise<ValidatedOwnedQuote> {
    const evidence = await this.evidence.findOwned(userId, quoteId);
    if (evidence === null) {
      throw new NotFoundException('Quotation was not found');
    }
    const adapter = this.registry.getAdapter(evidence.providerCode);
    if (adapter === undefined) {
      throw new ServiceUnavailableException('Quoted provider is unavailable');
    }
    const result = await adapter.validateQuote(evidence.rawQuote);
    if (!result.ok) {
      if (result.code === 'QUOTE_EXPIRED' || result.code === 'QUOTE_CHANGED') {
        throw new ConflictException({
          code: result.code,
          message: result.message,
        });
      }
      throw new ServiceUnavailableException({
        code: result.code,
        message: result.message,
      });
    }
    await this.evidence.updateValidated(
      quoteId,
      evidence.providerName,
      result.value.quote,
    );
    return {
      evidence,
      quote: result.value.quote,
      priceChanged: result.value.priceChanged,
    };
  }

  async refresh(
    userId: string,
    quoteId: string,
  ): Promise<RefreshQuoteResponse> {
    const validated = await this.validateOwned(userId, quoteId);
    const quote = toPublicQuote(
      quoteId,
      validated.evidence.providerName,
      validated.quote,
    );
    quote.providerId = validated.evidence.providerCode;
    return {
      quote,
      priceChanged: validated.priceChanged,
      refreshedAt: new Date().toISOString(),
      sandbox: true,
    };
  }
}
