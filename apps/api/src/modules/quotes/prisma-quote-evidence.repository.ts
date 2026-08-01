import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import type { RawProviderQuote } from '../providers/provider-adapter';
import {
  QuoteEvidenceRepository,
  type StoredQuoteEvidence,
} from './quote-evidence.repository';
import { toPublicQuote } from './quote-mapper';

@Injectable()
export class PrismaQuoteEvidenceRepository extends QuoteEvidenceRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {
    super();
  }

  async findOwned(
    userId: string,
    quoteId: string,
  ): Promise<StoredQuoteEvidence | null> {
    const quote = await this.prisma.quote.findFirst({
      where: {
        id: quoteId,
        comparison: { userId },
      },
      include: { provider: { select: { code: true, name: true } } },
    });
    if (quote === null || quote.rawResponseCiphertext === null) return null;

    const parsed = JSON.parse(
      this.sensitiveData.decrypt(quote.rawResponseCiphertext),
    ) as Omit<RawProviderQuote, 'quoteExpiresAt' | 'retrievedAt'> & {
      quoteExpiresAt: string;
      retrievedAt: string;
    };
    return {
      quoteId: quote.id,
      providerCode: quote.provider.code,
      providerName: quote.provider.name,
      rawQuote: {
        ...parsed,
        quoteExpiresAt: new Date(parsed.quoteExpiresAt),
        retrievedAt: new Date(parsed.retrievedAt),
      },
    };
  }

  async updateValidated(
    quoteId: string,
    providerName: string,
    rawQuote: RawProviderQuote,
  ) {
    await this.prisma.quote.update({
      where: { id: quoteId },
      data: {
        fareMinimum: rawQuote.fareMinimum,
        fareMaximum: rawQuote.fareMaximum,
        pickupEtaMinutes: rawQuote.pickupEtaMinutes,
        tripDurationMinutes: rawQuote.tripDurationMinutes,
        distanceKm: rawQuote.distanceKm,
        surgeMultiplier: rawQuote.surgeMultiplier,
        driverRating: rawQuote.driverRating,
        bookingMethod: rawQuote.bookingMethod,
        deepLinkCiphertext:
          rawQuote.deepLink === null
            ? null
            : this.sensitiveData.encrypt(rawQuote.deepLink),
        availability: rawQuote.availability,
        isCached: rawQuote.isCached,
        isPredicted: rawQuote.isPredicted,
        retrievedAt: rawQuote.retrievedAt,
        expiresAt: rawQuote.quoteExpiresAt,
        rawResponseCiphertext: this.sensitiveData.encrypt(
          JSON.stringify(rawQuote),
        ),
      },
    });
    return toPublicQuote(quoteId, providerName, rawQuote);
  }
}
