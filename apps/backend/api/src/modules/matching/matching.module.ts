import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchEntity } from '../../database/entities/matches.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import { TripEntity } from '../../database/entities/trips.entity';
import { MatchingController } from './matching.controller';
import { MatchingService } from './matching.service';

@Module({
  imports: [TypeOrmModule.forFeature([MatchEntity, TripEntity, ParcelEntity])],
  controllers: [MatchingController],
  providers: [MatchingService],
  exports: [MatchingService],
})
export class MatchingModule {}