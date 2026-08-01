import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { MockOlaAdapter } from './mock/mock-ola.adapter';
import { MockRapidoAdapter } from './mock/mock-rapido.adapter';
import { MockUberAdapter } from './mock/mock-uber.adapter';
import { ProviderRegistry } from './provider-registry.service';
import { ProviderConnectionRepository } from './provider-connection.repository';
import { ProviderConnectionService } from './provider-connection.service';
import { ProviderConnectionsController } from './provider-connections.controller';
import { PrismaProviderConnectionRepository } from './prisma-provider-connection.repository';
import { ProvidersController } from './providers.controller';
import { ConfigService } from '@nestjs/config';
import { ProviderWebhooksController } from './webhooks/provider-webhooks.controller';
import { ProviderWebhookSecurityService } from './webhooks/provider-webhook-security.service';
import { RedisWebhookReplayStore } from './webhooks/redis-webhook-replay.store';
import { WebhookReplayStore } from './webhooks/webhook-replay.store';

@Module({
  imports: [AuthModule, ConsentsModule],
  controllers: [
    ProvidersController,
    ProviderConnectionsController,
    ProviderWebhooksController,
  ],
  providers: [
    MockUberAdapter,
    MockOlaAdapter,
    MockRapidoAdapter,
    ProviderRegistry,
    ProviderConnectionService,
    ProviderWebhookSecurityService,
    {
      provide: WebhookReplayStore,
      inject: [ConfigService],
      useFactory: (config: ConfigService): WebhookReplayStore =>
        new RedisWebhookReplayStore(
          config.getOrThrow<string>('REDIS_URL'),
        ),
    },
    {
      provide: ProviderConnectionRepository,
      useClass: PrismaProviderConnectionRepository,
    },
  ],
  exports: [ProviderRegistry],
})
export class ProvidersModule {}
