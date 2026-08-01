import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { resolve } from 'node:path';

import { DatabaseModule } from './common/database/database.module';
import { SecurityModule } from './common/security/security.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConsentsModule } from './modules/consents/consents.module';
import { PlacesModule } from './modules/places/places.module';
import { RoutesModule } from './modules/routes/routes.module';
import { HealthModule } from './modules/health/health.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { RidesModule } from './modules/rides/rides.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MaskedCallsModule } from './modules/masked-calls/masked-calls.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Workspace scripts execute the API with apps/api as their working
      // directory, while the shared development configuration lives at the
      // repository root.
      envFilePath: resolve(__dirname, '../../../.env'),
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),
        PORT: Joi.number().port().default(3000),
        DATABASE_URL: Joi.string().required(),
        REDIS_URL: Joi.string().uri().when('OTP_STORE', {
          is: 'redis',
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
        JWT_ACCESS_SECRET: Joi.string().min(32).required(),
        OTP_HMAC_SECRET: Joi.string().min(32).required(),
        LOOKUP_HMAC_SECRET: Joi.string().min(32).required(),
        FIELD_ENCRYPTION_KEY: Joi.string().base64().required(),
        WEBHOOK_HMAC_SECRET: Joi.string().min(32).required(),
        JWT_ACCESS_TTL_SECONDS: Joi.number().integer().min(60).default(900),
        REFRESH_TOKEN_TTL_DAYS: Joi.number().integer().min(1).default(30),
        OTP_TTL_SECONDS: Joi.number().integer().min(60).max(600).default(300),
        OTP_MAX_ATTEMPTS: Joi.number().integer().min(1).max(10).default(5),
        OTP_REQUEST_LIMIT_PER_HOUR: Joi.number()
          .integer()
          .min(1)
          .max(20)
          .default(5),
        OTP_STORE: Joi.string().valid('memory', 'redis').default('redis'),
        MAPS_PROVIDER: Joi.string().valid('mock', 'google').default('mock'),
        ENABLE_API_DOCS: Joi.boolean().default(false),
        MOCK_PROVIDER_MIN_DELAY_MS: Joi.number().min(0).default(150),
        MOCK_PROVIDER_MAX_DELAY_MS: Joi.number().min(0).default(700),
        MOCK_PROVIDER_FAILURE_RATE: Joi.number().min(0).max(1).default(0),
        MOCK_PROVIDER_PRICE_CHANGE_RATE: Joi.number().min(0).max(1).default(0),
      }),
    }),
    DatabaseModule,
    SecurityModule,
    AuthModule,
    ConsentsModule,
    PlacesModule,
    RoutesModule,
    HealthModule,
    ProvidersModule,
    QuotesModule,
    NotificationsModule,
    MaskedCallsModule,
    RidesModule,
    BookingsModule,
  ],
})
export class AppModule {}
