import { BadRequestException } from '@nestjs/common';
import type {
  PreviewRouteRequest,
  RoutePreview,
} from '@ridemitra/contracts';
import type { ConsentService } from '../consents/consent.service';

import { MockRouteProvider } from './mock-route.provider';
import type { RouteCalculation } from './route-provider';
import { RouteRepository } from './route.repository';
import { RouteService } from './route.service';

class FakeRouteRepository extends RouteRepository {
  lastRequest: PreviewRouteRequest | null = null;

  savePreview(
    _userId: string,
    request: PreviewRouteRequest,
    calculation: RouteCalculation,
    _routeProviderId: string,
  ): Promise<RoutePreview> {
    this.lastRequest = request;
    return Promise.resolve({
      routeSnapshotId: 'route-id',
      searchRequestId: 'search-id',
      distanceKm: calculation.distanceKm,
      durationMinutes: calculation.durationMinutes,
      trafficDurationMinutes: calculation.trafficDurationMinutes,
      retrievedAt: calculation.retrievedAt.toISOString(),
      expiresAt: calculation.expiresAt?.toISOString() ?? null,
      provenance: calculation.provenance,
      attribution: calculation.attribution,
    });
  }
}

const request: PreviewRouteRequest = {
  pickup: {
    placeId: 'sandbox-mumbai-cst',
    latitude: 18.9398,
    longitude: 72.8355,
    displayAddress: 'CSMT, Mumbai (Sandbox)',
  },
  destination: {
    placeId: 'sandbox-bandra',
    latitude: 19.0596,
    longitude: 72.8295,
    displayAddress: 'Bandra, Mumbai (Sandbox)',
  },
  mode: 'CAR',
};

describe('RouteService', () => {
  it('calculates and persists a labelled sandbox route', async () => {
    const repository = new FakeRouteRepository();
    const consents = {
      hasActiveScope: jest.fn().mockResolvedValue(true),
    } as unknown as ConsentService;
    const service = new RouteService(
      new MockRouteProvider(),
      repository,
      consents,
    );

    const route = await service.preview('user-id', request);

    expect(route.provenance).toBe('SANDBOX');
    expect(route.distanceKm).toBeGreaterThan(0);
    expect(route.durationMinutes).toBeGreaterThan(0);
    expect(repository.lastRequest).toEqual(request);
  });

  it('requires route consent and different endpoints', async () => {
    const denied = new RouteService(
      new MockRouteProvider(),
      new FakeRouteRepository(),
      {
        hasActiveScope: jest.fn().mockResolvedValue(false),
      } as unknown as ConsentService,
    );
    await expect(denied.preview('user-id', request)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const allowed = new RouteService(
      new MockRouteProvider(),
      new FakeRouteRepository(),
      {
        hasActiveScope: jest.fn().mockResolvedValue(true),
      } as unknown as ConsentService,
    );
    await expect(
      allowed.preview('user-id', {
        ...request,
        destination: request.pickup,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

