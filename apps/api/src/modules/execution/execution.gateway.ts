import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  type OnGatewayInit,
} from '@nestjs/websockets';
import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Server, Socket } from 'socket.io';
import type { WsEvent } from '@m9m/shared-types';
import { EXECUTION_QUEUE, EVENTS_CHANNEL } from '../queue/queue.constants';

type RedisClient = Queue['client'];

@WebSocketGateway({ cors: true, namespace: '/executions' })
export class ExecutionGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly logger = new Logger(ExecutionGateway.name);
  private subscriber?: RedisClient;

  @WebSocketServer()
  server!: Server;

  constructor(@InjectQueue(EXECUTION_QUEUE) private readonly queue: Queue) {}

  /** On startup, subscribe to the Redis channel the worker publishes to and relay events. */
  afterInit(): void {
    // Duplicate the queue's Redis connection — a subscriber connection can't run normal commands.
    this.subscriber = this.queue.client.duplicate();
    this.subscriber.subscribe(EVENTS_CHANNEL, (err) => {
      if (err) this.logger.error(`Failed to subscribe to ${EVENTS_CHANNEL}: ${err.message}`);
      else this.logger.log(`Relaying execution events from ${EVENTS_CHANNEL}`);
    });
    this.subscriber.on('message', (_channel: string, message: string) => {
      try {
        this.emit(JSON.parse(message) as WsEvent);
      } catch {
        /* ignore malformed messages */
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.subscriber?.quit();
  }

  /** Send an event to every client subscribed to its workflow room. */
  emit(event: WsEvent): void {
    this.server.to(`workflow:${event.workflowId}`).emit(event.type, event);
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @MessageBody() data: { workflowId: string },
    @ConnectedSocket() client: Socket,
  ): void {
    if (data?.workflowId) client.join(`workflow:${data.workflowId}`);
  }
}
