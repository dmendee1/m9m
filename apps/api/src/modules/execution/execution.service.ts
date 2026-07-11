import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class ExecutionService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(workflowId: string, page = 1, pageSize = 20) {
    const [data, total] = await Promise.all([
      this.prisma.execution.findMany({
        where: { workflowId },
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.execution.count({ where: { workflowId } }),
    ]);
    return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(id: string) {
    return this.prisma.execution.findUniqueOrThrow({ where: { id } });
  }

  async updateStatus(
    id: string,
    status: string,
    payload: { nodeData?: object; outputData?: object; error?: object; finishedAt?: Date; durationMs?: number },
  ) {
    return this.prisma.execution.update({
      where: { id },
      data: { status: status as never, ...payload },
    });
  }
}
