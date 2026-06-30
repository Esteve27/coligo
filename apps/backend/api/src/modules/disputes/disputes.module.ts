import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { DisputeEntity } from '../../database/entities/disputes.entity';
import { AccountAccessModule } from '../account-access/account-access.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { EmailsModule } from '../emails/emails.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { DisputesController } from './disputes.controller';
import { DisputesService } from './disputes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DisputeEntity, BookingEntity]),
    NotificationsModule,
    PaymentsModule,
    AuditLogsModule,
    EmailsModule,
    AccountAccessModule,
  ],
  controllers: [DisputesController],
  providers: [DisputesService],
  exports: [DisputesService],
})
export class DisputesModule {}