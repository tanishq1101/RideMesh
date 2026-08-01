import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { NotificationService } from './notification.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [AuthModule, ConsentsModule],
  controllers: [NotificationsController],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationsModule {}
