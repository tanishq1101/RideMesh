import { BadRequestException, Injectable } from '@nestjs/common';
import type { RoutePreview } from '@ridemitra/contracts';

import { ConsentService } from '../consents/consent.service';
import type { PreviewRouteDto } from './dto/preview-route.dto';
import { RouteProvider } from './route-provider';
import { RouteRepository } from './route.repository';

@Injectable()
export class RouteService {
  constructor(
    private readonly provider: RouteProvider,
    private readonly repository: RouteRepository,
    private readonly consents: ConsentService,
  ) {}

  async preview(
    userId: string,
    input: PreviewRouteDto,
  ): Promise<RoutePreview> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'PRECISE_LOCATION',
      'routes:preview',
    );
    if (!hasConsent) {
      throw new BadRequestException(
        'Active PRECISE_LOCATION consent with routes:preview is required',
      );
    }
    if (
      input.pickup.latitude === input.destination.latitude &&
      input.pickup.longitude === input.destination.longitude
    ) {
      throw new BadRequestException('Pickup and destination must differ');
    }
    const calculation = await this.provider.calculate(input);
    if (calculation.distanceKm > 150) {
      throw new BadRequestException(
        'Sandbox route preview supports trips up to 150 km',
      );
    }
    return this.repository.savePreview(
      userId,
      input,
      calculation,
      this.provider.providerId,
    );
  }
}

