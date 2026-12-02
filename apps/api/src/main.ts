import 'reflect-metadata';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(AppConfigService);

  // В prod перед API стоит nginx, в dev — прокси Vite: реальный IP клиента
  // приходит в X-Forwarded-For. Без этого rate limit считал бы всех одним IP.
  app.set('trust proxy', 1);

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: config.corsOrigins.length === 0 ? true : config.corsOrigins,
    credentials: true,
  });
  // Закрывает пул PostgreSQL при SIGTERM/SIGINT (graceful shutdown в контейнере).
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Language Flashcards API')
    .setDescription('Модули и карточки, сессии изучения, синхронизация прогресса')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  await app.listen(config.port, '0.0.0.0');

  logger.log(`API:      http://localhost:${config.port}/api/v1`);
  logger.log(`Swagger:  http://localhost:${config.port}/api/docs`);
  logger.log(`Health:   http://localhost:${config.port}/api/v1/health`);
}

bootstrap().catch((error: unknown) => {
  new Logger('Bootstrap').error('Не удалось запустить API', error instanceof Error ? error.stack : error);
  process.exit(1);
});
