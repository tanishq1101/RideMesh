import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber, IsUUID, Min } from 'class-validator';
import type { CreateBookingRequest } from '@ridemitra/contracts';

export class CreateBookingDto implements CreateBookingRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  quoteId!: string;

  @ApiProperty({
    enum: [true],
    description: 'Must be true after the final fare is shown to the user',
  })
  @Equals(true)
  explicitConfirmation!: true;

  @ApiProperty({ minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  confirmedFareMinimum!: number;

  @ApiProperty({ minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  confirmedFareMaximum!: number;
}
