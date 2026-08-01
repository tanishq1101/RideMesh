import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { ProvidersModule } from '../providers/providers.module';
import { PrismaQuoteComparisonRepository } from './prisma-quote-comparison.repository';
import { PrismaQuoteEvidenceRepository } from './prisma-quote-evidence.repository';
import { QuoteAggregationService } from './quote-aggregation.service';
import { QuoteComparisonRepository } from './quote-comparison.repository';
import { QuoteEvidenceRepository } from './quote-evidence.repository';
import { QuoteRankingService } from './quote-ranking.service';
import { QuoteValidationService } from './quote-validation.service';
import { QuotesController } from './quotes.controller';

@Module({
  imports: [AuthModule, ConsentsModule, ProvidersModule],
  controllers: [QuotesController],
  providers: [
    QuoteAggregationService,
    QuoteRankingService,
    QuoteValidationService,
    {
      provide: QuoteComparisonRepository,
      useClass: PrismaQuoteComparisonRepository,
    },
    {
      provide: QuoteEvidenceRepository,
      useClass: PrismaQuoteEvidenceRepository,
    },
  ],
  exports: [QuoteValidationService],
})
export class QuotesModule {}
