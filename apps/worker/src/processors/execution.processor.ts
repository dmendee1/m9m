import { Processor, Process, OnQueueFailed, InjectQueue } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bull';
import { DagExecutor } from '@m9m/workflow-runtime';
import type { WorkflowDefinition, WsEvent, WsEventType } from '@m9m/shared-types';
import { WorkerPrismaService } from '../services/worker-prisma.service';
import { NodeRegistryBootstrap } from '../services/node-registry-bootstrap.service';
import { EXECUTION_QUEUE, EVENTS_CHANNEL } from '../constants';

interface ExecutionJob {
  executionId: string;
  workflowId: string;
  definition: WorkflowDefinition;
  inputData?: unknown;
}

@Processor(EXECUTION_QUEUE)
export class ExecutionProcessor {
  private readonly logger = new Logger(ExecutionProcessor.name);

  constructor(
    private readonly prisma: WorkerPrismaService,
    private readonly nodeBootstrap: NodeRegistryBootstrap,
    @InjectQueue(EXECUTION_QUEUE) private readonly queue: Queue,
  ) {}

  /** Publish a live event onto the Redis channel the API gateway relays from. */
  private publish(
    type: WsEventType,
    executionId: string,
    workflowId: string,
    payload: unknown,
  ): void {
    const event: WsEvent = {
      type,
      executionId,
      workflowId,
      payload,
      timestamp: new Date().toISOString(),
    };
    // queue.client is the underlying ioredis connection; publish is non-blocking.
    void this.queue.client.publish(EVENTS_CHANNEL, JSON.stringify(event));
  }

  @Process('run-workflow')
  async handleExecution(job: Job<ExecutionJob>): Promise<void> {
    const { executionId, workflowId, definition, inputData } = job.data;
    this.logger.log(`Starting execution ${executionId} for workflow ${workflowId}`);

    // Mark as RUNNING
    await this.prisma.execution.update({
      where: { id: executionId },
      data: { status: 'RUNNING' },
    });
    this.publish('execution:started', executionId, workflowId, {
      totalNodes: definition.nodes.length,
    });

    const executor = new DagExecutor(this.nodeBootstrap.getRegistry());
    const nodeResults: object[] = [];

    const result = await executor.execute(definition, {
      executionId,
      workflowId,
      inputData,
      timeout: Number(process.env.MAX_EXECUTION_TIMEOUT ?? 300000),
      onNodeStart: (nodeId, nodeName) => {
        this.publish('execution:node:started', executionId, workflowId, { nodeId, nodeName });
      },
      onNodeFinish: (nodeData) => {
        nodeResults.push(nodeData);
        void job.progress(Math.round((nodeResults.length / definition.nodes.length) * 100));
        this.publish('execution:node:finished', executionId, workflowId, {
          nodeId: nodeData.nodeId,
          nodeName: nodeData.nodeName,
          status: nodeData.status,
          durationMs: nodeData.durationMs,
          input: nodeData.input,
          output: nodeData.output,
          error: nodeData.error,
        });
      },
      onLog: (nodeId, message, level) => {
        this.logger.log(`[${level.toUpperCase()}] [node:${nodeId}] ${message}`);
        this.publish('execution:log', executionId, workflowId, { nodeId, message, level });
      },
    });

    const finishedAt = new Date();
    await this.prisma.execution.update({
      where: { id: executionId },
      data: {
        status: result.status === 'success' ? 'SUCCESS' : 'FAILED',
        nodeData: nodeResults as never,
        outputData: result.output as never,
        error: result.error as never,
        finishedAt,
        durationMs: result.durationMs,
      },
    });

    if (result.status === 'success') {
      this.publish('execution:finished', executionId, workflowId, {
        status: 'success',
        durationMs: result.durationMs,
        output: result.output,
      });
    } else {
      this.publish('execution:error', executionId, workflowId, {
        status: 'failed',
        durationMs: result.durationMs,
        error: result.error,
      });
    }

    this.logger.log(`Execution ${executionId} finished: ${result.status} (${result.durationMs}ms)`);
  }

  @OnQueueFailed()
  async onFailed(job: Job<ExecutionJob>, error: Error): Promise<void> {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
    await this.prisma.execution.update({
      where: { id: job.data.executionId },
      data: {
        status: 'FAILED',
        error: { message: error.message, stack: error.stack, timestamp: new Date().toISOString() } as never,
        finishedAt: new Date(),
      },
    });
    this.publish('execution:error', job.data.executionId, job.data.workflowId, {
      status: 'failed',
      error: { message: error.message },
    });
  }
}
