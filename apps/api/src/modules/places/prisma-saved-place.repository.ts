import { Injectable } from '@nestjs/common';
import type {
  SavedPlaceView,
  SavePlaceRequest,
} from '@ridemitra/contracts';
import type { SavedPlace } from '@prisma/client';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import { SavedPlaceRepository } from './saved-place.repository';

@Injectable()
export class PrismaSavedPlaceRepository extends SavedPlaceRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {
    super();
  }

  async list(userId: string): Promise<SavedPlaceView[]> {
    const places = await this.prisma.savedPlace.findMany({
      where: { userId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    });
    return places.map((place) => this.toView(place));
  }

  async save(
    userId: string,
    input: SavePlaceRequest,
  ): Promise<SavedPlaceView> {
    const place = await this.prisma.savedPlace.create({
      data: {
        userId,
        label: input.label,
        placeId: input.place.placeId,
        addressCiphertext: this.sensitiveData.encrypt(
          input.place.displayAddress,
        ),
        latitudeCiphertext: this.sensitiveData.encrypt(
          String(input.place.latitude),
        ),
        longitudeCiphertext: this.sensitiveData.encrypt(
          String(input.place.longitude),
        ),
      },
    });
    return this.toView(place);
  }

  async remove(userId: string, savedPlaceId: string): Promise<boolean> {
    const result = await this.prisma.savedPlace.updateMany({
      where: { id: savedPlaceId, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return result.count === 1;
  }

  private toView(place: SavedPlace): SavedPlaceView {
    return {
      id: place.id,
      label: place.label,
      placeId: place.placeId,
      displayAddress: this.sensitiveData.decrypt(place.addressCiphertext),
      latitude: Number(
        this.sensitiveData.decrypt(place.latitudeCiphertext),
      ),
      longitude: Number(
        this.sensitiveData.decrypt(place.longitudeCiphertext),
      ),
      createdAt: place.createdAt.toISOString(),
    };
  }
}

