import { Controller, Get, UseGuards } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { ApiExcludeController } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// Module placeholder : aucune donnée sensible, mais aucun endpoint ne doit
// rester accessible sans authentification (audit autorisations, point 9/10).
@ApiExcludeController()
@Controller('wallets')
@UseGuards(JwtAuthGuard)
export class WalletsController {
  constructor(private readonly service: WalletsService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

