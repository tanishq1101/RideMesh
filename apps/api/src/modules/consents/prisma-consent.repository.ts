import { Injectable } from '@nestjs/common';
import type {
  ConsentPurpose,
  ConsentRecordView,
  GrantConsentRequest,
} from '@ridemitra/contracts';
import type { ConsentRecord } from '@prisma/client';

import { PrismaService } from '../../common/database/prisma.service';
import { ConsentRepository } from './consent.repository';

@Injectable()
export class PrismaConsentRepository extends ConsentRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listForUser(userId: string): Promise<ConsentRecordView[]> {
    const records = await this.prisma.consentRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((record) => this.toView(record));
  }

  grant(
    userId: string,
    input: GrantConsentRequest,
  ): Promise<ConsentRecordView> {
    return this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      await transaction.consentRecord.updateMany({
        where: {
          userId,
          purpose: input.purpose,
          status: 'GRANTED',
        },
        data: { status: 'WITHDRAWN', withdrawnAt: now },
      });
      const record = await transaction.consentRecord.create({
        data: {
          userId,
          purpose: input.purpose,
          noticeVersion: input.noticeVersion,
          status: 'GRANTED',
          scopes: input.scopes,
          grantedAt: now,
          evidence: { source: 'AUTHENTICATED_API' },
        },
      });
      await transaction.auditEvent.create({
        data: {
          userId,
          actorType: 'USER',
          actorId: userId,
          action: 'CONSENT_GRANTED',
          entityType: 'ConsentRecord',
          entityId: record.id,
          outcome: 'SUCCESS',
          metadata: {
            purpose: input.purpose,
            noticeVersion: input.noticeVersion,
            scopes: input.scopes,
          },
        },
      });
      return this.toView(record);
    });
  }

  withdraw(
    userId: string,
    consentId: string,
  ): Promise<ConsentRecordView | null> {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.consentRecord.findFirst({
        where: { id: consentId, userId },
      });
      if (existing === null) return null;
      const record =
        existing.status === 'WITHDRAWN'
          ? existing
          : await transaction.consentRecord.update({
              where: { id: existing.id },
              data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
            });
      let revokedProviderConnections = 0;
      if (record.purpose === 'PROVIDER_CONNECTION') {
        const revoked = await transaction.providerAccount.updateMany({
          where: { userId, status: 'CONNECTED', deletedAt: null },
          data: {
            status: 'REVOKED',
            revokedAt: new Date(),
            accessTokenCiphertext: null,
            refreshTokenCiphertext: null,
            tokenExpiresAt: null,
          },
        });
        revokedProviderConnections = revoked.count;
      }
      await transaction.auditEvent.create({
        data: {
          userId,
          actorType: 'USER',
          actorId: userId,
          action: 'CONSENT_WITHDRAWN',
          entityType: 'ConsentRecord',
          entityId: record.id,
          outcome: 'SUCCESS',
          metadata: {
            purpose: record.purpose,
            revokedProviderConnections,
          },
        },
      });
      return this.toView(record);
    });
  }

  async hasActivePurpose(
    userId: string,
    purpose: ConsentPurpose,
  ): Promise<boolean> {
    const record = await this.prisma.consentRecord.findFirst({
      where: { userId, purpose, status: 'GRANTED' },
      select: { id: true },
    });
    return record !== null;
  }

  async hasActiveScope(
    userId: string,
    purpose: ConsentPurpose,
    scope: string,
  ): Promise<boolean> {
    const record = await this.prisma.consentRecord.findFirst({
      where: {
        userId,
        purpose,
        status: 'GRANTED',
        scopes: { has: scope },
      },
      select: { id: true },
    });
    return record !== null;
  }

  private toView(record: ConsentRecord): ConsentRecordView {
    return {
      id: record.id,
      purpose: record.purpose as ConsentPurpose,
      noticeVersion: record.noticeVersion,
      status: record.status,
      scopes: record.scopes,
      grantedAt: record.grantedAt?.toISOString() ?? null,
      withdrawnAt: record.withdrawnAt?.toISOString() ?? null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
