import type {
  SavedPlaceView,
  SavePlaceRequest,
} from '@ridemitra/contracts';

export abstract class SavedPlaceRepository {
  abstract list(userId: string): Promise<SavedPlaceView[]>;
  abstract save(
    userId: string,
    input: SavePlaceRequest,
  ): Promise<SavedPlaceView>;
  abstract remove(userId: string, savedPlaceId: string): Promise<boolean>;
}

