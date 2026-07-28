import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

const defaultDevCorsOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
];

// Environnements « stricts » : CORS_ORIGINS y est obligatoire (pas de fallback
// localhost silencieux qui casserait le web/admin déployé).
const strictCorsEnvironments = ['production', 'staging', 'preproduction'];

function resolveAllowedCorsOrigins(): string[] {
  const configuredCorsOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (strictCorsEnvironments.includes(process.env.NODE_ENV ?? '')) {
    if (configuredCorsOrigins.length === 0) {
      throw new Error(
        `CORS_ORIGINS environment variable is required when NODE_ENV=${process.env.NODE_ENV}`,
      );
    }

    return configuredCorsOrigins;
  }

  return configuredCorsOrigins.length > 0
    ? configuredCorsOrigins
    : defaultDevCorsOrigins;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );

  app.setGlobalPrefix('api/v1');

  const allowedCorsOrigins = resolveAllowedCorsOrigins();

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedCorsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: false,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ColiTrip API')
    .setDescription('API backend ColiTrip - marketplace voyageurs et colis')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Entrez votre token JWT',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  // Swagger est utile en dev/staging mais ne doit pas être exposé publiquement
  // en production sans décision explicite (surface d'information).
  const swaggerEnabled =
    process.env.NODE_ENV !== 'production' ||
    process.env.SWAGGER_ENABLED === 'true';

  if (swaggerEnabled) {
    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('api/docs', app, swaggerDocument, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.PORT || 4000;

  await app.listen(port);

  console.log(`ColiTrip API running on http://localhost:${port}/api/v1`);
  if (swaggerEnabled) {
    console.log(`Swagger docs running on http://localhost:${port}/api/docs`);
  }
}

bootstrap();