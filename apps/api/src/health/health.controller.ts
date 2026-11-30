import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { DatabaseService } from '../database/database.service.js';

interface HealthResponse {
  status: 'ok';
  database: 'up';
  uptimeSeconds: number;
}

@ApiTags('service')
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  @ApiOperation({ summary: 'Проверка живости API и доступности базы' })
  @ApiResponse({ status: 200, description: 'API и база доступны' })
  @ApiResponse({ status: 503, description: 'База недоступна' })
  async check(): Promise<HealthResponse> {
    try {
      await this.database.ping();
    } catch {
      throw new ServiceUnavailableException({ status: 'error', database: 'down' });
    }

    return {
      status: 'ok',
      database: 'up',
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
