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
  ProviderConnectionView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConnectProviderDto } from './dto/connect-provider.dto';
import { ProviderConnectionService } from './provider-connection.service';

@ApiTags('provider connections')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'providers', version: '1' })
export class ProviderConnectionsController {
  constructor(private readonly connections: ProviderConnectionService) {}

  @Get('connections')
  @ApiOperation({ summary: 'List current user provider connections' })
  list(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<ProviderConnectionView[]> {
    return this.connections.list(claims.sub);
  }

  @Post(':providerId/connect')
  @ApiOperation({ summary: 'Connect one provider with explicit scopes' })
  connect(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('providerId') providerId: string,
    @Body() input: ConnectProviderDto,
  ): Promise<ProviderConnectionView> {
    return this.connections.connect(claims.sub, providerId, input);
  }

  @Delete(':providerId/connection')
  @ApiOperation({ summary: 'Disconnect and revoke one provider connection' })
  disconnect(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('providerId') providerId: string,
  ): Promise<ProviderConnectionView> {
    return this.connections.disconnect(claims.sub, providerId);
  }
}

