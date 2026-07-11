import type { INode, IExecutionContext, INodeOutput } from '../../interfaces/node.interface';
import type { NodeDefinition } from '@m9m/shared-types';

type Operator = 'equals' | 'notEquals' | 'contains' | 'greaterThan' | 'lessThan' | 'exists' | 'notExists';

export class ConditionNode implements INode {
  definition: NodeDefinition = {
    type: 'logic.condition',
    name: 'Condition',
    description: 'Route workflow based on a condition (IF/ELSE)',
    category: 'logic',
    version: 1,
    icon: 'git-branch',
    color: '#d97706',
    inputs: [{ name: 'main', type: 'main' }],
    outputs: [
      { name: 'true', type: 'condition', label: 'True' },
      { name: 'false', type: 'condition', label: 'False' },
    ],
    properties: [
      { name: 'value1', type: 'string', label: 'Value 1', required: true, placeholder: '{{ $input.status }}' },
      {
        name: 'operator',
        type: 'options',
        label: 'Operator',
        default: 'equals',
        required: true,
        options: [
          { name: 'equals', value: 'equals' },
          { name: 'not equals', value: 'notEquals' },
          { name: 'contains', value: 'contains' },
          { name: 'greater than', value: 'greaterThan' },
          { name: 'less than', value: 'lessThan' },
          { name: 'exists', value: 'exists' },
          { name: 'not exists', value: 'notExists' },
        ],
      },
      { name: 'value2', type: 'string', label: 'Value 2', placeholder: '200' },
    ],
  };

  async execute(ctx: IExecutionContext): Promise<INodeOutput> {
    const config = ctx.$nodes[ctx.nodeId] as Record<string, unknown>;
    const v1 = ctx.evaluate(String(config['value1'] ?? ''));
    const v2 = ctx.evaluate(String(config['value2'] ?? ''));
    const op = (config['operator'] ?? 'equals') as Operator;

    const result = this.evaluate(v1, op, v2);
    ctx.log(`[Condition] ${String(v1)} ${op} ${String(v2)} → ${result}`);

    return { data: ctx.$input, handle: result ? 'true' : 'false' };
  }

  private evaluate(v1: unknown, op: Operator, v2: unknown): boolean {
    switch (op) {
      case 'equals': return String(v1) === String(v2);
      case 'notEquals': return String(v1) !== String(v2);
      case 'contains': return String(v1).includes(String(v2));
      case 'greaterThan': return Number(v1) > Number(v2);
      case 'lessThan': return Number(v1) < Number(v2);
      case 'exists': return v1 !== null && v1 !== undefined && v1 !== '';
      case 'notExists': return v1 === null || v1 === undefined || v1 === '';
      default: return false;
    }
  }
}
