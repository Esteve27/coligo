import { Injectable } from '@nestjs/common';

@Injectable()
export class AnalyticsService {
  list() {
    return { module: 'analytics', status: 'ready' };
  }
}
