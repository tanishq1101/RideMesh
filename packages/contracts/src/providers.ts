export const NORMALISED_MODES = ['BIKE', 'AUTO_TAXI', 'CAR'] as const;
export type NormalisedMode = (typeof NORMALISED_MODES)[number];

export const BOOKING_METHODS = ['API', 'DEEP_LINK'] as const;
export type BookingMethod = (typeof BOOKING_METHODS)[number];

export const AVAILABILITY_STATES = [
  'AVAILABLE',
  'UNAVAILABLE',
  'UNKNOWN',
] as const;
export type Availability = (typeof AVAILABILITY_STATES)[number];

export type DataProvenance = 'LIVE' | 'CACHED' | 'PREDICTED' | 'SANDBOX';

export interface ProviderSummary {
  id: string;
  code: string;
  name: string;
  environment: 'SANDBOX' | 'PRODUCTION';
  status: 'ENABLED' | 'DISABLED' | 'BLOCKED_BY_PROVIDER_APPROVAL';
  requiresAccountConnection: boolean;
}

export interface ProviderConnectionView {
  id: string;
  providerId: string;
  providerName: string;
  environment: 'SANDBOX' | 'PRODUCTION';
  status: 'CONNECTED' | 'EXPIRED' | 'REVOKED' | 'ERROR';
  grantedScopes: string[];
  connectedAt: string;
  revokedAt: string | null;
}

export interface ConnectProviderRequest {
  scopes: string[];
  authorizationCode?: string;
  redirectUri?: string;
}

export interface GeoPoint {
  placeId: string;
  latitude: number;
  longitude: number;
  displayAddress: string;
}

export interface RouteRequest {
  pickup: GeoPoint;
  destination: GeoPoint;
}

export type ProviderOperation =
  | 'CONNECT_ACCOUNT'
  | 'REFRESH_CONNECTION'
  | 'DISCONNECT_ACCOUNT'
  | 'GET_AVAILABLE_PRODUCTS'
  | 'GET_QUOTES'
  | 'VALIDATE_QUOTE'
  | 'CREATE_BOOKING'
  | 'GENERATE_BOOKING_DEEP_LINK'
  | 'GET_BOOKING_STATUS'
  | 'CANCEL_BOOKING'
  | 'HANDLE_WEBHOOK';

export interface NotSupportedResult {
  ok: false;
  code: 'NOT_SUPPORTED';
  operation: ProviderOperation;
  providerId: string;
  message: string;
}

export interface ProviderFailureResult {
  ok: false;
  code:
    | 'PROVIDER_TIMEOUT'
    | 'PROVIDER_UNAVAILABLE'
    | 'ACCOUNT_CONNECTION_REQUIRED'
    | 'QUOTE_EXPIRED'
    | 'QUOTE_CHANGED'
    | 'INVALID_PROVIDER_RESPONSE';
  providerId: string;
  retryable: boolean;
  message: string;
}

export interface ProviderSuccessResult<T> {
  ok: true;
  value: T;
}

export type ProviderResult<T> =
  | ProviderSuccessResult<T>
  | ProviderFailureResult
  | NotSupportedResult;
