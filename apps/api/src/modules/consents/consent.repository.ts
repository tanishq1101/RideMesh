import type {
  ConsentPurpose,
  ConsentRecordView,
  GrantConsentRequest,
} from '@ridemitra/contracts';

export abstract class ConsentRepository {
  abstract listForUser(userId: string): Promise<ConsentRecordView[]>;
  abstract grant(
    userId: string,
    input: GrantConsentRequest,
  ): Promise<ConsentRecordView>;
  abstract withdraw(
    userId: string,
    consentId: string,
  ): Promise<ConsentRecordView | null>;
  abstract hasActivePurpose(
    userId: string,
    purpose: ConsentPurpose,
  ): Promise<boolean>;
  abstract hasActiveScope(
    userId: string,
    purpose: ConsentPurpose,
    scope: string,
  ): Promise<boolean>;
}
