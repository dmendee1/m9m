import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Prisma, type Workflow } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { EXECUTION_QUEUE } from '../queue/queue.constants';
import type { WorkflowDefinition, WorkflowStatus } from '@m9m/shared-types';

@Injectable()
export class WorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(EXECUTION_QUEUE) private readonly executionQueue: Queue,
  ) {}

  /**
   * Flatten a Prisma row into the WorkflowDefinition shape the frontend expects:
   * nodes/edges live inside the `definition` JSON column, and status is lowercased.
   */
  private serialize(wf: Workflow): WorkflowDefinition {
    const def = (wf.definition ?? {}) as Partial<WorkflowDefinition>;
    return {
      id: wf.id,
      name: wf.name,
      description: wf.description ?? undefined,
      status: wf.status.toLowerCase() as WorkflowStatus,
      nodes: def.nodes ?? [],
      edges: def.edges ?? [],
      settings: (wf.settings as WorkflowDefinition['settings']) ?? undefined,
      tags: wf.tags ?? [],
      createdAt: wf.createdAt.toISOString(),
      updatedAt: wf.updatedAt.toISOString(),
    };
  }

  /** Fetch the raw Prisma row — used internally where we need the JSON definition. */
  private async getRaw(id: string, workspaceId: string): Promise<Workflow> {
    const workflow = await this.prisma.workflow.findFirst({
      where: { id, workspaceId },
    });
    if (!workflow) throw new NotFoundException(`Workflow ${id} not found`);
    return workflow;
  }

  async findAll(workspaceId: string) {
    const rows = await this.prisma.workflow.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((w) => this.serialize(w));
  }

  async findOne(id: string, workspaceId: string) {
    return this.serialize(await this.getRaw(id, workspaceId));
  }

  /** Generate a name that doesn't collide with existing workflows in the workspace. */
  private async uniqueName(workspaceId: string, requested?: string): Promise<string> {
    const existing = await this.prisma.workflow.findMany({
      where: { workspaceId },
      select: { name: true },
    });
    const taken = new Set(existing.map((w) => w.name));
    const base =
      requested && requested.trim() && requested.trim() !== 'New Workflow'
        ? requested.trim()
        : 'My workflow';
    if (!taken.has(base)) return base;
    let i = 2;
    while (taken.has(`${base} ${i}`)) i++;
    return `${base} ${i}`;
  }

  async create(workspaceId: string, data: Partial<WorkflowDefinition>) {
    const row = await this.prisma.workflow.create({
      data: {
        name: await this.uniqueName(workspaceId, data.name),
        description: data.description,
        status: 'DRAFT',
        definition: { nodes: data.nodes ?? [], edges: data.edges ?? [] } as unknown as Prisma.InputJsonValue,
        tags: data.tags ?? [],
        workspaceId,
      },
    });
    return this.serialize(row);
  }

  async update(id: string, workspaceId: string, data: Partial<WorkflowDefinition>) {
    const existing = await this.getRaw(id, workspaceId);
    const prevDef = (existing.definition ?? {}) as Partial<WorkflowDefinition>;
    // Only overwrite nodes/edges when they are provided, so partial updates
    // (e.g. a rename) don't wipe the graph.
    const definition = {
      nodes: data.nodes ?? prevDef.nodes ?? [],
      edges: data.edges ?? prevDef.edges ?? [],
    } as unknown as Prisma.InputJsonValue;
    const row = await this.prisma.workflow.update({
      where: { id },
      data: {
        name: data.name ?? existing.name,
        description: data.description ?? existing.description,
        definition,
        tags: data.tags ?? existing.tags,
        updatedAt: new Date(),
      },
    });
    return this.serialize(row);
  }

  async activate(id: string, workspaceId: string) {
    await this.getRaw(id, workspaceId);
    return this.serialize(
      await this.prisma.workflow.update({ where: { id }, data: { status: 'ACTIVE' } }),
    );
  }

  async deactivate(id: string, workspaceId: string) {
    await this.getRaw(id, workspaceId);
    return this.serialize(
      await this.prisma.workflow.update({ where: { id }, data: { status: 'INACTIVE' } }),
    );
  }

  async delete(id: string, workspaceId: string) {
    await this.getRaw(id, workspaceId);
    return this.prisma.workflow.delete({ where: { id } });
  }

  async triggerManual(id: string, workspaceId: string, inputData?: unknown) {
    const workflow = await this.getRaw(id, workspaceId);

    // Create execution record
    const execution = await this.prisma.execution.create({
      data: {
        workflowId: id,
        status: 'PENDING',
        triggerType: 'MANUAL',
        mode: 'PRODUCTION',
        inputData: (inputData as object) ?? {},
      },
    });

    // Enqueue for worker — pass the raw JSON definition (nodes + edges)
    await this.executionQueue.add(
      'run-workflow',
      {
        executionId: execution.id,
        workflowId: id,
        definition: workflow.definition,
        inputData,
      },
      { attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
    );

    return execution;
  }
}
