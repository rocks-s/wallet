import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const port = process.env.PORT ?? 3917;
  await app.listen(port);
  console.log(
    `Wallet GraphQL API listening on http://localhost:${port}/graphql`,
  );
}

await bootstrap();
