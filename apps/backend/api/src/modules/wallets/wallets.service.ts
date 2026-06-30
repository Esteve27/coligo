import { Injectable } from '@nestjs/common';

@Injectable()
export class WalletsService {
  list() {
    return { module: 'wallets', status: 'ready' };
  }
}
