import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  PlaceAutocompleteResponse,
} from '@ridemitra/contracts';

import { ConsentService } from '../consents/consent.service';
import type { AutocompletePlacesDto } from './dto/autocomplete-places.dto';
import { PlacesProvider } from './places-provider';

@Injectable()
export class PlacesService {
  constructor(
    private readonly provider: PlacesProvider,
    private readonly consents: ConsentService,
  ) {}

  async autocomplete(
    userId: string,
    input: AutocompletePlacesDto,
  ): Promise<PlaceAutocompleteResponse> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'PRECISE_LOCATION',
      'places:search',
    );
    if (!hasConsent) {
      throw new BadRequestException(
        'Active PRECISE_LOCATION consent with places:search is required',
      );
    }
    const suggestions = await this.provider.autocomplete(input);
    return {
      query: input.query,
      sessionToken: input.sessionToken,
      suggestions,
      sandbox: suggestions.every(
        (suggestion) => suggestion.provenance === 'SANDBOX',
      ),
      attribution: this.provider.attribution,
    };
  }
}

