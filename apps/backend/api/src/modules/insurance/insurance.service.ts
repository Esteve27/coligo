import { Injectable } from '@nestjs/common';

@Injectable()
export class InsuranceService {
  list() {
    return { module: 'insurance', status: 'ready' };
  }
}
