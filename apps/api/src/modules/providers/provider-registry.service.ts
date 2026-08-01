import { Injectable } from '@nestjs/common';
import type { ProviderSummary } from '@ridemitra/contracts';

import type { TransportProviderAdapter } from './provider-adapter';
import { MockOlaAdapter } from './mock/mock-ola.adapter';
import { MockRapidoAdapter } from './mock/mock-rapido.adapter';
import { MockUberAdapter } from './mock/mock-uber.adapter';

@Injectable()
export class ProviderRegistry {
  private readonly adapters: ReadonlyMap<string, TransportProviderAdapter>;

  constructor(
    mockUber: MockUberAdapter,
    mockOla: MockOlaAdapter,
    mockRapido: MockRapidoAdapter,
  ) {
    const adapters = [mockUber, mockOla, mockRapido];
    this.adapters = new Map(adapters.map((adapter) => [adapter.providerId, adapter]));
  }

  getEnabledAdapters(): TransportProviderAdapter[] {
    return [...this.adapters.values()];
  }

  getAdapter(providerId: string): TransportProviderAdapter | undefined {
    return this.adapters.get(providerId);
  }

  listProviders(): ProviderSummary[] {
    const sandboxProviders = this.getEnabledAdapters().map((adapter) => ({
      id: adapter.providerId,
      code: adapter.providerId,
      name: adapter.providerName,
      environment: adapter.environment,
      status: 'ENABLED' as const,
      requiresAccountConnection: false,
    }));
    const blockedProductionProviders: ProviderSummary[] = [
      {
        id: 'uber',
        code: 'uber',
        name: 'Uber',
        environment: 'PRODUCTION',
        status: 'BLOCKED_BY_PROVIDER_APPROVAL',
        requiresAccountConnection: true,
      },
      {
        id: 'ola',
        code: 'ola',
        name: 'Ola',
        environment: 'PRODUCTION',
        status: 'BLOCKED_BY_PROVIDER_APPROVAL',
        requiresAccountConnection: true,
      },
      {
        id: 'rapido',
        code: 'rapido',
        name: 'Rapido',
        environment: 'PRODUCTION',
        status: 'BLOCKED_BY_PROVIDER_APPROVAL',
        requiresAccountConnection: true,
      },
    ];
    return [...sandboxProviders, ...blockedProductionProviders];
  }
}

