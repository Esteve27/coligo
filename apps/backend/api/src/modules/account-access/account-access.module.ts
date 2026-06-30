import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../../database/entities/users.entity';
import { AccountAccessService } from './account-access.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [AccountAccessService],
  exports: [AccountAccessService],
})
export class AccountAccessModule {}