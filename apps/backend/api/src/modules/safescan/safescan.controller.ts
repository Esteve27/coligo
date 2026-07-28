import { ApiExcludeController } from '@nestjs/swagger';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { SafescanService } from './safescan.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// Module placeholder : aucun endpoint ne doit rester accessible sans JWT.
@ApiExcludeController()
@Controller('safescan')
@UseGuards(JwtAuthGuard)
export class SafescanController {
  constructor(private readonly service: SafescanService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

