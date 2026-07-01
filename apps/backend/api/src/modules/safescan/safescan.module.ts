import { Module } from '@nestjs/common';
import { SafescanService } from './safescan.service';

@Module({
  providers: [SafescanService],
  exports: [SafescanService],
})
export class SafescanModule {}
