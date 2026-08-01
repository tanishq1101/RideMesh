import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  PlaceAutocompleteResponse,
  SavedPlaceView,
} from '@ridemitra/contracts';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AutocompletePlacesDto } from './dto/autocomplete-places.dto';
import { SavePlaceDto } from './dto/save-place.dto';
import { PlacesService } from './places.service';
import { SavedPlacesService } from './saved-places.service';

@ApiTags('places')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'places', version: '1' })
export class PlacesController {
  constructor(
    private readonly places: PlacesService,
    private readonly savedPlaces: SavedPlacesService,
  ) {}

  @Get('autocomplete')
  @ApiOperation({
    summary: 'Autocomplete authorised or clearly labelled sandbox places',
  })
  autocomplete(
    @CurrentUser() claims: AccessTokenClaims,
    @Query() input: AutocompletePlacesDto,
  ): Promise<PlaceAutocompleteResponse> {
    return this.places.autocomplete(claims.sub, input);
  }

  @Get('saved')
  @ApiOperation({ summary: 'List decrypted saved places for the current user' })
  listSaved(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<SavedPlaceView[]> {
    return this.savedPlaces.list(claims.sub);
  }

  @Post('saved')
  @ApiOperation({ summary: 'Save one place with encrypted location fields' })
  save(
    @CurrentUser() claims: AccessTokenClaims,
    @Body() input: SavePlaceDto,
  ): Promise<SavedPlaceView> {
    return this.savedPlaces.save(claims.sub, input);
  }

  @Delete('saved/:savedPlaceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a saved place owned by the user' })
  remove(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('savedPlaceId') savedPlaceId: string,
  ): Promise<void> {
    return this.savedPlaces.remove(claims.sub, savedPlaceId);
  }
}
