import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../../database/entities/audit-logs.entity';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { ConversationAiAnalysisEntity } from '../../database/entities/conversation-ai-analyses.entity';
import { DisputeEntity } from '../../database/entities/disputes.entity';
import { KycVerificationEntity } from '../../database/entities/kyc-verifications.entity';
import { MessageEntity } from '../../database/entities/messages.entity';
import { PaymentTransactionEntity } from '../../database/entities/payment-transactions.entity';
import { PayoutTransactionEntity } from '../../database/entities/payout-transactions.entity';
import { ReviewEntity } from '../../database/entities/reviews.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      BookingEntity,
      PaymentTransactionEntity,
      PayoutTransactionEntity,
      DisputeEntity,
      KycVerificationEntity,
      ReviewEntity,
      MessageEntity,
      AuditLogEntity,
      ConversationAiAnalysisEntity,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}