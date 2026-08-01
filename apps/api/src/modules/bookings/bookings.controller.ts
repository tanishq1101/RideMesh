import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type {
  AccessTokenClaims,
  BookingView,
} from '@ridemitra/contracts';
import { isUUID } from 'class-validator';

import { AccessTokenGuard } from '../auth/access-token.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ConsentService } from '../consents/consent.service';
import { BookingService } from './booking.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller({ path: 'bookings', version: '1' })
export class BookingsController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly consents: ConsentService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Confirm a final fare and create or hand off a booking',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'A new UUID v4 retained and reused for safe retries',
  })
  async create(
    @CurrentUser() claims: AccessTokenClaims,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() request: CreateBookingDto,
  ): Promise<BookingView> {
    await this.requireConsent(claims.sub);
    if (
      idempotencyKey === undefined ||
      !isUUID(idempotencyKey, '4')
    ) {
      throw new BadRequestException(
        'Idempotency-Key must be a UUID v4',
      );
    }
    return this.bookingService.create(
      claims.sub,
      idempotencyKey,
      request,
    );
  }

  @Get()
  async list(
    @CurrentUser() claims: AccessTokenClaims,
  ): Promise<BookingView[]> {
    await this.requireConsent(claims.sub);
    return this.bookingService.list(claims.sub);
  }

  @Get(':bookingId')
  async get(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('bookingId', new ParseUUIDPipe({ version: '4' }))
    bookingId: string,
  ): Promise<BookingView> {
    await this.requireConsent(claims.sub);
    return this.bookingService.get(claims.sub, bookingId);
  }

  @Post(':bookingId/cancel')
  async cancel(
    @CurrentUser() claims: AccessTokenClaims,
    @Param('bookingId', new ParseUUIDPipe({ version: '4' }))
    bookingId: string,
  ): Promise<BookingView> {
    await this.requireConsent(claims.sub);
    return this.bookingService.cancel(claims.sub, bookingId);
  }

  private async requireConsent(userId: string): Promise<void> {
    const hasConsent = await this.consents.hasActiveScope(
      userId,
      'CORE_SERVICE',
      'bookings:manage',
    );
    if (!hasConsent) {
      throw new BadRequestException('Active booking consent is required');
    }
  }
}
