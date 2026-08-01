import type {
  DataProvenance,
  PreviewRouteRequest,
} from '@ridemitra/contracts';

export interface RouteCalculation {
  distanceKm: number;
  durationMinutes: number;
  trafficDurationMinutes: number | null;
  retrievedAt: Date;
  expiresAt: Date | null;
  provenance: DataProvenance;
  attribution: string;
}

export abstract class RouteProvider {
  abstract readonly providerId: string;
  abstract calculate(input: PreviewRouteRequest): Promise<RouteCalculation>;
}

