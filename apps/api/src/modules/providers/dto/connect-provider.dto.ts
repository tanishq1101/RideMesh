import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  Length,
} from 'class-validator';
import type { ConnectProviderRequest } from '@ridemitra/contracts';

export class ConnectProviderDto implements ConnectProviderRequest {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  scopes!: string[];

  @ApiPropertyOptional({
    description: 'One-time provider-issued authorisation code',
  })
  @IsOptional()
  @IsString()
  @Length(1, 2_000)
  authorizationCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['https'] })
  redirectUri?: string;
}

