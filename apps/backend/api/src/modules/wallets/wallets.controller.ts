import { Controller, Get } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { ApiExcludeController } from '@nestjs/swagger';

@ApiExcludeController()
@Controller('wallets')
export class WalletsController {
  constructor(private readonly service: WalletsService) {}

  @Get()
  list() {
    return this.service.list();
  }
}

