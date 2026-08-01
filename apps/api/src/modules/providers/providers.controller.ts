import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ProviderSummary } from '@ridemitra/contracts';

import { ProviderRegistry } from './provider-registry.service';

@ApiTags('providers')
@Controller({ path: 'providers', version: '1' })
export class ProvidersController {
  constructor(private readonly registry: ProviderRegistry) {}

  @Get()
  @ApiOperation({
    summary: 'List sandbox and approval-blocked production providers',
  })
  listProviders(): ProviderSummary[] {
    return this.registry.listProviders();
  }
}

