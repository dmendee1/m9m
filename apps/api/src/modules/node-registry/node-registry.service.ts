import { Injectable, NotFoundException } from '@nestjs/common';
import type { INode } from '@m9m/node-sdk';
import type { NodeDefinition } from '@m9m/shared-types';

@Injectable()
export class NodeRegistryService {
  private readonly nodes = new Map<string, INode>();

  register(node: INode): void {
    this.nodes.set(node.definition.type, node);
  }

  get(type: string): INode {
    const node = this.nodes.get(type);
    if (!node) throw new NotFoundException(`Node type not found: ${type}`);
    return node;
  }

  getAll(): NodeDefinition[] {
    return [...this.nodes.values()].map((n) => n.definition);
  }

  has(type: string): boolean {
    return this.nodes.has(type);
  }

  asMap(): Map<string, INode> {
    return new Map(this.nodes);
  }
}
