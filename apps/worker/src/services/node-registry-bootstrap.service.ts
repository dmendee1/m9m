import { Injectable, OnModuleInit } from '@nestjs/common';
import { HttpNode, ConditionNode, CodeNode } from '@m9m/node-sdk';
import type { INode } from '@m9m/node-sdk';

@Injectable()
export class NodeRegistryBootstrap implements OnModuleInit {
  private readonly registry = new Map<string, INode>();

  onModuleInit() {
    const nodes: INode[] = [new HttpNode(), new ConditionNode(), new CodeNode()];
    for (const node of nodes) this.registry.set(node.definition.type, node);
  }

  getRegistry(): Map<string, INode> {
    return this.registry;
  }
}
