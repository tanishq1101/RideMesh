import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  DeviceRegistration,
  RefreshSessionRequest,
  RequestOtpRequest,
  VerifyOtpRequest,
} from '@ridemitra/contracts';

export class RequestOtpDto implements RequestOtpRequest {
  @ApiProperty({ example: '+919876543210' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;
}

export class DeviceRegistrationDto implements DeviceRegistration {
  @ApiProperty({ description: 'Random app-installation identifier' })
  @IsString()
  @Length(16, 200)
  installationId!: string;

  @ApiProperty({ enum: ['ANDROID', 'IOS'] })
  @IsIn(['ANDROID', 'IOS'])
  platform!: 'ANDROID' | 'IOS';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 50)
  appVersion?: string;
}

export class VerifyOtpDto implements VerifyOtpRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  challengeId!: string;

  @ApiProperty({ example: '123456' })
  @Matches(/^\d{6}$/)
  otp!: string;

  @ApiProperty({ type: DeviceRegistrationDto })
  @ValidateNested()
  @Type(() => DeviceRegistrationDto)
  device!: DeviceRegistrationDto;
}

export class RefreshSessionDto implements RefreshSessionRequest {
  @ApiProperty()
  @IsString()
  @Length(32, 500)
  refreshToken!: string;
}

export class LogoutDto {
  @ApiPropertyOptional({
    description: 'Also revoke every session for the current installation',
  })
  @IsOptional()
  @IsBoolean()
  revokeDevice?: boolean;
}

