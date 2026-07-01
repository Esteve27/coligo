import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import { PaymentTransactionEntity } from '../../database/entities/payment-transactions.entity';
import { PayoutTransactionEntity } from '../../database/entities/payout-transactions.entity';
import { TripEntity } from '../../database/entities/trips.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AccountAccessModule } from '../account-access/account-access.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { EmailsModule } from '../emails/emails.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PaymentTransactionEntity,
      PayoutTransactionEntity,
      BookingEntity,
      TripEntity,
      ParcelEntity,
      UserEntity,
    ]),
    NotificationsModule,
    EmailsModule,
    AuditLogsModule,
    AccountAccessModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}