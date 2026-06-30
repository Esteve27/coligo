import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { InsuranceService } from './insurance.service';

@ApiExcludeController()
@Controller('insurance')
export class InsuranceController {
  constructor(private readonly service: InsuranceService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

