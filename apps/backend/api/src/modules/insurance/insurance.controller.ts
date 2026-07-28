import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { InsuranceService } from './insurance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// Module placeholder : aucun endpoint ne doit rester accessible sans JWT.
@ApiExcludeController()
@Controller('insurance')
@UseGuards(JwtAuthGuard)
export class InsuranceController {
  constructor(private readonly service: InsuranceService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

