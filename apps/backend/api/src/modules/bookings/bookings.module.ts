import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { MatchEntity } from '../../database/entities/matches.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import { TripEntity } from '../../database/entities/trips.entity';
import { AccountAccessModule } from '../account-access/account-access.module';
import { EmailsModule } from '../emails/emails.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BookingEntity,
      MatchEntity,
      TripEntity,
      ParcelEntity,
    ]),
    PaymentsModule,
    NotificationsModule,
    EmailsModule,
    AccountAccessModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}