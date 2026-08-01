import type { GeoPoint, NormalisedMode, Quote } from '@ridemitra/contracts';

export type RootStackParamList = {
  Login: undefined;
  VerifyOtp: {
    phoneNumber: string;
    challengeId: string;
    developmentCode?: string;
  };
  Consent: undefined;
  LocationPermission: undefined;
  Home: { pickup?: GeoPoint } | undefined;
  PlaceSearch: {
    kind: 'pickup' | 'destination';
    pickup?: GeoPoint;
    mode: NormalisedMode;
  };
  Compare: {
    pickup: GeoPoint;
    destination: GeoPoint;
    mode: NormalisedMode;
  };
  QuoteDetails: { quote: Quote };
  Bookings: undefined;
  ActiveRides: undefined;
  RideDetails: { rideId: string };
  Notifications: undefined;
};
