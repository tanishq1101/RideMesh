import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  SavedPlaceView,
  SavePlaceRequest,
} from '@ridemitra/contracts';

import { ConsentService } from '../consents/consent.service';
import { SavedPlaceRepository } from './saved-place.repository';

@Injectable()
export class SavedPlacesService {
  constructor(
    private readonly repository: SavedPlaceRepository,
    private readonly consents: ConsentService,
  ) {}

  async list(userId: string): Promise<SavedPlaceView[]> {
    await this.requireConsent(userId);
    return this.repository.list(userId);
  }

  async save(
    userId: string,
    input: SavePlaceRequest,
  ): Promise<SavedPlaceView> {
    await this.requireConsent(userId);
    return this.repository.save(userId, input);
  }

  async remove(userId: string, savedPlaceId: string): Promise<void> {
    await this.requireConsent(userId);
    if (!(await this.repository.remove(userId, savedPlaceId))) {
      throw new NotFoundException('Saved place not found');
    }
  }

  private async requireConsent(userId: string): Promise<void> {
    const allowed = await this.consents.hasActiveScope(
      userId,
      'PRECISE_LOCATION',
      'location:foreground',
    );
    if (!allowed) {
      throw new BadRequestException(
        'Active PRECISE_LOCATION consent is required',
      );
    }
  }
}

