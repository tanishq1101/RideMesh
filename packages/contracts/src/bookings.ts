import type { BookingMethod } from './providers';

export type BookingStatus =
  | 'PENDING_CONFIRMATION'
  | 'SUBMITTING'
  | 'HANDED_OFF'
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'CANCELLED';

export interface CreateBookingRequest {
  quoteId: string;
  explicitConfirmation: true;
  confirmedFareMinimum: number;
  confirmedFareMaximum: number;
}

export interface BookingView {
  bookingId: string;
  quoteId: string;
  providerId: string;
  providerName: string;
  bookingMethod: BookingMethod;
  status: BookingStatus;
  fareMinimum: number | null;
  fareMaximum: number | null;
  currency: 'INR';
  handoffDeepLink: string | null;
  failureCode: string | null;
  createdAt: string;
  updatedAt: string;
  sandbox: boolean;
}
