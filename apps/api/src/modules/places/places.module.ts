import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { MockPlacesProvider } from './mock-places.provider';
import { PlacesController } from './places.controller';
import { PlacesProvider } from './places-provider';
import { PlacesService } from './places.service';
import { PrismaSavedPlaceRepository } from './prisma-saved-place.repository';
import { SavedPlaceRepository } from './saved-place.repository';
import { SavedPlacesService } from './saved-places.service';

@Module({
  imports: [AuthModule, ConsentsModule],
  controllers: [PlacesController],
  providers: [
    MockPlacesProvider,
    PlacesService,
    SavedPlacesService,
    {
      provide: SavedPlaceRepository,
      useClass: PrismaSavedPlaceRepository,
    },
    {
      provide: PlacesProvider,
      inject: [ConfigService, MockPlacesProvider],
      useFactory: (
        config: ConfigService,
        mock: MockPlacesProvider,
      ): PlacesProvider => {
        if (config.get<string>('MAPS_PROVIDER', 'mock') !== 'mock') {
          throw new Error(
            'Google Places is BLOCKED_BY_MAPS_CREDENTIALS_AND_POLICY_REVIEW',
          );
        }
        if (config.get<string>('NODE_ENV') === 'production') {
          throw new Error('Sandbox place data is forbidden in production');
        }
        return mock;
      },
    },
  ],
})
export class PlacesModule {}
