import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { MaskedCallService } from './masked-call.service';
import { MaskedCallsController } from './masked-calls.controller';

@Module({
  imports: [AuthModule, ConsentsModule],
  controllers: [MaskedCallsController],
  providers: [MaskedCallService],
  exports: [MaskedCallService],
})
export class MaskedCallsModule {}
