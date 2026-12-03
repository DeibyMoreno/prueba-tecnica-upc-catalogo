import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return the service status', () => {
      const status = appController.getStatus();

      expect(status.status).toBe('ok');
      expect(status.service).toBe('productos-upc-api');
      expect(new Date(status.timestamp).toISOString()).toBe(status.timestamp);
    });
  });
});
