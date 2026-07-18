import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshTokenEntity } from '../../database/entities/refresh-tokens.entity';
import { ReviewEntity } from '../../database/entities/reviews.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { EmailsModule } from '../emails/emails.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserEntity, ReviewEntity, RefreshTokenEntity]),
    AuditLogsModule,
    EmailsModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}