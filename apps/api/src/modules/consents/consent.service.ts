import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ConsentPurpose,
  ConsentRecordView,
  GrantConsentRequest,
} from '@ridemitra/contracts';

import { ConsentRepository } from './consent.repository';

const NOTICE_VERSIONS: Record<ConsentPurpose, string> = {
  CORE_SERVICE: '2026-07-01',
  PRECISE_LOCATION: '2026-07-01',
  PROVIDER_CONNECTION: '2026-07-01',
  NOTIFICATIONS: '2026-07-01',
  ANALYTICS: '2026-07-01',
};

const ALLOWED_SCOPES: Record<ConsentPurpose, ReadonlySet<string>> = {
  CORE_SERVICE: new Set([
    'quotes:compare',
    'bookings:manage',
    'rides:view',
    'masked-calls:create',
  ]),
  PRECISE_LOCATION: new Set([
    'location:foreground',
    'places:search',
    'routes:preview',
  ]),
  PROVIDER_CONNECTION: new Set([
    'provider:connect',
    'provider:quotes',
    'provider:booking',
    'provider:ride-status',
  ]),
  NOTIFICATIONS: new Set(['notifications:push', 'notifications:sms']),
  ANALYTICS: new Set(['analytics:product', 'analytics:performance']),
};

@Injectable()
export class ConsentService {
  constructor(private readonly repository: ConsentRepository) {}

  list(userId: string): Promise<ConsentRecordView[]> {
    return this.repository.listForUser(userId);
  }

  grant(
    userId: string,
    input: GrantConsentRequest,
  ): Promise<ConsentRecordView> {
    if (input.noticeVersion !== NOTICE_VERSIONS[input.purpose]) {
      throw new BadRequestException(
        `Unsupported notice version for ${input.purpose}`,
      );
    }
    const allowed = ALLOWED_SCOPES[input.purpose];
    if (
      input.scopes.length === 0 ||
      input.scopes.some((scope) => !allowed.has(scope))
    ) {
      throw new BadRequestException(
        `One or more scopes are invalid for ${input.purpose}`,
      );
    }
    return this.repository.grant(userId, {
      ...input,
      scopes: [...input.scopes].sort(),
    });
  }

  async withdraw(
    userId: string,
    consentId: string,
  ): Promise<ConsentRecordView> {
    const record = await this.repository.withdraw(userId, consentId);
    if (record === null) throw new NotFoundException('Consent record not found');
    return record;
  }

  hasActivePurpose(
    userId: string,
    purpose: ConsentPurpose,
  ): Promise<boolean> {
    return this.repository.hasActivePurpose(userId, purpose);
  }

  hasActiveScope(
    userId: string,
    purpose: ConsentPurpose,
    scope: string,
  ): Promise<boolean> {
    return this.repository.hasActiveScope(userId, purpose, scope);
  }
}
