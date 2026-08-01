export const CONSENT_PURPOSES = [
  'CORE_SERVICE',
  'PRECISE_LOCATION',
  'PROVIDER_CONNECTION',
  'NOTIFICATIONS',
  'ANALYTICS',
] as const;

export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

export interface ConsentRecordView {
  id: string;
  purpose: ConsentPurpose;
  noticeVersion: string;
  status: 'GRANTED' | 'WITHDRAWN';
  scopes: string[];
  grantedAt: string | null;
  withdrawnAt: string | null;
  createdAt: string;
}

export interface GrantConsentRequest {
  purpose: ConsentPurpose;
  noticeVersion: string;
  scopes: string[];
}

