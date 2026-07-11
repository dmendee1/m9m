import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class TriggerService {
  constructor(private readonly prisma: PrismaService) {}

  async createWebhook(workflowId: string) {
    const webhookPath = `/${workflowId}/${Date.now()}`;
    return this.prisma.trigger.create({
      data: {
        workflowId,
        type: 'WEBHOOK',
        config: { path: webhookPath },
        isActive: true,
      },
    });
  }

  async createCron(workflowId: string, cronExpression: string, timezone = 'UTC') {
    return this.prisma.trigger.create({
      data: {
        workflowId,
        type: 'CRON',
        config: { expression: cronExpression, timezone },
        isActive: true,
      },
    });
  }

  async findByWorkflow(workflowId: string) {
    return this.prisma.trigger.findMany({ where: { workflowId } });
  }

  async delete(id: string) {
    return this.prisma.trigger.delete({ where: { id } });
  }
}
