import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { SensitiveDataService } from './sensitive-data.service';

@Global()
@Module({
  providers: [
    {
      provide: SensitiveDataService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): SensitiveDataService =>
        new SensitiveDataService(
          config.getOrThrow<string>('FIELD_ENCRYPTION_KEY'),
          config.getOrThrow<string>('LOOKUP_HMAC_SECRET'),
        ),
    },
  ],
  exports: [SensitiveDataService],
})
export class SecurityModule {}

