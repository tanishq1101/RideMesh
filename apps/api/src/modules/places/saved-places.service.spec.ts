import { BadRequestException, NotFoundException } from '@nestjs/common';
import type {
  SavedPlaceView,
  SavePlaceRequest,
} from '@ridemitra/contracts';
import type { ConsentService } from '../consents/consent.service';

import { SavedPlaceRepository } from './saved-place.repository';
import { SavedPlacesService } from './saved-places.service';

class FakeSavedPlaceRepository extends SavedPlaceRepository {
  places: SavedPlaceView[] = [];

  list(): Promise<SavedPlaceView[]> {
    return Promise.resolve(this.places);
  }

  save(
    _userId: string,
    input: SavePlaceRequest,
  ): Promise<SavedPlaceView> {
    const saved: SavedPlaceView = {
      id: 'saved-id',
      label: input.label,
      ...input.place,
      createdAt: new Date().toISOString(),
    };
    this.places.push(saved);
    return Promise.resolve(saved);
  }

  remove(_userId: string, savedPlaceId: string): Promise<boolean> {
    const index = this.places.findIndex((place) => place.id === savedPlaceId);
    if (index < 0) return Promise.resolve(false);
    this.places.splice(index, 1);
    return Promise.resolve(true);
  }
}

describe('SavedPlacesService', () => {
  it('requires foreground-location consent before saving', async () => {
    const service = new SavedPlacesService(
      new FakeSavedPlaceRepository(),
      {
        hasActiveScope: jest.fn().mockResolvedValue(false),
      } as unknown as ConsentService,
    );

    await expect(
      service.save('user-id', {
        label: 'Home',
        place: {
          placeId: 'place',
          displayAddress: 'Address',
          latitude: 19,
          longitude: 72,
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('saves and removes only through the user-owned repository boundary', async () => {
    const repository = new FakeSavedPlaceRepository();
    const service = new SavedPlacesService(repository, {
      hasActiveScope: jest.fn().mockResolvedValue(true),
    } as unknown as ConsentService);
    const saved = await service.save('user-id', {
      label: 'Home',
      place: {
        placeId: 'place',
        displayAddress: 'Address',
        latitude: 19,
        longitude: 72,
      },
    });

    await expect(service.list('user-id')).resolves.toHaveLength(1);
    await expect(service.remove('user-id', saved.id)).resolves.toBeUndefined();
    await expect(
      service.remove('user-id', saved.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

