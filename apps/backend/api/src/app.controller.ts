import { Controller, Get } from '@nestjs/common';
import { SUPPORTED_COUNTRIES } from './common/constants/supported-countries';

@Controller()
export class AppController {
  @Get('health')
  health() {
    // Sonde de readiness : aucune donnée sensible, aucun appel externe.
    return {
      status: 'ok',
      service: 'coligo-api',
      environment: process.env.NODE_ENV ?? 'development',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('countries')
  countries() {
    return {
      countries: SUPPORTED_COUNTRIES,
    };
  }
}