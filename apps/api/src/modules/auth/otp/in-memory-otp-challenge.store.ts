import { timingSafeEqual } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import type { OtpChallenge } from '../auth.types';
import {
  OtpChallengeStore,
  type OtpConsumeResult,
} from './otp-challenge.store';

@Injectable()
export class InMemoryOtpChallengeStore extends OtpChallengeStore {
  private readonly challenges = new Map<string, OtpChallenge>();
  private readonly requestCounts = new Map<
    string,
    { count: number; expiresAt: number }
  >();

  save(challenge: OtpChallenge, _ttlSeconds: number): Promise<void> {
    this.challenges.set(challenge.id, challenge);
    return Promise.resolve();
  }

  get(challengeId: string): Promise<OtpChallenge | null> {
    const challenge = this.challenges.get(challengeId);
    if (challenge === undefined) return Promise.resolve(null);
    if (challenge.expiresAtEpochMs <= Date.now()) {
      this.challenges.delete(challengeId);
      return Promise.resolve(null);
    }
    return Promise.resolve({ ...challenge });
  }

  consume(
    challengeId: string,
    submittedOtpHash: string,
  ): Promise<OtpConsumeResult> {
    const challenge = this.challenges.get(challengeId);
    if (
      challenge === undefined ||
      challenge.expiresAtEpochMs <= Date.now()
    ) {
      this.challenges.delete(challengeId);
      return Promise.resolve({ status: 'EXPIRED' });
    }
    const expected = Buffer.from(challenge.otpHash);
    const submitted = Buffer.from(submittedOtpHash);
    if (
      expected.length === submitted.length &&
      timingSafeEqual(expected, submitted)
    ) {
      this.challenges.delete(challengeId);
      return Promise.resolve({ status: 'VALID', challenge: { ...challenge } });
    }
    challenge.attemptsRemaining -= 1;
    if (challenge.attemptsRemaining <= 0) {
      this.challenges.delete(challengeId);
      return Promise.resolve({ status: 'EXPIRED' });
    }
    return Promise.resolve({ status: 'INVALID' });
  }

  delete(challengeId: string): Promise<void> {
    this.challenges.delete(challengeId);
    return Promise.resolve();
  }

  incrementRequestCount(
    phoneLookupHash: string,
    windowSeconds: number,
  ): Promise<number> {
    const now = Date.now();
    const existing = this.requestCounts.get(phoneLookupHash);
    if (existing === undefined || existing.expiresAt <= now) {
      this.requestCounts.set(phoneLookupHash, {
        count: 1,
        expiresAt: now + windowSeconds * 1000,
      });
      return Promise.resolve(1);
    }
    existing.count += 1;
    return Promise.resolve(existing.count);
  }
}
