import { randomBytes } from 'node:crypto';

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import type { UserSessionView } from '@ridemitra/contracts';

import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { AuthRepository } from './auth.repository';
import type {
  LoginPersistenceInput,
  PersistedSession,
  RefreshRotationInput,
} from './auth.types';
import { AuthenticationService } from './authentication.service';
import { DevelopmentOtpDeliveryGateway } from './otp/development-otp-delivery.gateway';
import { InMemoryOtpChallengeStore } from './otp/in-memory-otp-challenge.store';

class FakeAuthRepository extends AuthRepository {
  lastLogin: LoginPersistenceInput | null = null;
  refreshHash: string | null = null;
  revokedSession = false;
  revokedDevice = false;

  completeLogin(input: LoginPersistenceInput): Promise<PersistedSession> {
    this.lastLogin = input;
    this.refreshHash = input.refreshTokenHash;
    return Promise.resolve(this.session());
  }

  rotateRefreshToken(
    input: RefreshRotationInput,
  ): Promise<PersistedSession | null> {
    if (input.currentRefreshTokenHash !== this.refreshHash) {
      return Promise.resolve(null);
    }
    this.refreshHash = input.nextRefreshTokenHash;
    return Promise.resolve(this.session());
  }

  revokeSession(_userId: string, _sessionId: string): Promise<boolean> {
    this.revokedSession = true;
    return Promise.resolve(true);
  }

  revokeDeviceSessions(
    _userId: string,
    _deviceId: string,
  ): Promise<number> {
    this.revokedDevice = true;
    return Promise.resolve(1);
  }

  isSessionActive(): Promise<boolean> {
    return Promise.resolve(!this.revokedSession && !this.revokedDevice);
  }

  listSessions(
    _userId: string,
    currentSessionId: string,
  ): Promise<UserSessionView[]> {
    return Promise.resolve([
      {
        id: currentSessionId,
        deviceId: 'device-id',
        platform: 'ANDROID',
        appVersion: '0.1.0',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        revokedAt: null,
        isCurrent: true,
      },
    ]);
  }

  private session(): PersistedSession {
    return {
      userId: 'user-id',
      userLocale: 'en-IN',
      deviceId: 'device-id',
      sessionId: 'session-id',
    };
  }
}

describe('AuthenticationService', () => {
  const encryptionKey = randomBytes(32).toString('base64');
  let store: InMemoryOtpChallengeStore;
  let repository: FakeAuthRepository;
  let service: AuthenticationService;

  beforeEach(() => {
    store = new InMemoryOtpChallengeStore();
    repository = new FakeAuthRepository();
    const config = new ConfigService({
      NODE_ENV: 'development',
      MOCK_OTP_FIXED_CODE: '123456',
      OTP_HMAC_SECRET: 'otp-secret-with-at-least-32-characters',
      OTP_TTL_SECONDS: 300,
      OTP_MAX_ATTEMPTS: 3,
      OTP_REQUEST_LIMIT_PER_HOUR: 2,
      JWT_ACCESS_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
    });
    service = new AuthenticationService(
      config,
      new SensitiveDataService(
        encryptionKey,
        'lookup-secret-with-at-least-32-characters',
      ),
      store,
      new DevelopmentOtpDeliveryGateway(),
      repository,
      new JwtService({
        secret: 'jwt-secret-with-at-least-32-characters',
      }),
    );
  });

  it('creates and verifies a RideMitra-only OTP without persisting plaintext', async () => {
    const requested = await service.requestOtp({
      phoneNumber: '98765 43210',
    });
    expect(requested.developmentCode).toBe('123456');

    const verified = await service.verifyOtp({
      challengeId: requested.challengeId,
      otp: '123456',
      device: {
        installationId: 'installation-id-long-enough',
        platform: 'ANDROID',
        appVersion: '0.1.0',
      },
    });

    expect(verified.user.id).toBe('user-id');
    expect(verified.tokens.accessToken).toBeTruthy();
    expect(verified.tokens.refreshToken.length).toBeGreaterThan(32);
    expect(repository.lastLogin?.phoneCiphertext).not.toContain('9876543210');
    expect(await store.get(requested.challengeId)).toBeNull();
  });

  it('rejects an incorrect OTP and preserves a later valid attempt', async () => {
    const requested = await service.requestOtp({
      phoneNumber: '+919876543210',
    });

    await expect(
      service.verifyOtp({
        challengeId: requested.challengeId,
        otp: '000000',
        device: {
          installationId: 'installation-id-long-enough',
          platform: 'IOS',
        },
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    await expect(
      service.verifyOtp({
        challengeId: requested.challengeId,
        otp: '123456',
        device: {
          installationId: 'installation-id-long-enough',
          platform: 'IOS',
        },
      }),
    ).resolves.toBeDefined();
  });

  it('rotates refresh tokens and rejects reuse of the previous token', async () => {
    const requested = await service.requestOtp({
      phoneNumber: '+919876543210',
    });
    const verified = await service.verifyOtp({
      challengeId: requested.challengeId,
      otp: '123456',
      device: {
        installationId: 'installation-id-long-enough',
        platform: 'ANDROID',
      },
    });

    const refreshed = await service.refresh(verified.tokens.refreshToken);
    expect(refreshed.tokens.refreshToken).not.toBe(
      verified.tokens.refreshToken,
    );
    await expect(
      service.refresh(verified.tokens.refreshToken),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('consumes a valid OTP exactly once under concurrent verification', async () => {
    const requested = await service.requestOtp({
      phoneNumber: '+919876543210',
    });
    const verification = {
      challengeId: requested.challengeId,
      otp: '123456',
      device: {
        installationId: 'installation-id-long-enough',
        platform: 'ANDROID' as const,
      },
    };

    const results = await Promise.allSettled([
      service.verifyOtp(verification),
      service.verifyOtp(verification),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
  });

  it('enforces per-phone OTP request limits', async () => {
    await service.requestOtp({ phoneNumber: '+919876543210' });
    await service.requestOtp({ phoneNumber: '+919876543210' });

    await expect(
      service.requestOtp({ phoneNumber: '+919876543210' }),
    ).rejects.toMatchObject({ status: 429 });
  });
});
