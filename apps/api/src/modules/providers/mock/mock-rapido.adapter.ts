import { Injectable } from '@nestjs/common';

import { MockProviderAdapter } from './mock-provider.adapter';

@Injectable()
export class MockRapidoAdapter extends MockProviderAdapter {
  readonly providerId = 'mock-rapido';
  readonly providerName = 'Rapido Sandbox';
  protected readonly products = [
    {
      id: 'sandbox-rapido-bike',
      name: 'Bike',
      mode: 'BIKE' as const,
      baseFare: 22,
      perKm: 7,
      bookingMethod: 'API' as const,
    },
    {
      id: 'sandbox-rapido-auto',
      name: 'Auto',
      mode: 'AUTO_TAXI' as const,
      baseFare: 30,
      perKm: 12,
      bookingMethod: 'API' as const,
    },
    {
      id: 'sandbox-rapido-cab',
      name: 'Cab',
      mode: 'CAR' as const,
      baseFare: 48,
      perKm: 16.5,
      bookingMethod: 'API' as const,
    },
  ];
}
