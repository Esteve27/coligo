import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

@ApiExcludeController()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

