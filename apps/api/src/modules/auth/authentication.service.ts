import {
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
} from 'node:crypto';

import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type {
  AccessTokenClaims,
  AuthTokens,
  RefreshSessionResponse,
  RequestOtpResponse,
  VerifyOtpResponse,
  UserSessionView,
} from '@ridemitra/contracts';

import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { AuthRepository } from './auth.repository';
import type { PersistedSession } from './auth.types';
import type {
  DeviceRegistrationDto,
  RequestOtpDto,
  VerifyOtpDto,
} from './dto/auth.dto';
import { OtpChallengeStore } from './otp/otp-challenge.store';
import { OtpDeliveryGateway } from './otp/otp-delivery.gateway';

@Injectable()
export class AuthenticationService {
  private readonly otpTtlSeconds: number;
  private readonly otpMaxAttempts: number;
  private readonly otpRequestLimit: number;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;
  private readonly nodeEnvironment: string;
  private readonly otpHmacSecret: string;

  constructor(
    private readonly config: ConfigService,
    private readonly sensitiveData: SensitiveDataService,
    private readonly challenges: OtpChallengeStore,
    private readonly delivery: OtpDeliveryGateway,
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
  ) {
    this.otpTtlSeconds = config.get<number>('OTP_TTL_SECONDS', 300);
    this.otpMaxAttempts = config.get<number>('OTP_MAX_ATTEMPTS', 5);
    this.otpRequestLimit = config.get<number>('OTP_REQUEST_LIMIT_PER_HOUR', 5);
    this.accessTtlSeconds = config.get<number>('JWT_ACCESS_TTL_SECONDS', 900);
    this.refreshTtlDays = config.get<number>('REFRESH_TOKEN_TTL_DAYS', 30);
    this.nodeEnvironment = config.get<string>('NODE_ENV', 'development');
    this.otpHmacSecret = config.getOrThrow<string>('OTP_HMAC_SECRET');
  }

