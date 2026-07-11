import ivm from 'isolated-vm';
import type { INode, IExecutionContext, INodeOutput } from '../../interfaces/node.interface';
import type { NodeDefinition } from '@m9m/shared-types';

const DEFAULT_CODE = `
// $input — өмнөх node-ийн output
// return — дараагийн node-д дамжуулах утга

return { result: $input };
`;

export class CodeNode implements INode {
  definition: NodeDefinition = {
    type: 'transform.code',
    name: 'Code',
    description: 'Run JavaScript in a sandboxed environment',
    category: 'transform',
    version: 1,
    icon: 'code',
    color: '#7c3aed',
    inputs: [{ name: 'main', type: 'main' }],
    outputs: [{ name: 'main', type: 'main' }],
    properties: [
      {
        name: 'code',
        type: 'code',
        label: 'JavaScript Code',
        default: DEFAULT_CODE,
        required: true,
      },
      {
        name: 'timeout',
        type: 'number',
        label: 'Timeout (ms)',
        default: 5000,
      },
    ],
  };

  async execute(ctx: IExecutionContext): Promise<INodeOutput> {
    const config = ctx.$nodes[ctx.nodeId] as Record<string, unknown>;
    const code = String(config['code'] ?? DEFAULT_CODE);
    const timeout = Number(config['timeout'] ?? 5000);

    const isolate = new ivm.Isolate({ memoryLimit: 32 }); // 32MB limit
    const vmCtx = await isolate.createContext();
    const jail = vmCtx.global;

    // Inject $input as read-only
    await jail.set('$input', new ivm.ExternalCopy(ctx.$input).copyInto());
    await jail.set('$nodes', new ivm.ExternalCopy(ctx.$nodes).copyInto());

    try {
      const wrappedCode = `(function() { ${code} })()`;
      const script = await isolate.compileScript(wrappedCode);
      const result = await script.run(vmCtx, {
        timeout,
        copy: true,
      });

      ctx.log('[Code] Executed successfully');
      return { data: result };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Code execution failed';
      ctx.log(msg, 'error');
      throw new Error(`Code node failed: ${msg}`);
    } finally {
      isolate.dispose();
    }
  }
}
