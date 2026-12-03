import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { LoadService } from './load.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const loadService = app.get(LoadService);
    const summary = await loadService.run();

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await app.close();
  }
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
