import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { WorkflowModule } from './modules/workflow/workflow.module';
import { ExecutionModule } from './modules/execution/execution.module';
import { TriggerModule } from './modules/trigger/trigger.module';
import { NodeRegistryModule } from './modules/node-registry/node-registry.module';
import { CredentialModule } from './modules/credential/credential.module';
import { AuthModule } from './modules/auth/auth.module';
import { QueueModule } from './modules/queue/queue.module';
import { PrismaService } from './common/prisma.service';

@Module({
  imports: [
    // Config — loads .env
    ConfigModule.forRoot({ isGlobal: true }),

    // BullMQ — Redis queue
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

    // Feature modules
    AuthModule,
    WorkflowModule,
    ExecutionModule,
    TriggerModule,
    NodeRegistryModule,
    CredentialModule,
    QueueModule,
  ],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
