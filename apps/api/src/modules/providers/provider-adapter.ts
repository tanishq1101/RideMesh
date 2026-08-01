import type {
  BookingMethod,
  GeoPoint,
  NormalisedMode,
  ProviderOperation,
  ProviderResult,
} from '@ridemitra/contracts';

export interface ProviderConnectionContext {
  userId: string;
  redirectUri?: string;
  authorizationCode?: string;
}

export interface ProviderConnectionCredentials {
  externalAccountId: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  grantedScopes?: string[];
}

export interface ProviderProduct {
  providerProductId: string;
  providerProductName: string;
  normalisedMode: NormalisedMode;
  bookingMethod: BookingMethod;
}

export interface ProviderQuoteRequest {
  pickup: GeoPoint;
  destination: GeoPoint;
  mode: NormalisedMode;
  requestedAt: Date;
}

export interface RawProviderQuote {
  externalQuoteId: string;
  providerProductId: string;
  providerProductName: string;
  normalisedMode: NormalisedMode;
  fareMinimum: number;
  fareMaximum: number;
  currency: 'INR';
  pickupEtaMinutes: number | null;
  tripDurationMinutes: number | null;
  distanceKm: number | null;
  surgeMultiplier: number | null;
  quoteExpiresAt: Date;
  driverRating: number | null;
  bookingMethod: BookingMethod;
  deepLink: string | null;
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN';
  retrievedAt: Date;
  isCached: boolean;
  isPredicted: boolean;
  sandbox: boolean;
}

export interface ValidatedProviderQuote {
  quote: RawProviderQuote;
  priceChanged: boolean;
}

export interface ProviderBookingRequest {
  quote: RawProviderQuote;
  idempotencyKey: string;
  userConfirmedAt: Date;
}

export interface ProviderBooking {
  externalBookingReference: string;
  status: 'REQUESTED' | 'CONFIRMED' | 'DRIVER_ASSIGNED' | 'FAILED';
  sandbox: boolean;
}

export interface ProviderBookingStatus {
  externalBookingReference: string;
  status: string;
  occurredAt: Date;
  sandbox: boolean;
}

export interface ProviderWebhook {
  eventId: string;
  eventType: string;
  occurredAt: Date;
}

export interface TransportProviderAdapter {
  readonly providerId: string;
  readonly providerName: string;
  readonly environment: 'SANDBOX' | 'PRODUCTION';

  connectAccount(
    context: ProviderConnectionContext,
  ): Promise<ProviderResult<ProviderConnectionCredentials>>;
  refreshConnection(
    context: ProviderConnectionContext,
  ): Promise<ProviderResult<{ expiresAt: Date }>>;
  disconnectAccount(
    context: ProviderConnectionContext,
  ): Promise<ProviderResult<void>>;
  getAvailableProducts(
    request: ProviderQuoteRequest,
  ): Promise<ProviderResult<ProviderProduct[]>>;
  getQuotes(
    request: ProviderQuoteRequest,
  ): Promise<ProviderResult<RawProviderQuote[]>>;
  validateQuote(
    quote: RawProviderQuote,
  ): Promise<ProviderResult<ValidatedProviderQuote>>;
  createBooking(
    request: ProviderBookingRequest,
  ): Promise<ProviderResult<ProviderBooking>>;
  generateBookingDeepLink(
    quote: RawProviderQuote,
  ): Promise<ProviderResult<{ deepLink: string }>>;
  getBookingStatus(
    externalBookingReference: string,
  ): Promise<ProviderResult<ProviderBookingStatus>>;
  cancelBooking(
    externalBookingReference: string,
  ): Promise<ProviderResult<ProviderBookingStatus>>;
  handleWebhook(
    payload: unknown,
    headers: Readonly<Record<string, string>>,
  ): Promise<ProviderResult<ProviderWebhook>>;
}

export function notSupported(
  providerId: string,
  operation: ProviderOperation,
): ProviderResult<never> {
  return {
    ok: false,
    code: 'NOT_SUPPORTED',
    providerId,
    operation,
    message: `${operation} is not supported by ${providerId}`,
  };
}
