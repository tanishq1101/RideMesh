import { Injectable } from '@nestjs/common';
import type { PreviewRouteRequest } from '@ridemitra/contracts';

import {
  RouteProvider,
  type RouteCalculation,
} from './route-provider';

@Injectable()
export class MockRouteProvider extends RouteProvider {
  readonly providerId = 'mock-route';

  calculate(input: PreviewRouteRequest): Promise<RouteCalculation> {
    const straightLineKm = this.haversineKm(
      input.pickup.latitude,
      input.pickup.longitude,
      input.destination.latitude,
      input.destination.longitude,
    );
    const distanceKm = Math.round(straightLineKm * 1.22 * 10) / 10;
    const speeds = {
      BIKE: 24,
      AUTO_TAXI: 20,
      CAR: 26,
    } as const;
    const durationMinutes = Math.max(
      5,
      Math.round((distanceKm / speeds[input.mode]) * 60 + 4),
    );
    const retrievedAt = new Date();
    return Promise.resolve({
      distanceKm,
      durationMinutes,
      trafficDurationMinutes: Math.round(durationMinutes * 1.15),
      retrievedAt,
      expiresAt: new Date(retrievedAt.getTime() + 5 * 60 * 1000),
      provenance: 'SANDBOX',
      attribution: 'RideMitra sandbox route estimator',
    });
  }

  private haversineKm(
    latitude1: number,
    longitude1: number,
    latitude2: number,
    longitude2: number,
  ): number {
    const radians = (degrees: number): number => (degrees * Math.PI) / 180;
    const radiusKm = 6371;
    const deltaLatitude = radians(latitude2 - latitude1);
    const deltaLongitude = radians(longitude2 - longitude1);
    const a =
      Math.sin(deltaLatitude / 2) ** 2 +
      Math.cos(radians(latitude1)) *
        Math.cos(radians(latitude2)) *
        Math.sin(deltaLongitude / 2) ** 2;
    return (
      radiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))
    );
  }
}

