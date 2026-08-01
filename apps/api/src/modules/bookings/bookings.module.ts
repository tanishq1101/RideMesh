import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ConsentsModule } from '../consents/consents.module';
import { ProvidersModule } from '../providers/providers.module';
import { QuotesModule } from '../quotes/quotes.module';
import { RidesModule } from '../rides/rides.module';
import { BookingRepository } from './booking.repository';
import { BookingService } from './booking.service';
import { BookingsController } from './bookings.controller';
import { PrismaBookingRepository } from './prisma-booking.repository';

@Module({
  imports: [
    AuthModule,
    ConsentsModule,
    ProvidersModule,
    QuotesModule,
    RidesModule,
  ],
  controllers: [BookingsController],
  providers: [
    BookingService,
    {
      provide: BookingRepository,
      useClass: PrismaBookingRepository,
    },
  ],
})
export class BookingsModule {}
