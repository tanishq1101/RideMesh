import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { MaskedCallsModule } from '../masked-calls/masked-calls.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProvidersModule } from '../providers/providers.module';
import { RideStateMachine } from './ride-state-machine';
import { RideService } from './ride.service';
import { RidesController } from './rides.controller';

@Module({
  imports: [
    AuthModule,
    ConsentsModule,
    ProvidersModule,
    NotificationsModule,
    MaskedCallsModule,
  ],
  controllers: [RidesController],
  providers: [RideStateMachine, RideService],
  exports: [RideService],
})
export class RidesModule {}
