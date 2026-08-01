import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness check' })
  getHealth(): {
    status: 'ok';
    service: 'ridemitra-api';
    timestamp: string;
  } {
    return {
      status: 'ok',
      service: 'ridemitra-api',
      timestamp: new Date().toISOString(),
    };
  }
}

