import type {
  DataProvenance,
  NormalisedMode,
  RouteRequest,
} from './providers';

export interface PreviewRouteRequest extends RouteRequest {
  mode: NormalisedMode;
}

export interface RoutePreview {
  routeSnapshotId: string;
  searchRequestId: string;
  distanceKm: number;
  durationMinutes: number;
  trafficDurationMinutes: number | null;
  retrievedAt: string;
  expiresAt: string | null;
  provenance: DataProvenance;
  attribution: string;
}

