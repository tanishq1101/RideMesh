import 'reflect-metadata';

import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { RedactingJsonLogger } from './common/logging/redacting-json.logger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    logger: new RedactingJsonLogger(),
  });

  app.enableShutdownHooks();
  app.enableCors({
    origin: false,
    credentials: false,
  });
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    }),
  );

  const apiDocsEnabled =
    process.env.ENABLE_API_DOCS === 'true' ||
    process.env.NODE_ENV !== 'production';
  if (apiDocsEnabled) {
    const documentConfig = new DocumentBuilder()
      .setTitle('RideMitra API')
      .setDescription(
        'Authorised mobility comparison API. Development providers return labelled sandbox data.',
      )
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(app, documentConfig),
    );
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
