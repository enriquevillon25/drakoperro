import { Controller, Get, HttpException, HttpStatus, Inject } from '@nestjs/common';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

@Controller('api')
export class HealthController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('database')
  async database(): Promise<{ status: 'ready' }> {
    if (!(await this.backend.isDatabaseReady())) {
      throw new HttpException({ status: 'unavailable' }, HttpStatus.SERVICE_UNAVAILABLE);
    }
    return { status: 'ready' };
  }
}
