import type { BookingStatus, BookingView } from '@ridemitra/contracts';

export interface BeginBookingInput {
  userId: string;
  quoteId: string;
  idempotencyKey: string;
  fareMinimum: number;
  fareMaximum: number;
  confirmedAt: Date;
}

export interface BeginBookingResult {
  created: boolean;
  booking: BookingView;
}

export interface StoredBooking {
  view: BookingView;
  externalReference: string | null;
}

export abstract class BookingRepository {
  abstract findByIdempotency(
    userId: string,
    idempotencyKey: string,
  ): Promise<BookingView | null>;
  abstract begin(input: BeginBookingInput): Promise<BeginBookingResult>;
  abstract completeApi(
    bookingId: string,
    externalReference: string,
    status: Extract<BookingStatus, 'REQUESTED' | 'CONFIRMED'>,
  ): Promise<BookingView>;
  abstract completeHandoff(
    bookingId: string,
    deepLink: string,
  ): Promise<BookingView>;
  abstract fail(bookingId: string, code: string): Promise<BookingView>;
  abstract list(userId: string): Promise<BookingView[]>;
  abstract findOwned(
    userId: string,
    bookingId: string,
  ): Promise<StoredBooking | null>;
  abstract cancel(bookingId: string): Promise<BookingView>;
}
