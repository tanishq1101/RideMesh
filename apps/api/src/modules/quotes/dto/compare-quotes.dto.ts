import { Type } from 'class-transformer';
import {
  IsIn,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CompareQuotesRequest,
  NormalisedMode,
  QuoteSort,
} from '@ridemitra/contracts';

export class GeoPointDto {
  @ApiProperty({ example: 'ChIJLfySpTOuEmsRsc_JfJtljdc' })
  @IsString()
  @IsNotEmpty()
  placeId!: string;

  @ApiProperty({ example: 19.076 })
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: 72.8777 })
  @IsLongitude()
  longitude!: number;

  @ApiProperty({ example: 'Mumbai, Maharashtra' })
  @IsString()
  @IsNotEmpty()
  displayAddress!: string;
}

export class CompareQuotesDto implements CompareQuotesRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  searchRequestId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  routeSnapshotId!: string;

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

  @ApiPropertyOptional({
    enum: ['DEFAULT', 'CHEAPEST', 'FASTEST', 'BEST_VALUE'],
    default: 'DEFAULT',
  })
  @IsOptional()
  @IsIn(['DEFAULT', 'CHEAPEST', 'FASTEST', 'BEST_VALUE'])
  sort?: QuoteSort;
}
