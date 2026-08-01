export const RIDE_STATUSES = [
  'REQUESTED',
  'CONFIRMED',
  'DRIVER_ASSIGNED',
  'DRIVER_ARRIVING',
  'DRIVER_ARRIVED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

export interface RideStatusEventView {
  eventId: string;
  status: RideStatus;
  occurredAt: string;
  receivedAt: string;
}

export interface RideView {
  rideId: string;
  bookingId: string;
  providerId: string;
  providerName: string;
  status: RideStatus;
  version: number;
  pickupAddress: string;
  destinationAddress: string;
  driverName: string | null;
  driverRating: number | null;
  vehicleModel: string | null;
  vehicleColour: string | null;
  registration: string | null;
  pickupEtaMinutes: number | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  sandbox: boolean;
  events: RideStatusEventView[];
}

export interface RideConcurrencyWarning {
  activeRideCount: number;
  providerIds: string[];
  message: string;
}

export interface ActiveRidesResponse {
  rides: RideView[];
  concurrencyWarning: RideConcurrencyWarning | null;
}
