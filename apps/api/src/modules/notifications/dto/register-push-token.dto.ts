import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import type { RegisterPushTokenRequest } from '@ridemitra/contracts';

export class RegisterPushTokenDto implements RegisterPushTokenRequest {
  @ApiProperty({ description: 'Provider-issued push token, encrypted at rest' })
  @IsString()
  @Length(16, 500)
  pushToken!: string;
}
