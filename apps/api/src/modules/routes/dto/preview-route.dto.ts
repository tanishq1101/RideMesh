import { Type } from 'class-transformer';
import { IsIn, ValidateNested } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type {
  NormalisedMode,
  PreviewRouteRequest,
} from '@ridemitra/contracts';

import { GeoPointDto } from '../../quotes/dto/compare-quotes.dto';

export class PreviewRouteDto implements PreviewRouteRequest {
  @ApiProperty({ type: GeoPointDto })
  @ValidateNested()
  @Type(() => GeoPointDto)
  pickup!: GeoPointDto;

  @ApiProperty({ type: GeoPointDto })
  @ValidateNested()
  @Type(() => GeoPointDto)
  destination!: GeoPointDto;

  @ApiProperty({ enum: ['BIKE', 'AUTO_TAXI', 'CAR'] })
  @IsIn(['BIKE', 'AUTO_TAXI', 'CAR'])
  mode!: NormalisedMode;
}

