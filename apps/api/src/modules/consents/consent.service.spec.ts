import { BadRequestException, NotFoundException } from '@nestjs/common';
import type {
  ConsentPurpose,
  ConsentRecordView,
  GrantConsentRequest,
} from '@ridemitra/contracts';

import { ConsentRepository } from './consent.repository';
import { ConsentService } from './consent.service';

class FakeConsentRepository extends ConsentRepository {
  records: ConsentRecordView[] = [];

  listForUser(_userId: string): Promise<ConsentRecordView[]> {
    return Promise.resolve(this.records);
  }

  grant(
    _userId: string,
    input: GrantConsentRequest,
  ): Promise<ConsentRecordView> {
    const record: ConsentRecordView = {
      id: `consent-${this.records.length + 1}`,
      ...input,
      status: 'GRANTED',
      grantedAt: new Date().toISOString(),
      withdrawnAt: null,
      createdAt: new Date().toISOString(),
    };
    this.records.push(record);
    return Promise.resolve(record);
  }

  withdraw(
    _userId: string,
    consentId: string,
  ): Promise<ConsentRecordView | null> {
    const record = this.records.find((candidate) => candidate.id === consentId);
    if (record === undefined) return Promise.resolve(null);
    record.status = 'WITHDRAWN';
    record.withdrawnAt = new Date().toISOString();
    return Promise.resolve(record);
  }

  hasActivePurpose(
    _userId: string,
    purpose: ConsentPurpose,
  ): Promise<boolean> {
    return Promise.resolve(
      this.records.some(
        (record) => record.purpose === purpose && record.status === 'GRANTED',
      ),
    );
  }

  hasActiveScope(
    userId: string,
    purpose: ConsentPurpose,
    scope: string,
  ): Promise<boolean> {
    return Promise.resolve(
      this.records.some(
        (record) =>
          record.purpose === purpose &&
          record.status === 'GRANTED' &&
          record.scopes.includes(scope),
      ),
    );
  }
}

describe('ConsentService', () => {
  let repository: FakeConsentRepository;
  let service: ConsentService;

  beforeEach(() => {
    repository = new FakeConsentRepository();
    service = new ConsentService(repository);
  });

  it('records a supported purpose/version with deterministic scopes', async () => {
    const consent = await service.grant('user-id', {
      purpose: 'PROVIDER_CONNECTION',
      noticeVersion: '2026-07-01',
      scopes: ['provider:quotes', 'provider:connect'],
    });

    expect(consent.scopes).toEqual(['provider:connect', 'provider:quotes']);
    await expect(
      service.hasActivePurpose('user-id', 'PROVIDER_CONNECTION'),
    ).resolves.toBe(true);
    await expect(
      service.hasActiveScope(
        'user-id',
        'PROVIDER_CONNECTION',
        'provider:connect',
      ),
    ).resolves.toBe(true);
  });

  it('rejects unknown notice versions and cross-purpose scopes', async () => {
    expect(() =>
      service.grant('user-id', {
        purpose: 'PRECISE_LOCATION',
        noticeVersion: 'old-version',
        scopes: ['location:foreground'],
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      service.grant('user-id', {
        purpose: 'PRECISE_LOCATION',
        noticeVersion: '2026-07-01',
        scopes: ['provider:connect'],
      }),
    ).toThrow(BadRequestException);
  });

  it('returns not found instead of withdrawing another user record', async () => {
    await expect(
      service.withdraw('user-id', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