  async requestOtp(input: RequestOtpDto): Promise<RequestOtpResponse> {
    const phoneNumber = this.normaliseIndianPhoneNumber(input.phoneNumber);
    const phoneLookupHash = this.sensitiveData.lookupHash(phoneNumber);
    const requestCount = await this.challenges.incrementRequestCount(
      phoneLookupHash,
      60 * 60,
    );
    if (requestCount > this.otpRequestLimit) {
      throw new HttpException(
        'Too many OTP requests. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const challengeId = randomUUID();
    const otp = this.createOtp();
    const expiresAt = new Date(Date.now() + this.otpTtlSeconds * 1000);
    await this.challenges.save(
      {
        id: challengeId,
        phoneLookupHash,
        phoneCiphertext: this.sensitiveData.encrypt(phoneNumber),
        otpHash: this.hashOtp(challengeId, otp),
        attemptsRemaining: this.otpMaxAttempts,
        expiresAtEpochMs: expiresAt.getTime(),
      },
      this.otpTtlSeconds,
    );
    try {
      await this.delivery.sendOtp(phoneNumber, otp);
    } catch (error) {
      await this.challenges.delete(challengeId);
      throw error;
    }

    return {
      challengeId,
      expiresAt: expiresAt.toISOString(),
      resendAfterSeconds: 60,
      delivery: 'SMS',
      ...(this.nodeEnvironment === 'development'
        ? { developmentCode: otp }
        : {}),
    };
  }

  async verifyOtp(input: VerifyOtpDto): Promise<VerifyOtpResponse> {
    const submittedHash = this.hashOtp(input.challengeId, input.otp);
    const verification = await this.challenges.consume(
      input.challengeId,
      submittedHash,
    );
    if (verification.status !== 'VALID') {
      throw new UnauthorizedException('OTP challenge is invalid or expired');
    }
    const { challenge } = verification;
    const refreshToken = this.createRefreshToken();
    const refreshTokenExpiresAt = this.refreshExpiry();
    const persisted = await this.repository.completeLogin({
      phoneLookupHash: challenge.phoneLookupHash,
      phoneCiphertext: challenge.phoneCiphertext,
      installationIdHash: this.sensitiveData.lookupHash(
        input.device.installationId,
      ),
      device: input.device,
      refreshTokenHash: this.sensitiveData.secretHash(
        refreshToken,
        'refresh-token',
      ),
      refreshTokenExpiresAt,
    });
    const tokens = await this.issueTokens(
      persisted,
      refreshToken,
      refreshTokenExpiresAt,
    );
    return {
      user: { id: persisted.userId, locale: persisted.userLocale },
      deviceId: persisted.deviceId,
      sessionId: persisted.sessionId,
      tokens,
    };
  }

  async refresh(refreshToken: string): Promise<RefreshSessionResponse> {
    const nextRefreshToken = this.createRefreshToken();
    const nextExpiresAt = this.refreshExpiry();
    const persisted = await this.repository.rotateRefreshToken({
      currentRefreshTokenHash: this.sensitiveData.secretHash(
        refreshToken,
        'refresh-token',
      ),
      nextRefreshTokenHash: this.sensitiveData.secretHash(
        nextRefreshToken,
        'refresh-token',
      ),
      nextExpiresAt,
    });
    if (persisted === null) {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }
    return {
      userId: persisted.userId,
      deviceId: persisted.deviceId,
      sessionId: persisted.sessionId,
      tokens: await this.issueTokens(
        persisted,
        nextRefreshToken,
        nextExpiresAt,
      ),
    };
  }

  async logout(
    claims: AccessTokenClaims,
    revokeDevice: boolean,
  ): Promise<void> {
    if (revokeDevice) {
      await this.repository.revokeDeviceSessions(claims.sub, claims.did);
      return;
    }
    await this.repository.revokeSession(claims.sub, claims.sid);
  }

  listSessions(claims: AccessTokenClaims): Promise<UserSessionView[]> {
    return this.repository.listSessions(claims.sub, claims.sid);
  }

  async revokeSession(
    claims: AccessTokenClaims,
    sessionId: string,
  ): Promise<void> {
    const revoked = await this.repository.revokeSession(claims.sub, sessionId);
    if (!revoked) throw new NotFoundException('Active session not found');
  }

  private async issueTokens(
    session: PersistedSession,
    refreshToken: string,
    refreshTokenExpiresAt: Date,
  ): Promise<AuthTokens> {
    const accessTokenExpiresAt = new Date(
      Date.now() + this.accessTtlSeconds * 1000,
    );
    const claims: AccessTokenClaims = {
      sub: session.userId,
      sid: session.sessionId,
      did: session.deviceId,
      typ: 'access',
    };
    const accessToken = await this.jwt.signAsync(claims, {
      expiresIn: this.accessTtlSeconds,
    });
    return {
      accessToken,
      accessTokenExpiresAt: accessTokenExpiresAt.toISOString(),
      refreshToken,
      refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
    };
  }

  private createOtp(): string {
    const fixed = this.config.get<string>('MOCK_OTP_FIXED_CODE');
    if (this.nodeEnvironment !== 'production' && fixed !== undefined) {
      if (!/^\d{6}$/.test(fixed)) {
        throw new BadRequestException('MOCK_OTP_FIXED_CODE must be six digits');
      }
      return fixed;
    }
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  private createRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private hashOtp(challengeId: string, otp: string): string {
    return createHmac('sha256', this.otpHmacSecret)
      .update(`${challengeId}\0${otp}`)
      .digest('base64url');
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
  }

  private normaliseIndianPhoneNumber(input: string): string {
    const digits = input.replace(/[^\d+]/g, '');
    const withoutCountryCode = digits.startsWith('+91')
      ? digits.slice(3)
      : digits.startsWith('91') && digits.length === 12
        ? digits.slice(2)
        : digits;
    if (!/^[6-9]\d{9}$/.test(withoutCountryCode)) {
      throw new BadRequestException('Enter a valid Indian mobile number');
    }
    return `+91${withoutCountryCode}`;
  }
}
