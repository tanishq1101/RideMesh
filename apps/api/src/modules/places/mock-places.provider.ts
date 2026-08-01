import { Injectable } from '@nestjs/common';
import type { PlaceSuggestion } from '@ridemitra/contracts';

import {
  PlacesProvider,
  type PlaceAutocompleteInput,
} from './places-provider';

const SANDBOX_PLACES: PlaceSuggestion[] = [
  {
    placeId: 'sandbox-mumbai-cst',
    primaryText: 'Chhatrapati Shivaji Maharaj Terminus',
    secondaryText: 'Fort, Mumbai, Maharashtra',
    displayAddress: 'CSMT, Fort, Mumbai, Maharashtra (Sandbox)',
    location: { latitude: 18.9398, longitude: 72.8355 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-bandra',
    primaryText: 'Bandra West',
    secondaryText: 'Mumbai, Maharashtra',
    displayAddress: 'Bandra West, Mumbai, Maharashtra (Sandbox)',
    location: { latitude: 19.0596, longitude: 72.8295 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-mumbai-airport',
    primaryText: 'Mumbai Airport Terminal 2',
    secondaryText: 'Sahar, Mumbai, Maharashtra',
    displayAddress: 'Terminal 2, Mumbai Airport, Maharashtra (Sandbox)',
    location: { latitude: 19.099, longitude: 72.874 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-delhi-cp',
    primaryText: 'Connaught Place',
    secondaryText: 'New Delhi, Delhi',
    displayAddress: 'Connaught Place, New Delhi, Delhi (Sandbox)',
    location: { latitude: 28.6315, longitude: 77.2167 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-bengaluru-majestic',
    primaryText: 'Majestic',
    secondaryText: 'Bengaluru, Karnataka',
    displayAddress: 'Majestic, Bengaluru, Karnataka (Sandbox)',
    location: { latitude: 12.9767, longitude: 77.5713 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-hyderabad-hitech',
    primaryText: 'HITEC City',
    secondaryText: 'Hyderabad, Telangana',
    displayAddress: 'HITEC City, Hyderabad, Telangana (Sandbox)',
    location: { latitude: 17.4435, longitude: 78.3772 },
    provenance: 'SANDBOX',
  },
  {
    placeId: 'sandbox-pune-station',
    primaryText: 'Pune Railway Station',
    secondaryText: 'Pune, Maharashtra',
    displayAddress: 'Pune Railway Station, Maharashtra (Sandbox)',
    location: { latitude: 18.5289, longitude: 73.8744 },
    provenance: 'SANDBOX',
  },
];

@Injectable()
export class MockPlacesProvider extends PlacesProvider {
  readonly providerId = 'mock-places';
  readonly attribution = 'RideMitra sandbox location dataset';

  autocomplete(input: PlaceAutocompleteInput): Promise<PlaceSuggestion[]> {
    const terms = input.query
      .trim()
      .toLocaleLowerCase('en-IN')
      .split(/\s+/)
      .filter(Boolean);
    const matches = SANDBOX_PLACES.filter((place) => {
      const searchable =
        `${place.primaryText} ${place.secondaryText}`.toLocaleLowerCase('en-IN');
      return terms.every((term) => searchable.includes(term));
    });
    const sorted =
      input.latitude === undefined || input.longitude === undefined
        ? matches
        : [...matches].sort(
            (left, right) =>
              this.squaredDistance(
                left.location.latitude,
                left.location.longitude,
                input.latitude!,
                input.longitude!,
              ) -
              this.squaredDistance(
                right.location.latitude,
                right.location.longitude,
                input.latitude!,
                input.longitude!,
              ),
          );
    return Promise.resolve(sorted.slice(0, 5));
  }

  private squaredDistance(
    latitude: number,
    longitude: number,
    originLatitude: number,
    originLongitude: number,
  ): number {
    return (
      (latitude - originLatitude) ** 2 + (longitude - originLongitude) ** 2
    );
  }
}

