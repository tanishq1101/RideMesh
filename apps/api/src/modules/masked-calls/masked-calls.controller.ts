import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  MaskedCallSessionView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from '../consents/consent.service';
import { MaskedCallService } from './masked-call.service';

@ApiTags('masked-calls')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'rides/:rideId/masked-calls', version: '1' })
export class MaskedCallsController {
  constructor(
    private readonly maskedCalls: MaskedCallService,
    private readonly consents: ConsentService,
  ) {}

  @Post()
  async create(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('rideId', new ParseUUIDPipe({ version: '4' })) rideId: string,
  ): Promise<MaskedCallSessionView> {
    await this.requireConsent(claims.sub);
    return this.maskedCalls.createOrReuse(claims.sub, rideId);
  }

  @Get('current')
  async current(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('rideId', new ParseUUIDPipe({ version: '4' })) rideId: string,
  ): Promise<MaskedCallSessionView | null> {
    await this.requireConsent(claims.sub);
    return this.maskedCalls.getCurrent(claims.sub, rideId);
  }

  private async requireConsent(userId: string): Promise<void> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'CORE_SERVICE',
      'masked-calls:create',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active masked-call consent is required');
    }
  }
}
