import { ForbiddenException, Injectable } from '@nestjs/common';
import type { UserSessionView } from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import type {
  LoginPersistenceInput,
  PersistedSession,
  RefreshRotationInput,
} from './auth.types';
import { AuthRepository } from './auth.repository';

@Injectable()
export class PrismaAuthRepository extends AuthRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  completeLogin(input: LoginPersistenceInput): Promise<PersistedSession> {
    return this.prisma.$transaction(async (transaction) => {
      const existingUser = await transaction.user.findUnique({
        where: { phoneLookupHash: input.phoneLookupHash },
      });
      if (
        existingUser !== null &&
        (existingUser.status !== 'ACTIVE' || existingUser.deletedAt !== null)
      ) {
        throw new ForbiddenException('Account is not available');
      }
      const user =
        existingUser ??
        (await transaction.user.create({
          data: {
            phoneLookupHash: input.phoneLookupHash,
            phoneCiphertext: input.phoneCiphertext,
          },
        }));

      const existingDevice = await transaction.device.findUnique({
        where: { installationIdHash: input.installationIdHash },
      });
      if (existingDevice !== null) {
        await transaction.userSession.updateMany({
          where: { deviceId: existingDevice.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      const device = await transaction.device.upsert({
        where: { installationIdHash: input.installationIdHash },
        update: {
          userId: user.id,
          platform: input.device.platform,
          appVersion: input.device.appVersion,
          lastSeenAt: new Date(),
          revokedAt: null,
        },
        create: {
          userId: user.id,
          installationIdHash: input.installationIdHash,
          platform: input.device.platform,
          appVersion: input.device.appVersion,
        },
      });
      const session = await transaction.userSession.create({
        data: {
          userId: user.id,
          deviceId: device.id,
          refreshTokenHash: input.refreshTokenHash,
          expiresAt: input.refreshTokenExpiresAt,
        },
      });
      await transaction.auditEvent.create({
        data: {
          userId: user.id,
          actorType: 'USER',
          actorId: user.id,
          action: 'AUTH_LOGIN_SUCCEEDED',
          entityType: 'UserSession',
          entityId: session.id,
          outcome: 'SUCCESS',
        },
      });
      return {
        userId: user.id,
        userLocale: user.locale,
        deviceId: device.id,
        sessionId: session.id,
      };
    });
  }

  rotateRefreshToken(
    input: RefreshRotationInput,
  ): Promise<PersistedSession | null> {
    return this.prisma.$transaction(async (transaction) => {
      const session = await transaction.userSession.findUnique({
        where: { refreshTokenHash: input.currentRefreshTokenHash },
        include: { user: true, device: true },
      });
      if (
        session === null ||
        session.revokedAt !== null ||
        session.expiresAt <= new Date() ||
        session.device.revokedAt !== null ||
        session.user.status !== 'ACTIVE' ||
        session.user.deletedAt !== null
      ) {
        return null;
      }
      const rotation = await transaction.userSession.updateMany({
        where: {
          id: session.id,
          refreshTokenHash: input.currentRefreshTokenHash,
          revokedAt: null,
        },
        data: {
          refreshTokenHash: input.nextRefreshTokenHash,
          expiresAt: input.nextExpiresAt,
        },
      });
      if (rotation.count !== 1) return null;
      return {
        userId: session.userId,
        userLocale: session.user.locale,
        deviceId: session.deviceId,
        sessionId: session.id,
      };
    });
  }

  async revokeSession(userId: string, sessionId: string): Promise<boolean> {
    const result = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count === 1;
  }

  async revokeDeviceSessions(
    userId: string,
    deviceId: string,
  ): Promise<number> {
    const result = await this.prisma.$transaction(async (transaction) => {
      await transaction.device.updateMany({
        where: { id: deviceId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return transaction.userSession.updateMany({
        where: { deviceId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return result.count;
  }

  async isSessionActive(
    userId: string,
    sessionId: string,
    deviceId: string,
  ): Promise<boolean> {
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        userId,
        deviceId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        device: { revokedAt: null },
        user: { status: 'ACTIVE', deletedAt: null },
      },
      select: { id: true },
    });
    return session !== null;
  }

  async listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<UserSessionView[]> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId },
      include: { device: true },
      orderBy: { createdAt: 'desc' },
    });
    return sessions.map((session) => ({
      id: session.id,
      deviceId: session.deviceId,
      platform: session.device.platform,
      appVersion: session.device.appVersion,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      revokedAt: session.revokedAt?.toISOString() ?? null,
      isCurrent: session.id === currentSessionId,
    }));
  }
}
