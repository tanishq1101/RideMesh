import type { OnModuleDestroy } from '@nestjs/common';
import { createClient, type RedisClientType } from 'redis';

import { WebhookReplayStore } from './webhook-replay.store';

export class RedisWebhookReplayStore
  extends WebhookReplayStore
  implements OnModuleDestroy
{
  private readonly client: RedisClientType;
  private connection: Promise<unknown> | null = null;

  constructor(redisUrl: string) {
    super();
    this.client = createClient({ url: redisUrl });
  }

  async claim(eventId: string, ttlSeconds: number): Promise<boolean> {
    if (!this.client.isOpen) {
      this.connection ??= this.client.connect();
      await this.connection;
    }
    const result = await this.client.set(
      `provider-webhook:${eventId}`,
      '1',
      { NX: true, EX: ttlSeconds },
    );
    return result === 'OK';
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) await this.client.quit();
  }
}
