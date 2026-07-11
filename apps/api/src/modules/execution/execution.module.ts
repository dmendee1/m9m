import { Module } from '@nestjs/common';
import { ExecutionController } from './execution.controller';
import { ExecutionService } from './execution.service';
import { ExecutionGateway } from './execution.gateway';
import { PrismaService } from '../../common/prisma.service';
import { QueueModule } from '../queue/queue.module';

@Module({
  imports: [QueueModule],
  controllers: [ExecutionController],
  providers: [ExecutionService, ExecutionGateway, PrismaService],
  exports: [ExecutionService, ExecutionGateway],
})
export class ExecutionModule {}
