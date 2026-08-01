import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import type {
  RefreshSessionResponse,
  VerifyOtpResponse,
} from '@ridemitra/contracts';

const SESSION_KEY = 'ridemitra.session.v1';
const INSTALLATION_KEY = 'ridemitra.installation.v1';

export type StoredSession = VerifyOtpResponse;

export const sessionStore = {
  async get(): Promise<StoredSession | null> {
    const value = await SecureStore.getItemAsync(SESSION_KEY);
    if (value === null) return null;
    try {
      return JSON.parse(value) as StoredSession;
    } catch {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      return null;
    }
  },

  async set(session: StoredSession): Promise<void> {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async updateAfterRefresh(
    refresh: RefreshSessionResponse,
  ): Promise<StoredSession | null> {
    const existing = await this.get();
    if (existing === null) return null;
    const next: StoredSession = {
      ...existing,
      deviceId: refresh.deviceId,
      sessionId: refresh.sessionId,
      tokens: refresh.tokens,
    };
    await this.set(next);
    return next;
  },

  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  },

  async installationId(): Promise<string> {
    const existing = await SecureStore.getItemAsync(INSTALLATION_KEY);
    if (existing !== null) return existing;
    const generated = Crypto.randomUUID();
    await SecureStore.setItemAsync(INSTALLATION_KEY, generated, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return generated;
  },
};

