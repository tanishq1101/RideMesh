import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  NotificationView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from '../consents/consent.service';
import { RegisterPushTokenDto } from './dto/register-push-token.dto';
import { NotificationService } from './notification.service';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationService,
    private readonly consents: ConsentService,
  ) {}

  @Get()
  async list(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<NotificationView[]> {
    await this.requireRideConsent(claims.sub);
    return this.notifications.list(claims.sub);
  }

  @Post(':notificationId/read')
  async markRead(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('notificationId', new ParseUUIDPipe({ version: '4' }))
    notificationId: string,
  ): Promise<NotificationView> {
    await this.requireRideConsent(claims.sub);
    return this.notifications.markRead(claims.sub, notificationId);
  }

  @Post('devices/current/push-token')
  @HttpCode(204)
  async registerPushToken(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() input: RegisterPushTokenDto,
  ): Promise<void> {
    const hasConsent = await this.consents.hasActiveScope(
      claims.sub,
      'NOTIFICATIONS',
      'notifications:push',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active push-notification consent is required');
    }
    await this.notifications.registerPushToken(
      claims.sub,
      claims.did,
      input.pushToken,
    );
  }

  private async requireRideConsent(userId: string): Promise<void> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'CORE_SERVICE',
      'rides:view',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active ride consent is required');
    }
  }
}
