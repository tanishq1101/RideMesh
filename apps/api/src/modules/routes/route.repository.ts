import type {
  PreviewRouteRequest,
  RoutePreview,
} from '@ridemitra/contracts';

import type { RouteCalculation } from './route-provider';

export abstract class RouteRepository {
  abstract savePreview(
    userId: string,
    request: PreviewRouteRequest,
    calculation: RouteCalculation,
    routeProviderId: string,
  ): Promise<RoutePreview>;
}

