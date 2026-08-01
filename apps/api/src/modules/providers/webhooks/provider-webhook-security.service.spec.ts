import { createHmac } from 'node:crypto';
import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ProviderWebhookSecurityService } from './provider-webhook-security.service';
import type { WebhookReplayStore } from './webhook-replay.store';

const secret = 'test-webhook-secret-that-is-longer-than-32';

describe('ProviderWebhookSecurityService', () => {
  function setup(claimed = true) {
    const replayStore = {
      claim: jest.fn().mockResolvedValue(claimed),
    } as unknown as WebhookReplayStore;
    return {
      replayStore,
      service: new ProviderWebhookSecurityService(
        new ConfigService({ WEBHOOK_HMAC_SECRET: secret }),
        replayStore,
      ),
    };
  }

  function headers(body: Buffer, timestamp: number) {
    return {
      'x-ridemitra-timestamp': String(timestamp),
      'x-ridemitra-event-id': 'event-123456',
      'x-ridemitra-signature': `v1=${createHmac('sha256', secret)
        .update(`${timestamp}.`)
        .update(body)
        .digest('base64url')}`,
    };
  }

  it('accepts a current valid signature and claims its event id', async () => {
    const body = Buffer.from('{"status":"CONFIRMED"}');
    const timestamp = Math.floor(Date.now() / 1000);
    const { service, replayStore } = setup();

    await expect(
      service.verify(body, headers(body, timestamp)),
    ).resolves.toEqual({ eventId: 'event-123456', timestamp });
    expect(replayStore.claim).toHaveBeenCalledWith('event-123456', 600);
  });

  it('rejects invalid signatures before claiming replay state', async () => {
    const body = Buffer.from('{}');
    const timestamp = Math.floor(Date.now() / 1000);
    const { service, replayStore } = setup();

    await expect(
      service.verify(body, {
        ...headers(body, timestamp),
        'x-ridemitra-signature': 'v1=invalid',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(replayStore.claim).not.toHaveBeenCalled();
  });

  it('rejects a correctly signed replayed event', async () => {
    const body = Buffer.from('{}');
    const timestamp = Math.floor(Date.now() / 1000);
    const { service } = setup(false);

    await expect(
      service.verify(body, headers(body, timestamp)),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
