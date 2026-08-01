import type { ProviderConnectionView } from '@ridemitra/contracts';

export interface SaveProviderConnectionInput {
  userId: string;
  providerCode: string;
  externalAccountHash: string;
  accessTokenCiphertext?: string;
  refreshTokenCiphertext?: string;
  grantedScopes: string[];
  tokenExpiresAt?: Date;
}

export abstract class ProviderConnectionRepository {
  abstract listForUser(userId: string): Promise<ProviderConnectionView[]>;
  abstract saveConnected(
    input: SaveProviderConnectionInput,
  ): Promise<ProviderConnectionView>;
  abstract revoke(
    userId: string,
    providerCode: string,
  ): Promise<ProviderConnectionView | null>;
}

