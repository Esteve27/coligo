import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SupportTicketMessageEntity } from '../../database/entities/support-ticket-messages.entity';
import { SupportTicketEntity } from '../../database/entities/support-tickets.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { EmailsModule } from '../emails/emails.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupportTicketEntity,
      SupportTicketMessageEntity,
      UserEntity,
    ]),
    AuditLogsModule,
    NotificationsModule,
    EmailsModule,
  ],
  controllers: [SupportController],
  providers: [SupportService],
  exports: [SupportService],
})
export class SupportModule {}