export interface RequestOtpRequest {
  phoneNumber: string;
}

export interface RequestOtpResponse {
  challengeId: string;
  expiresAt: string;
  resendAfterSeconds: number;
  delivery: 'SMS';
  developmentCode?: string;
}

export interface DeviceRegistration {
  installationId: string;
  platform: 'ANDROID' | 'IOS';
  appVersion?: string;
}

export interface VerifyOtpRequest {
  challengeId: string;
  otp: string;
  device: DeviceRegistration;
}

export interface AuthenticatedUser {
  id: string;
  locale: string;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface VerifyOtpResponse {
  user: AuthenticatedUser;
  deviceId: string;
  sessionId: string;
  tokens: AuthTokens;
}

export interface RefreshSessionRequest {
  refreshToken: string;
}

export interface RefreshSessionResponse {
  userId: string;
  deviceId: string;
  sessionId: string;
  tokens: AuthTokens;
}

export interface AccessTokenClaims {
  sub: string;
  sid: string;
  did: string;
  typ: 'access';
  iat?: number;
  exp?: number;
}

export interface UserSessionView {
  id: string;
  deviceId: string;
  platform: string;
  appVersion: string | null;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  isCurrent: boolean;
}
