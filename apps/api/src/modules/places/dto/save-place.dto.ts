import { Type } from 'class-transformer';
import { IsString, Length, ValidateNested } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type { SavePlaceRequest } from '@ridemitra/contracts';

import { GeoPointDto } from '../../quotes/dto/compare-quotes.dto';

export class SavePlaceDto implements SavePlaceRequest {
  @ApiProperty({ example: 'Home' })
  @IsString()
  @Length(1, 50)
  label!: string;

  @ApiProperty({ type: GeoPointDto })
  @ValidateNested()
  @Type(() => GeoPointDto)
  place!: GeoPointDto;
}

