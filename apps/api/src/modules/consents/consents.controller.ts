import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  ConsentRecordView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from './consent.service';
import { GrantConsentDto } from './dto/grant-consent.dto';

@ApiTags('consents')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'consents', version: '1' })
export class ConsentsController {
  constructor(private readonly consents: ConsentService) {}

  @Get()
  @ApiOperation({ summary: 'List consent history for the current user' })
  list(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<ConsentRecordView[]> {
    return this.consents.list(claims.sub);
  }

  @Post()
  @ApiOperation({ summary: 'Grant a purpose-specific, versioned consent' })
  grant(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() input: GrantConsentDto,
  ): Promise<ConsentRecordView> {
    return this.consents.grant(claims.sub, input);
  }

  @Delete(':consentId')
  @ApiOperation({ summary: 'Withdraw a consent owned by the current user' })
  withdraw(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('consentId') consentId: string,
  ): Promise<ConsentRecordView> {
    return this.consents.withdraw(claims.sub, consentId);
  }
}

