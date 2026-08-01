import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { WebhookReplayStore } from './webhook-replay.store';

export interface VerifiedProviderWebhook {
  eventId: string;
  timestamp: number;
}

@Injectable()
export class ProviderWebhookSecurityService {
  private readonly toleranceSeconds = 300;

  constructor(
    private readonly config: ConfigService,
    private readonly replayStore: WebhookReplayStore,
  ) {}

  async verify(
    rawBody: Buffer | undefined,
    headers: Readonly<Record<string, string | string[] | undefined>>,
  ): Promise<VerifiedProviderWebhook> {
    if (rawBody === undefined) {
      throw new BadRequestException('Raw webhook body is unavailable');
    }
    const timestampValue = this.single(headers['x-ridemitra-timestamp']);
    const eventId = this.single(headers['x-ridemitra-event-id']);
    const signature = this.single(headers['x-ridemitra-signature']);
    const timestamp = Number(timestampValue);
    if (
      !Number.isInteger(timestamp) ||
      eventId === undefined ||
      eventId.length < 8 ||
      signature === undefined
    ) {
      throw new BadRequestException('Webhook security headers are invalid');
    }
    if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > this.toleranceSeconds) {
      throw new UnauthorizedException('Webhook timestamp is outside tolerance');
    }
    const expected = `v1=${createHmac(
      'sha256',
      this.config.getOrThrow<string>('WEBHOOK_HMAC_SECRET'),
    )
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest('base64url')}`;
    const suppliedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (
      suppliedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(suppliedBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException('Webhook signature is invalid');
    }
    if (!(await this.replayStore.claim(eventId, this.toleranceSeconds * 2))) {
      throw new ConflictException({
        code: 'WEBHOOK_REPLAY',
        message: 'Webhook event was already processed',
      });
    }
    return { eventId, timestamp };
  }

  private single(
    value: string | string[] | undefined,
  ): string | undefined {
    return Array.isArray(value) ? value[0] : value;
  }
}
