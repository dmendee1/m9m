import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { EXECUTION_QUEUE, TRIGGER_QUEUE } from './queue.constants';

@Module({
  imports: [
    BullModule.registerQueue({ name: EXECUTION_QUEUE }),
    BullModule.registerQueue({ name: TRIGGER_QUEUE }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
