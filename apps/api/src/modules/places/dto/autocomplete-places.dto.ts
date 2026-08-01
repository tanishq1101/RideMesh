import { Type } from 'class-transformer';
import {
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AutocompletePlacesDto {
  @ApiProperty({ example: 'Bandra' })
  @IsString()
  @Length(2, 120)
  query!: string;

  @ApiProperty({
    description: 'Client-generated UUID reused for one autocomplete session',
  })
  @IsUUID()
  sessionToken!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;
}

