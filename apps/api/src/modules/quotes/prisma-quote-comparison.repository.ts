import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/database/prisma.service';
import { SensitiveDataService } from '../../common/security/sensitive-data.service';
import {
  QuoteComparisonRepository,
  type SaveQuoteComparison,
} from './quote-comparison.repository';

@Injectable()
export class PrismaQuoteComparisonRepository extends QuoteComparisonRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sensitiveData: SensitiveDataService,
  ) {
    super();
  }

  async save(input: SaveQuoteComparison): Promise<string> {
    await this.assertRouteOwned(input.userId, input.request);

    const providerCodes = [
      ...new Set(input.quotes.map((quote) => quote.providerCode)),
    ];
    const providers = await this.prisma.provider.findMany({
      where: {
        code: { in: providerCodes },
        environment: 'SANDBOX',
        status: 'ENABLED',
      },
      select: { id: true, code: true },
    });
    const providerIds = new Map(
      providers.map((provider) => [provider.code, provider.id]),
    );
    if (providers.length !== providerCodes.length) {
      throw new BadRequestException(
        'A quoted provider is not registered or enabled',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const comparison = await transaction.quoteComparison.create({
        data: {
          userId: input.userId,
          searchRequestId: input.request.searchRequestId,
          sortMethod: input.request.sort ?? 'DEFAULT',
          bestValueMethodology:
            input.bestValueMethodology as unknown as Prisma.InputJsonValue,
          isPartial: input.partial,
          retrievedAt: input.retrievedAt,
        },
      });

      if (input.quotes.length > 0) {
        await transaction.quote.createMany({
          data: input.quotes.map(({ publicQuote, rawQuote, providerCode }) => ({
            id: publicQuote.quoteId,
            comparisonId: comparison.id,
            searchRequestId: input.request.searchRequestId,
            routeSnapshotId: input.request.routeSnapshotId,
            providerId: providerIds.get(providerCode)!,
            externalQuoteIdCiphertext: this.sensitiveData.encrypt(
              rawQuote.externalQuoteId,
            ),
            providerProductId: publicQuote.providerProductId,
            providerProductName: publicQuote.providerProductName,
            normalisedMode: publicQuote.normalisedMode,
            fareMinimum: publicQuote.fareMinimum,
            fareMaximum: publicQuote.fareMaximum,
            currency: publicQuote.currency,
            pickupEtaMinutes: publicQuote.pickupEtaMinutes,
            tripDurationMinutes: publicQuote.tripDurationMinutes,
            distanceKm: publicQuote.distanceKm,
            surgeMultiplier: publicQuote.surgeMultiplier,
            driverRating: publicQuote.driverRating,
            bookingMethod: publicQuote.bookingMethod,
            deepLinkCiphertext:
              rawQuote.deepLink === null
                ? null
                : this.sensitiveData.encrypt(rawQuote.deepLink),
            availability: publicQuote.availability,
            provenance: publicQuote.provenance,
            isCached: publicQuote.isCached,
            isPredicted: publicQuote.isPredicted,
            retrievedAt: new Date(publicQuote.retrievedAt),
            expiresAt: new Date(publicQuote.quoteExpiresAt),
            rawResponseCiphertext: this.sensitiveData.encrypt(
              JSON.stringify(rawQuote),
            ),
          })),
        });
      }

      await transaction.auditEvent.create({
        data: {
          userId: input.userId,
          actorType: 'USER',
          actorId: input.userId,
          action: 'QUOTE_COMPARISON_CREATED',
          entityType: 'QuoteComparison',
          entityId: comparison.id,
          outcome: 'SUCCESS',
          metadata: {
            quoteCount: input.quotes.length,
            partial: input.partial,
            sandbox: true,
          },
        },
      });
      return comparison.id;
    });
  }

  async assertRouteOwned(
    userId: string,
    request: SaveQuoteComparison['request'],
  ): Promise<void> {
    const snapshot = await this.prisma.routeSnapshot.findFirst({
      where: {
        id: request.routeSnapshotId,
        searchRequestId: request.searchRequestId,
        searchRequest: {
          userId,
          mode: request.mode,
          pickupPlaceId: request.pickup.placeId,
          destinationPlaceId: request.destination.placeId,
        },
      },
      select: {
        id: true,
        expiresAt: true,
        searchRequest: {
          select: {
            pickupLatitudeCiphertext: true,
            pickupLongitudeCiphertext: true,
            destinationLatitudeCiphertext: true,
            destinationLongitudeCiphertext: true,
          },
        },
      },
    });
    if (snapshot === null) {
      throw new BadRequestException(
        'The route preview does not belong to this user or search request',
      );
    }
    if (
      snapshot.expiresAt !== null &&
      snapshot.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'The route preview has expired; request a fresh preview',
      );
    }
    const coordinates = [
      [request.pickup.latitude, snapshot.searchRequest.pickupLatitudeCiphertext],
      [request.pickup.longitude, snapshot.searchRequest.pickupLongitudeCiphertext],
      [
        request.destination.latitude,
        snapshot.searchRequest.destinationLatitudeCiphertext,
      ],
      [
        request.destination.longitude,
        snapshot.searchRequest.destinationLongitudeCiphertext,
      ],
    ] as const;
    if (
      coordinates.some(
        ([supplied, encrypted]) =>
          Math.abs(
            supplied - Number(this.sensitiveData.decrypt(encrypted)),
          ) > 0.000001,
      )
    ) {
      throw new BadRequestException(
        'Quote coordinates do not match the persisted route preview',
      );
    }
  }
}
