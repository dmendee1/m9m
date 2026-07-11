import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { WorkflowController } from './workflow.controller';
import { WorkflowService } from './workflow.service';
import { PrismaService } from '../../common/prisma.service';
import { EXECUTION_QUEUE } from '../queue/queue.constants';

@Module({
  imports: [BullModule.registerQueue({ name: EXECUTION_QUEUE })],
  controllers: [WorkflowController],
  providers: [WorkflowService, PrismaService],
  exports: [WorkflowService],
})
export class WorkflowModule {}
