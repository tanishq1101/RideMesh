import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { createClient, type RedisClientType } from 'redis';

import type { OtpChallenge } from '../auth.types';
import {
  OtpChallengeStore,
  type OtpConsumeResult,
} from './otp-challenge.store';

@Injectable()
export class RedisOtpChallengeStore
  extends OtpChallengeStore
  implements OnModuleDestroy
{
  private readonly client: RedisClientType;
  private connecting: Promise<void> | null = null;

  constructor(redisUrl: string) {
    super();
    this.client = createClient({ url: redisUrl });
  }

  async save(challenge: OtpChallenge, ttlSeconds: number): Promise<void> {
    await this.ensureConnected();
    await this.client.set(this.challengeKey(challenge.id), JSON.stringify(challenge), {
      EX: ttlSeconds,
    });
  }

  async get(challengeId: string): Promise<OtpChallenge | null> {
    await this.ensureConnected();
    const value = await this.client.get(this.challengeKey(challengeId));
    if (value === null) return null;
    return JSON.parse(value) as OtpChallenge;
  }

  async consume(
    challengeId: string,
    submittedOtpHash: string,
  ): Promise<OtpConsumeResult> {
    await this.ensureConnected();
    const key = this.challengeKey(challengeId);
    const result = await this.client.eval(
      `
        local raw = redis.call('GET', KEYS[1])
        if not raw then return cjson.encode({status = 'EXPIRED'}) end
        local challenge = cjson.decode(raw)
        if challenge.otpHash == ARGV[1] then
          redis.call('DEL', KEYS[1])
          return cjson.encode({status = 'VALID', challenge = challenge})
        end
        challenge.attemptsRemaining = challenge.attemptsRemaining - 1
        if challenge.attemptsRemaining <= 0 then
          redis.call('DEL', KEYS[1])
          return cjson.encode({status = 'EXPIRED'})
        end
        local ttl = redis.call('TTL', KEYS[1])
        redis.call('SET', KEYS[1], cjson.encode(challenge), 'EX', math.max(1, ttl))
        return cjson.encode({status = 'INVALID'})
      `,
      { keys: [key], arguments: [submittedOtpHash] },
    );
    return JSON.parse(String(result)) as OtpConsumeResult;
  }

  async delete(challengeId: string): Promise<void> {
    await this.ensureConnected();
    await this.client.del(this.challengeKey(challengeId));
  }

  async incrementRequestCount(
    phoneLookupHash: string,
    windowSeconds: number,
  ): Promise<number> {
    await this.ensureConnected();
    const key = `auth:otp:rate:${phoneLookupHash}`;
    const count = await this.client.incr(key);
    if (count === 1) await this.client.expire(key, windowSeconds);
    return count;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) await this.client.quit();
  }

  private async ensureConnected(): Promise<void> {
    if (this.client.isOpen) return;
    this.connecting ??= this.client.connect().then(() => undefined);
    try {
      await this.connecting;
    } finally {
      this.connecting = null;
    }
  }

  private challengeKey(challengeId: string): string {
    return `auth:otp:challenge:${challengeId}`;
  }
}
