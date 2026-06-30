import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { SafescanService } from './safescan.service';

@ApiExcludeController()
@Controller('safescan')
export class SafescanController {
  constructor(private readonly service: SafescanService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

