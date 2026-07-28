import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// Module placeholder : aucun endpoint ne doit rester accessible sans JWT.
@ApiExcludeController()
@Controller('analytics')
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

