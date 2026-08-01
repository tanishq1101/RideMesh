import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentRepository } from './consent.repository';
import { ConsentService } from './consent.service';
import { ConsentsController } from './consents.controller';
import { PrismaConsentRepository } from './prisma-consent.repository';

@Module({
  imports: [AuthModule],
  controllers: [ConsentsController],
  providers: [
    ConsentService,
    { provide: ConsentRepository, useClass: PrismaConsentRepository },
  ],
  exports: [ConsentService, ConsentRepository],
})
export class ConsentsModule {}

