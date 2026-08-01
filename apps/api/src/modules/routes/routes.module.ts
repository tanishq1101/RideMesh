import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { MockRouteProvider } from './mock-route.provider';
import { PrismaRouteRepository } from './prisma-route.repository';
import { RouteProvider } from './route-provider';
import { RouteRepository } from './route.repository';
import { RouteService } from './route.service';
import { RoutesController } from './routes.controller';

@Module({
  imports: [AuthModule, ConsentsModule],
  controllers: [RoutesController],
  providers: [
    MockRouteProvider,
    RouteService,
    { provide: RouteRepository, useClass: PrismaRouteRepository },
    {
      provide: RouteProvider,
      inject: [ConfigService, MockRouteProvider],
      useFactory: (
        config: ConfigService,
        mock: MockRouteProvider,
      ): RouteProvider => {
        if (config.get<string>('MAPS_PROVIDER', 'mock') !== 'mock') {
          throw new Error(
            'Google Routes is BLOCKED_BY_MAPS_CREDENTIALS_AND_POLICY_REVIEW',
          );
        }
        if (config.get<string>('NODE_ENV') === 'production') {
          throw new Error('Sandbox route data is forbidden in production');
        }
        return mock;
      },
    },
  ],
})
export class RoutesModule {}

