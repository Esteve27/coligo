import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KycFileEntity } from '../../database/entities/kyc-files.entity';
import { KycVerificationEntity } from '../../database/entities/kyc-verifications.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { EmailsModule } from '../emails/emails.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { KycController } from './kyc.controller';
import { KycStorageService } from './kyc-storage.service';
import { KycService } from './kyc.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      KycVerificationEntity,
      KycFileEntity,
      UserEntity,
    ]),
    NotificationsModule,
    EmailsModule,
    StorageModule,
  ],
  controllers: [KycController],
  providers: [KycService, KycStorageService],
  exports: [KycService],
})
export class KycModule {}