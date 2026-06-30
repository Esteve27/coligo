import { Injectable } from '@nestjs/common';

@Injectable()
export class SafescanService {
  list() {
    return { module: 'safescan', status: 'ready' };
  }
}
