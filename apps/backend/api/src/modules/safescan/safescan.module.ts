import { Module } from '@nestjs/common';
import { SafescanController } from './safescan.controller';
import { SafescanService } from './safescan.service';

@Module({
  controllers: [SafescanController],
  providers: [SafescanService],
  exports: [SafescanService],
})
export class SafescanModule {}
