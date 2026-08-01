import type { OtpChallenge } from '../auth.types';

export type OtpConsumeResult =
  | { status: 'VALID'; challenge: OtpChallenge }
  | { status: 'INVALID' | 'EXPIRED' };

export abstract class OtpChallengeStore {
  abstract save(challenge: OtpChallenge, ttlSeconds: number): Promise<void>;
  abstract get(challengeId: string): Promise<OtpChallenge | null>;
  abstract consume(
    challengeId: string,
    submittedOtpHash: string,
  ): Promise<OtpConsumeResult>;
  abstract delete(challengeId: string): Promise<void>;
  abstract incrementRequestCount(
    phoneLookupHash: string,
    windowSeconds: number,
  ): Promise<number>;
}
