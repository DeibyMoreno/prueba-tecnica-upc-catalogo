import { Controller, Get } from '@nestjs/common';
import { AppService, type AppStatus } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getStatus(): AppStatus {
    return this.appService.getStatus();
  }
}
