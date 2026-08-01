import type {
  LoginPersistenceInput,
  PersistedSession,
  RefreshRotationInput,
} from './auth.types';
import type { UserSessionView } from '@ridemitra/contracts';

export abstract class AuthRepository {
  abstract completeLogin(
    input: LoginPersistenceInput,
  ): Promise<PersistedSession>;
  abstract rotateRefreshToken(
    input: RefreshRotationInput,
  ): Promise<PersistedSession | null>;
  abstract revokeSession(userId: string, sessionId: string): Promise<boolean>;
  abstract revokeDeviceSessions(
    userId: string,
    deviceId: string,
  ): Promise<number>;
  abstract isSessionActive(
    userId: string,
    sessionId: string,
    deviceId: string,
  ): Promise<boolean>;
  abstract listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<UserSessionView[]>;
}
