import { randomBytes } from 'node:crypto';

import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  ConsentPurpose,
  ConsentRecordView,
  GrantConsentRequest,
  ProviderConnectionView,
} from '@ridemitra/contracts';

import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { ConsentRepository } from '../consents/consent.repository';
import { ConsentService } from '../consents/consent.service';
import { MockOlaAdapter } from './mock/mock-ola.adapter';
import { MockRapidoAdapter } from './mock/mock-rapido.adapter';
import { MockUberAdapter } from './mock/mock-uber.adapter';
import {
  ProviderConnectionRepository,
  type SaveProviderConnectionInput,
} from './provider-connection.repository';
import { ProviderConnectionService } from './provider-connection.service';
import { ProviderRegistry } from './provider-registry.service';

class FakeConsentRepository extends ConsentRepository {
  granted = false;
  listForUser(): Promise<ConsentRecordView[]> {
    return Promise.resolve([]);
  }
  grant(
    _userId: string,
    _input: GrantConsentRequest,
  ): Promise<ConsentRecordView> {
    throw new Error('not used');
  }
  withdraw(): Promise<ConsentRecordView | null> {
    return Promise.resolve(null);
  }
  hasActivePurpose(
    _userId: string,
    _purpose: ConsentPurpose,
  ): Promise<boolean> {
    return Promise.resolve(this.granted);
  }
  hasActiveScope(
    _userId: string,
    _purpose: ConsentPurpose,
    scope: string,
  ): Promise<boolean> {
    return Promise.resolve(this.granted && scope === 'provider:connect');
  }
}

class FakeConnectionRepository extends ProviderConnectionRepository {
  saved: SaveProviderConnectionInput | null = null;
  view: ProviderConnectionView | null = null;

  listForUser(): Promise<ProviderConnectionView[]> {
    return Promise.resolve(this.view === null ? [] : [this.view]);
  }

  saveConnected(
    input: SaveProviderConnectionInput,
  ): Promise<ProviderConnectionView> {
    this.saved = input;
    this.view = {
      id: 'connection-id',
      providerId: input.providerCode,
      providerName: 'Sandbox Provider',
      environment: 'SANDBOX',
      status: 'CONNECTED',
      grantedScopes: input.grantedScopes,
      connectedAt: new Date().toISOString(),
      revokedAt: null,
    };
    return Promise.resolve(this.view);
  }

  revoke(): Promise<ProviderConnectionView | null> {
    if (this.view === null) return Promise.resolve(null);
    this.view.status = 'REVOKED';
    this.view.revokedAt = new Date().toISOString();
    return Promise.resolve(this.view);
  }
}

describe('ProviderConnectionService', () => {
  let consentRepository: FakeConsentRepository;
  let connectionRepository: FakeConnectionRepository;
  let service: ProviderConnectionService;

  beforeEach(() => {
    consentRepository = new FakeConsentRepository();
    connectionRepository = new FakeConnectionRepository();
    service = new ProviderConnectionService(
      new ProviderRegistry(
        new MockUberAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
        new MockOlaAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
        new MockRapidoAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
      ),
      connectionRepository,
      new ConsentService(consentRepository),
      new SensitiveDataService(
        randomBytes(32).toString('base64'),
        'lookup-secret-with-at-least-32-characters',
      ),
    );
  });

  it('requires provider-connection consent', async () => {
    await expect(
      service.connect('user-id', 'mock-ola', {
        scopes: ['provider:quotes'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('connects sandbox providers independently with hashed account IDs', async () => {
    consentRepository.granted = true;
    const connection = await service.connect('user-id', 'mock-ola', {
      scopes: ['provider:quotes', 'provider:booking'],
    });

    expect(connection.status).toBe('CONNECTED');
    expect(connectionRepository.saved?.externalAccountHash).not.toContain(
      'user-id',
    );
    expect(connection.grantedScopes).toEqual([
      'provider:booking',
      'provider:quotes',
    ]);
  });

  it('blocks production providers before adapter access', async () => {
    consentRepository.granted = true;
    await expect(
      service.connect('user-id', 'ola', {
        scopes: ['provider:quotes'],
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
