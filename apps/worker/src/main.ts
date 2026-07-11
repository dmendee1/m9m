import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const app = await NestFactory.create(WorkerModule, { logger: ['error', 'warn', 'log'] });
  const port = process.env.WORKER_PORT ?? 3001;
  await app.listen(port);
  Logger.log(`⚙️  M9M Worker running on port ${port}`, 'Bootstrap');
}

bootstrap();
