import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { NodeRegistryService } from './node-registry.service';
import { NodeRegistryController } from './node-registry.controller';
import { PrismaService } from '../../common/prisma.service';
import { HttpNode, ConditionNode, CodeNode } from '@m9m/node-sdk';

@Module({
  controllers: [NodeRegistryController],
  providers: [NodeRegistryService, PrismaService],
  exports: [NodeRegistryService],
})
export class NodeRegistryModule implements OnModuleInit {
  private readonly logger = new Logger(NodeRegistryModule.name);

  constructor(private readonly registry: NodeRegistryService) {}

  async onModuleInit() {
    // Register all built-in nodes on startup
    const builtins = [new HttpNode(), new ConditionNode(), new CodeNode()];
    for (const node of builtins) {
      this.registry.register(node);
    }
    this.logger.log(`Registered ${builtins.length} built-in nodes`);
  }
}
