import { NestFactory } from '@nestjs/core';
import { AppModule, appInstrument } from './app.module.js';
import { configureApplication } from './http/configure-application.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: appInstrument,
  });

  configureApplication(app);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
