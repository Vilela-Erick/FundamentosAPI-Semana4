import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost, Reflector } from '@nestjs/core';
import { DocumentBuilder, getSchemaPath, SwaggerModule } from '@nestjs/swagger';
import { ApiError, ApiErrorFilter } from './api-error.filter.js';

export function configureApplication(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new ApiErrorFilter(app.get(HttpAdapterHost)));

  const config = new DocumentBuilder()
    .setTitle('API de eventos')
    .setDescription('Eventos, organizadores, asistentes e inscripciones')
    .setVersion('3.0')
    .addBearerAuth()
    .addGlobalResponse({
      status: 500,
      description: 'Error interno del servidor',
      schema: { $ref: getSchemaPath(ApiError) },
    })
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config, { extraModels: [ApiError] }),
  );
}
