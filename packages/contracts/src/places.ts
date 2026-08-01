import type { DataProvenance, GeoPoint } from './providers';

export interface PlaceSuggestion {
  placeId: string;
  primaryText: string;
  secondaryText: string;
  displayAddress: string;
  location: Pick<GeoPoint, 'latitude' | 'longitude'>;
  provenance: DataProvenance;
}

export interface PlaceAutocompleteResponse {
  query: string;
  sessionToken: string;
  suggestions: PlaceSuggestion[];
  sandbox: boolean;
  attribution: string;
}

export interface SavedPlaceView extends GeoPoint {
  id: string;
  label: string;
  createdAt: string;
}

export interface SavePlaceRequest {
  label: string;
  place: GeoPoint;
}
