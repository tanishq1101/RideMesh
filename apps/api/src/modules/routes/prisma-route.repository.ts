import { Injectable } from '@nestjs/common';
import type {
  PreviewRouteRequest,
  RoutePreview,
} from '@ridemitra/contracts';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import type { RouteCalculation } from './route-provider';
import { RouteRepository } from './route.repository';

@Injectable()
export class PrismaRouteRepository extends RouteRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {
    super();
  }

  savePreview(
    userId: string,
    request: PreviewRouteRequest,
    calculation: RouteCalculation,
    routeProviderId: string,
  ): Promise<RoutePreview> {
    return this.prisma.$transaction(async (transaction) => {
      const searchRequest = await transaction.searchRequest.create({
        data: {
          userId,
          mode: request.mode,
          pickupPlaceId: request.pickup.placeId,
          destinationPlaceId: request.destination.placeId,
          pickupAddressCiphertext: this.sensitiveData.encrypt(
            request.pickup.displayAddress,
          ),
          destinationAddressCiphertext: this.sensitiveData.encrypt(
            request.destination.displayAddress,
          ),
          pickupLatitudeCiphertext: this.sensitiveData.encrypt(
            String(request.pickup.latitude),
          ),
          pickupLongitudeCiphertext: this.sensitiveData.encrypt(
            String(request.pickup.longitude),
          ),
          destinationLatitudeCiphertext: this.sensitiveData.encrypt(
            String(request.destination.latitude),
          ),
          destinationLongitudeCiphertext: this.sensitiveData.encrypt(
            String(request.destination.longitude),
          ),
        },
      });
      const snapshot = await transaction.routeSnapshot.create({
        data: {
          searchRequestId: searchRequest.id,
          provider: routeProviderId,
          distanceKm: calculation.distanceKm,
          durationMinutes: calculation.durationMinutes,
          trafficDurationMinutes: calculation.trafficDurationMinutes,
          retrievedAt: calculation.retrievedAt,
          expiresAt: calculation.expiresAt,
        },
      });
      await transaction.auditEvent.create({
        data: {
          userId,
          actorType: 'USER',
          actorId: userId,
          action: 'ROUTE_PREVIEW_CREATED',
          entityType: 'RouteSnapshot',
          entityId: snapshot.id,
          outcome: 'SUCCESS',
          metadata: {
            provider: routeProviderId,
            provenance: calculation.provenance,
          },
        },
      });
      return {
        routeSnapshotId: snapshot.id,
        searchRequestId: searchRequest.id,
        distanceKm: Number(snapshot.distanceKm),
        durationMinutes: snapshot.durationMinutes,
        trafficDurationMinutes: snapshot.trafficDurationMinutes,
        retrievedAt: snapshot.retrievedAt.toISOString(),
        expiresAt: snapshot.expiresAt?.toISOString() ?? null,
        provenance: calculation.provenance,
        attribution: calculation.attribution,
      };
    });
  }
}

