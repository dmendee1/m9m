import { Module } from '@nestjs/common';
import { TriggerController } from './trigger.controller';
import { TriggerService } from './trigger.service';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [TriggerController],
  providers: [TriggerService, PrismaService],
  exports: [TriggerService],
})
export class TriggerModule {}
