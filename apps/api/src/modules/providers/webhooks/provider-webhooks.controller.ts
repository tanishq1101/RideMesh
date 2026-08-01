import {
  Body,
  Controller,
  Headers,
  HttpCode,
  NotImplementedException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { ProviderRegistry } from '../provider-registry.service';
import { ProviderWebhookSecurityService } from './provider-webhook-security.service';

@ApiTags('provider-webhooks')
@Controller({ path: 'webhooks/providers', version: '1' })
export class ProviderWebhooksController {
  constructor(
    private readonly security: ProviderWebhookSecurityService,
    private readonly registry: ProviderRegistry,
  ) {}

  @Post(':providerId')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Receive a signed, replay-protected provider event',
  })
  async receive(
    @Param('providerId') providerId: string,
    @Req() request: { rawBody?: Buffer },
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() payload: unknown,
  ): Promise<{ accepted: true; eventId: string }> {
    const verified = await this.security.verify(request.rawBody, headers);
    const adapter = this.registry.getAdapter(providerId);
    if (adapter === undefined) {
      throw new NotImplementedException('Provider webhook is not configured');
    }
    const result = await adapter.handleWebhook(
      payload,
      Object.fromEntries(
        Object.entries(headers).flatMap(([key, value]) =>
          typeof value === 'string' ? [[key, value]] : [],
        ),
      ),
    );
    if (!result.ok) {
      throw new NotImplementedException({
        code: result.code,
        message: result.message,
      });
    }
    return { accepted: true, eventId: verified.eventId };
  }
}
