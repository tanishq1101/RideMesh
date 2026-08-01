import {
  BadRequestException,
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  CompareQuotesResponse,
  RefreshQuoteResponse,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from '../consents/consent.service';
import { CompareQuotesDto } from './dto/compare-quotes.dto';
import { QuoteAggregationService } from './quote-aggregation.service';
import { QuoteValidationService } from './quote-validation.service';

@ApiTags('quotes')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'quotes', version: '1' })
export class QuotesController {
  constructor(
    private readonly aggregation: QuoteAggregationService,
    private readonly validation: QuoteValidationService,
    private readonly consents: ConsentService,
  ) {}

  @Post('compare')
  @ApiOperation({
    summary: 'Compare clearly labelled sandbox provider quotations',
  })
  @ApiResponse({ status: 201, description: 'Comparison completed or partially completed' })
  async compare(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() request: CompareQuotesDto,
  ): Promise<CompareQuotesResponse> {
    const [coreConsent, locationConsent] = await Promise.all([
      this.consents.hasActiveScope(
        claims.sub,
        'CORE_SERVICE',
        'quotes:compare',
      ),
      this.consents.hasActiveScope(
        claims.sub,
        'PRECISE_LOCATION',
        'routes:preview',
      ),
    ]);
    if (!coreConsent || !locationConsent) {
      throw new BadRequestException(
        'Active quote and location consent is required',
      );
    }
    return this.aggregation.compare(claims.sub, request);
  }

  @Post(':quoteId/refresh')
  @ApiOperation({
    summary: 'Revalidate a user-owned quotation with its sandbox provider',
  })
  async refresh(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('quoteId', new ParseUUIDPipe({ version: '4' })) quoteId: string,
  ): Promise<RefreshQuoteResponse> {
    const hasConsent = await this.consents.hasActiveScope(
      claims.sub,
      'CORE_SERVICE',
      'quotes:compare',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active quote consent is required');
    }
    return this.validation.refresh(claims.sub, quoteId);
  }
}
