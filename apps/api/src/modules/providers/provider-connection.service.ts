import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  ConnectProviderRequest,
  ProviderConnectionView,
} from '@ridemitra/contracts';

import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { ConsentService } from '../consents/consent.service';
import { ProviderConnectionRepository } from './provider-connection.repository';
import { ProviderRegistry } from './provider-registry.service';

const SANDBOX_PROVIDER_SCOPES = new Set([
  'provider:quotes',
  'provider:booking',
  'provider:ride-status',
]);

@Injectable()
export class ProviderConnectionService {
  constructor(
    private readonly registry: ProviderRegistry,
    private readonly repository: ProviderConnectionRepository,
    private readonly consents: ConsentService,
    private readonly sensitiveData: SensitiveDataService,
  ) {}

  list(userId: string): Promise<ProviderConnectionView[]> {
    return this.repository.listForUser(userId);
  }

  async connect(
    userId: string,
    providerId: string,
    input: ConnectProviderRequest,
  ): Promise<ProviderConnectionView> {
    const summary = this.registry
      .listProviders()
      .find((provider) => provider.id === providerId);
    if (summary === undefined) throw new NotFoundException('Provider not found');
    if (summary.status === 'BLOCKED_BY_PROVIDER_APPROVAL') {
      throw new ServiceUnavailableException({
        code: 'BLOCKED_BY_PROVIDER_APPROVAL',
        message: `${summary.name} production connection is not yet approved`,
      });
    }
    if (
      input.scopes.length === 0 ||
      input.scopes.some((scope) => !SANDBOX_PROVIDER_SCOPES.has(scope))
    ) {
      throw new BadRequestException('Invalid provider scopes');
    }
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'PROVIDER_CONNECTION',
      'provider:connect',
    );
    if (!hasConsent) {
      throw new BadRequestException(
        'Active PROVIDER_CONNECTION consent is required',
      );
    }
    const adapter = this.registry.getAdapter(providerId);
    if (adapter === undefined) {
      throw new ServiceUnavailableException('Provider adapter is unavailable');
    }
    const result = await adapter.connectAccount({
      userId,
      authorizationCode: input.authorizationCode,
      redirectUri: input.redirectUri,
    });
    if (!result.ok) {
      throw new ServiceUnavailableException({
        code: result.code,
        message: result.message,
      });
    }
    const grantedScopes =
      result.value.grantedScopes === undefined
        ? [...input.scopes].sort()
        : result.value.grantedScopes;
    return this.repository.saveConnected({
      userId,
      providerCode: providerId,
      externalAccountHash: this.sensitiveData.lookupHash(
        result.value.externalAccountId,
      ),
      accessTokenCiphertext:
        result.value.accessToken === undefined
          ? undefined
          : this.sensitiveData.encrypt(result.value.accessToken),
      refreshTokenCiphertext:
        result.value.refreshToken === undefined
          ? undefined
          : this.sensitiveData.encrypt(result.value.refreshToken),
      grantedScopes,
      tokenExpiresAt: result.value.expiresAt,
    });
  }

  async disconnect(
    userId: string,
    providerId: string,
  ): Promise<ProviderConnectionView> {
    const adapter = this.registry.getAdapter(providerId);
    if (adapter !== undefined) {
      await adapter.disconnectAccount({ userId });
    }
    const account = await this.repository.revoke(userId, providerId);
    if (account === null) {
      throw new NotFoundException('Provider connection not found');
    }
    return account;
  }
}
