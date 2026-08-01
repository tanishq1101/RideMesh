import { BadRequestException } from '@nestjs/common';
import type { ConsentService } from '../consents/consent.service';

import { MockPlacesProvider } from './mock-places.provider';
import { PlacesService } from './places.service';

describe('PlacesService', () => {
  it('returns only clearly labelled matching sandbox locations', async () => {
    const consents = {
      hasActiveScope: jest.fn().mockResolvedValue(true),
    } as unknown as ConsentService;
    const service = new PlacesService(new MockPlacesProvider(), consents);

    const result = await service.autocomplete('user-id', {
      query: 'Bandra',
      sessionToken: 'a2af3461-842a-4ef5-ad4f-36154c5d3655',
      latitude: 19.076,
      longitude: 72.8777,
    });

    expect(result.sandbox).toBe(true);
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]).toMatchObject({
      placeId: 'sandbox-bandra',
      provenance: 'SANDBOX',
    });
    expect(consents.hasActiveScope).toHaveBeenCalledWith(
      'user-id',
      'PRECISE_LOCATION',
      'places:search',
    );
  });

  it('rejects autocomplete without the exact location scope', async () => {
    const consents = {
      hasActiveScope: jest.fn().mockResolvedValue(false),
    } as unknown as ConsentService;
    const service = new PlacesService(new MockPlacesProvider(), consents);

    await expect(
      service.autocomplete('user-id', {
        query: 'Mumbai',
        sessionToken: 'a2af3461-842a-4ef5-ad4f-36154c5d3655',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

