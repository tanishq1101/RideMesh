import { Injectable } from '@nestjs/common';

import { MockProviderAdapter } from './mock-provider.adapter';

@Injectable()
export class MockOlaAdapter extends MockProviderAdapter {
  readonly providerId = 'mock-ola';
  readonly providerName = 'Ola Sandbox';
  protected readonly products = [
    {
      id: 'sandbox-ola-bike',
      name: 'Bike',
      mode: 'BIKE' as const,
      baseFare: 25,
      perKm: 7.5,
      bookingMethod: 'API' as const,
    },
    {
      id: 'sandbox-ola-auto',
      name: 'Auto',
      mode: 'AUTO_TAXI' as const,
      baseFare: 32,
      perKm: 12.5,
      bookingMethod: 'API' as const,
    },
    {
      id: 'sandbox-ola-mini',
      name: 'Mini',
      mode: 'CAR' as const,
      baseFare: 50,
      perKm: 17,
      bookingMethod: 'API' as const,
    },
  ];
}
