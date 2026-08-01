import type { DeviceRegistration } from '@ridemitra/contracts';

export interface OtpChallenge {
  id: string;
  phoneLookupHash: string;
  phoneCiphertext: string;
  otpHash: string;
  attemptsRemaining: number;
  expiresAtEpochMs: number;
}

export interface LoginPersistenceInput {
  phoneLookupHash: string;
  phoneCiphertext: string;
  installationIdHash: string;
  device: DeviceRegistration;
  refreshTokenHash: string;
  refreshTokenExpiresAt: Date;
}

export interface PersistedSession {
  userId: string;
  userLocale: string;
  deviceId: string;
  sessionId: string;
}

export interface RefreshRotationInput {
  currentRefreshTokenHash: string;
  nextRefreshTokenHash: string;
  nextExpiresAt: Date;
}

