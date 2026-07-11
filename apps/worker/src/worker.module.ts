import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { ExecutionProcessor } from './processors/execution.processor';
import { WorkerPrismaService } from './services/worker-prisma.service';
import { NodeRegistryBootstrap } from './services/node-registry-bootstrap.service';
import { EXECUTION_QUEUE } from './constants';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
          password: config.get('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({ name: EXECUTION_QUEUE }),
  ],
  providers: [ExecutionProcessor, WorkerPrismaService, NodeRegistryBootstrap],
})
export class WorkerModule {}
