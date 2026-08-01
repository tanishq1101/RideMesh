import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProviderConnectionView } from '@ridemitra/contracts';
import type { Provider, ProviderAccount } from '@prisma/client';

import { PrismaService } from '../../common/database/prisma.service';
import {
  ProviderConnectionRepository,
  type SaveProviderConnectionInput,
} from './provider-connection.repository';

type AccountWithProvider = ProviderAccount & { provider: Provider };

@Injectable()
export class PrismaProviderConnectionRepository extends ProviderConnectionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listForUser(userId: string): Promise<ProviderConnectionView[]> {
    const accounts = await this.prisma.providerAccount.findMany({
      where: { userId, deletedAt: null },
      include: { provider: true },
      orderBy: { connectedAt: 'desc' },
    });
    return accounts.map((account) => this.toView(account));
  }

  saveConnected(
    input: SaveProviderConnectionInput,
  ): Promise<ProviderConnectionView> {
    return this.prisma.$transaction(async (transaction) => {
      const provider = await transaction.provider.findUnique({
        where: { code: input.providerCode },
      });
      if (provider === null) {
        throw new NotFoundException('Provider seed record is missing');
      }
      const account = await transaction.providerAccount.upsert({
        where: {
          userId_providerId: {
            userId: input.userId,
            providerId: provider.id,
          },
        },
        update: {
          externalAccountHash: input.externalAccountHash,
          accessTokenCiphertext: input.accessTokenCiphertext,
          refreshTokenCiphertext: input.refreshTokenCiphertext,
          grantedScopes: input.grantedScopes,
          tokenExpiresAt: input.tokenExpiresAt,
          status: 'CONNECTED',
          connectedAt: new Date(),
          revokedAt: null,
          deletedAt: null,
        },
        create: {
          userId: input.userId,
          providerId: provider.id,
          externalAccountHash: input.externalAccountHash,
          accessTokenCiphertext: input.accessTokenCiphertext,
          refreshTokenCiphertext: input.refreshTokenCiphertext,
          grantedScopes: input.grantedScopes,
          tokenExpiresAt: input.tokenExpiresAt,
          status: 'CONNECTED',
        },
        include: { provider: true },
      });
      await transaction.auditEvent.create({
        data: {
          userId: input.userId,
          actorType: 'USER',
          actorId: input.userId,
          action: 'PROVIDER_ACCOUNT_CONNECTED',
          entityType: 'ProviderAccount',
          entityId: account.id,
          outcome: 'SUCCESS',
          metadata: {
            providerCode: input.providerCode,
            scopes: input.grantedScopes,
          },
        },
      });
      return this.toView(account);
    });
  }

  revoke(
    userId: string,
    providerCode: string,
  ): Promise<ProviderConnectionView | null> {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.providerAccount.findFirst({
        where: { userId, provider: { code: providerCode }, deletedAt: null },
        include: { provider: true },
      });
      if (existing === null) return null;
      const account = await transaction.providerAccount.update({
        where: { id: existing.id },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          accessTokenCiphertext: null,
          refreshTokenCiphertext: null,
          tokenExpiresAt: null,
        },
        include: { provider: true },
      });
      await transaction.auditEvent.create({
        data: {
          userId,
          actorType: 'USER',
          actorId: userId,
          action: 'PROVIDER_ACCOUNT_DISCONNECTED',
          entityType: 'ProviderAccount',
          entityId: account.id,
          outcome: 'SUCCESS',
          metadata: { providerCode },
        },
      });
      return this.toView(account);
    });
  }

  private toView(account: AccountWithProvider): ProviderConnectionView {
    return {
      id: account.id,
      providerId: account.provider.code,
      providerName: account.provider.name,
      environment: account.provider.environment,
      status: account.status,
      grantedScopes: account.grantedScopes,
      connectedAt: account.connectedAt.toISOString(),
      revokedAt: account.revokedAt?.toISOString() ?? null,
    };
  }
}

