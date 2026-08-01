import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  RoutePreview,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { PreviewRouteDto } from './dto/preview-route.dto';
import { RouteService } from './route.service';

@ApiTags('routes')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'routes', version: '1' })
export class RoutesController {
  constructor(private readonly routes: RouteService) {}

  @Post('preview')
  @ApiOperation({
    summary: 'Persist an authorised or clearly labelled sandbox route preview',
  })
  preview(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() input: PreviewRouteDto,
  ): Promise<RoutePreview> {
    return this.routes.preview(claims.sub, input);
  }
}

