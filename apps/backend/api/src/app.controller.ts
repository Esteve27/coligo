import { Controller, Get } from '@nestjs/common';
import { SUPPORTED_COUNTRIES } from './common/constants/supported-countries';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'coligo-api',
    };
  }

  @Get('countries')
  countries() {
    return {
      countries: SUPPORTED_COUNTRIES,
    };
  }
}