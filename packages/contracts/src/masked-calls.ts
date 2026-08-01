export interface MaskedCallSessionView {
  sessionId: string;
  rideId: string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'FAILED';
  displayLabel: string;
  dialUri: string | null;
  expiresAt: string;
  recordingEnabled: false;
  sandbox: true;
}
