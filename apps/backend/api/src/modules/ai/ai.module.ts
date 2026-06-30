import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { DisputeEntity } from '../../database/entities/disputes.entity';
import { MessageEntity } from '../../database/entities/messages.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import { PaymentTransactionEntity } from '../../database/entities/payment-transactions.entity';
import { TripEntity } from '../../database/entities/trips.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { SupportModule } from '../support/support.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiSupportContextService } from './ai-support-context.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      BookingEntity,
      TripEntity,
      ParcelEntity,
      PaymentTransactionEntity,
      DisputeEntity,
      MessageEntity,
    ]),
    SupportModule,
  ],
  controllers: [AiController],
  providers: [AiService, AiSupportContextService],
  exports: [AiService, AiSupportContextService],
})
export class AiModule {}