import type { PlaceSuggestion } from '@ridemitra/contracts';

export interface PlaceAutocompleteInput {
  query: string;
  sessionToken: string;
  latitude?: number;
  longitude?: number;
}

export abstract class PlacesProvider {
  abstract readonly providerId: string;
  abstract readonly attribution: string;
  abstract autocomplete(
    input: PlaceAutocompleteInput,
  ): Promise<PlaceSuggestion[]>;
}

