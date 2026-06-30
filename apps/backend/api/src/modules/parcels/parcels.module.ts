import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingEntity } from '../../database/entities/bookings.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import { AccountAccessModule } from '../account-access/account-access.module';
import { ParcelsController } from './parcels.controller';
import { ParcelsService } from './parcels.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ParcelEntity, BookingEntity]),
    AccountAccessModule,
  ],
  controllers: [ParcelsController],
  providers: [ParcelsService],
  exports: [ParcelsService],
})
export class ParcelsModule {}