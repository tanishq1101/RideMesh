import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  Length,
} from 'class-validator';
import type {
  ConsentPurpose,
  GrantConsentRequest,
} from '@ridemitra/contracts';

export class GrantConsentDto implements GrantConsentRequest {
  @ApiProperty({
    enum: [
      'CORE_SERVICE',
      'PRECISE_LOCATION',
      'PROVIDER_CONNECTION',
      'NOTIFICATIONS',
      'ANALYTICS',
    ],
  })
  @IsIn([
    'CORE_SERVICE',
    'PRECISE_LOCATION',
    'PROVIDER_CONNECTION',
    'NOTIFICATIONS',
    'ANALYTICS',
  ])
  purpose!: ConsentPurpose;

  @ApiProperty({ example: '2026-07-01' })
  @IsString()
  @Length(1, 50)
  noticeVersion!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  scopes!: string[];
}

