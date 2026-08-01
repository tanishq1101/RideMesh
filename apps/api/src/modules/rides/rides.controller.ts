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
  ActiveRidesResponse,
  RideView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from '../consents/consent.service';
import { RideService } from './ride.service';

@ApiTags('rides')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'rides', version: '1' })
export class RidesController {
  constructor(
    private readonly rides: RideService,
    private readonly consents: ConsentService,
  ) {}

  @Get('active')
  async active(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<ActiveRidesResponse> {
    await this.requireConsent(claims.sub);
    return this.rides.listActive(claims.sub);
  }

  @Get(':rideId')
  async get(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('rideId', new ParseUUIDPipe({ version: '4' })) rideId: string,
  ): Promise<RideView> {
    await this.requireConsent(claims.sub);
    return this.rides.get(claims.sub, rideId);
  }

  @Post(':rideId/reconcile')
  async reconcile(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('rideId', new ParseUUIDPipe({ version: '4' })) rideId: string,
  ): Promise<RideView> {
    await this.requireConsent(claims.sub);
    return this.rides.reconcile(claims.sub, rideId);
  }

  @Post(':rideId/sandbox/advance')
  async advanceSandbox(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('rideId', new ParseUUIDPipe({ version: '4' })) rideId: string,
  ): Promise<RideView> {
    await this.requireConsent(claims.sub);
    return this.rides.advanceSandbox(claims.sub, rideId);
  }

  private async requireConsent(userId: string): Promise<void> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'CORE_SERVICE',
      'rides:view',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active ride consent is required');
    }
  }
}
