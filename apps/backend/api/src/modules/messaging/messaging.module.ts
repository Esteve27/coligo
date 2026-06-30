import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { ConversationAiAnalysisEntity } from '../../database/entities/conversation-ai-analyses.entity';
import { MessageEntity } from '../../database/entities/messages.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AccountAccessModule } from '../account-access/account-access.module';
import { AiModule } from '../ai/ai.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MessageEntity,
      BookingEntity,
      UserEntity,
      ConversationAiAnalysisEntity,
    ]),
    NotificationsModule,
    AuditLogsModule,
    AiModule,
    AccountAccessModule,
  ],
  controllers: [MessagingController],
  providers: [MessagingService],
  exports: [MessagingService],
})
export class MessagingModule {}