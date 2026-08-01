import { Injectable } from '@nestjs/common';

import { MockProviderAdapter } from './mock-provider.adapter';

@Injectable()
export class MockUberAdapter extends MockProviderAdapter {
  readonly providerId = 'mock-uber';
  readonly providerName = 'Uber Sandbox';
  protected readonly products = [
    {
      id: 'sandbox-uber-moto',
      name: 'Moto',
      mode: 'BIKE' as const,
      baseFare: 28,
      perKm: 8,
      bookingMethod: 'DEEP_LINK' as const,
    },
    {
      id: 'sandbox-uber-auto',
      name: 'Auto',
      mode: 'AUTO_TAXI' as const,
      baseFare: 35,
      perKm: 13,
      bookingMethod: 'DEEP_LINK' as const,
    },
    {
      id: 'sandbox-uber-go',
      name: 'Go',
      mode: 'CAR' as const,
      baseFare: 55,
      perKm: 18,
      bookingMethod: 'DEEP_LINK' as const,
    },
  ];
}
