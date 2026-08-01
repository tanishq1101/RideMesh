import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  NotificationView,
  RideStatus,
} from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';

const STATUS_COPY: Record<RideStatus, { title: string; message: string }> = {
  REQUESTED: {
    title: 'Ride requested',
    message: 'The sandbox provider received your ride request.',
  },
  CONFIRMED: {
    title: 'Ride confirmed',
    message: 'The sandbox provider confirmed your ride.',
  },
  DRIVER_ASSIGNED: {
    title: 'Driver assigned',
    message: 'A sandbox driver and vehicle were assigned.',
  },
  DRIVER_ARRIVING: {
    title: 'Driver approaching',
    message: 'Your sandbox driver is approaching the pickup.',
  },
  DRIVER_ARRIVED: {
    title: 'Driver arrived',
    message: 'Your sandbox driver is at the pickup point.',
  },
  IN_PROGRESS: {
    title: 'Ride in progress',
    message: 'Your sandbox ride has started.',
  },
  COMPLETED: {
    title: 'Ride completed',
    message: 'Your sandbox ride was completed.',
  },
  CANCELLED: {
    title: 'Ride cancelled',
    message: 'Your sandbox ride was cancelled.',
  },
  FAILED: {
    title: 'Ride update failed',
    message: 'The sandbox provider marked this ride as failed.',
  },
};

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {}

  async notifyRideStatus(
    userId: string,
    rideId: string,
    status: RideStatus,
  ): Promise<void> {
    const copy = STATUS_COPY[status];
    await this.prisma.notification.create({
      data: {
        userId,
        channel: 'IN_APP',
        templateKey: `ride.${status.toLowerCase()}`,
        payload: {
          title: copy.title,
          message: copy.message,
          rideId,
          sandbox: true,
        },
        status: 'SENT',
        sentAt: new Date(),
      },
    });
  }

  async list(userId: string): Promise<NotificationView[]> {
    const notifications = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return notifications.map((notification) => {
      const payload = notification.payload as Record<string, unknown>;
      return {
        notificationId: notification.id,
        channel:
          notification.channel === 'PUSH_SANDBOX'
            ? 'PUSH_SANDBOX'
            : 'IN_APP',
        templateKey: notification.templateKey,
        title:
          typeof payload.title === 'string' ? payload.title : 'Ride update',
        message:
          typeof payload.message === 'string' ? payload.message : '',
        rideId: typeof payload.rideId === 'string' ? payload.rideId : null,
        status: notification.status,
        createdAt: notification.createdAt.toISOString(),
        readAt: notification.readAt?.toISOString() ?? null,
        sandbox: payload.sandbox === true,
      };
    });
  }

  async markRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationView> {
    const changed = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { status: 'READ', readAt: new Date() },
    });
    if (changed.count !== 1) {
      throw new NotFoundException('Notification was not found');
    }
    const notification = await this.prisma.notification.findFirstOrThrow({
      where: { id: notificationId, userId },
    });
    return this.toView(notification);
  }

  async registerPushToken(
    userId: string,
    deviceId: string,
    pushToken: string,
  ): Promise<void> {
    const changed = await this.prisma.device.updateMany({
      where: { id: deviceId, userId, revokedAt: null },
      data: {
        pushTokenCiphertext: this.sensitiveData.encrypt(pushToken),
        lastSeenAt: new Date(),
      },
    });
    if (changed.count !== 1) throw new NotFoundException('Device was not found');
  }

  private toView(notification: {
    id: string;
    channel: string;
    templateKey: string;
    payload: unknown;
    status: 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'READ';
    createdAt: Date;
    readAt: Date | null;
  }): NotificationView {
    const payload = notification.payload as Record<string, unknown>;
    return {
      notificationId: notification.id,
      channel:
        notification.channel === 'PUSH_SANDBOX'
          ? 'PUSH_SANDBOX'
          : 'IN_APP',
      templateKey: notification.templateKey,
      title:
        typeof payload.title === 'string' ? payload.title : 'Ride update',
      message: typeof payload.message === 'string' ? payload.message : '',
      rideId: typeof payload.rideId === 'string' ? payload.rideId : null,
      status: notification.status,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
      sandbox: payload.sandbox === true,
    };
  }
}
