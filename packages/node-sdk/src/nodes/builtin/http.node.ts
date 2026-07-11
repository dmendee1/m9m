import axios, { type Method } from 'axios';
import type { INode, IExecutionContext, INodeOutput } from '../../interfaces/node.interface';
import type { NodeDefinition } from '@m9m/shared-types';

export class HttpNode implements INode {
  definition: NodeDefinition = {
    type: 'action.http',
    name: 'HTTP Request',
    description: 'Make HTTP requests to any URL',
    category: 'action',
    version: 1,
    icon: 'globe',
    color: '#2563eb',
    inputs: [{ name: 'main', type: 'main' }],
    outputs: [{ name: 'main', type: 'main' }],
    credentials: [{ name: 'httpAuth', required: false }],
    properties: [
      {
        name: 'method',
        type: 'options',
        label: 'Method',
        default: 'GET',
        required: true,
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
          { name: 'PUT', value: 'PUT' },
          { name: 'PATCH', value: 'PATCH' },
          { name: 'DELETE', value: 'DELETE' },
        ],
      },
      { name: 'url', type: 'string', label: 'URL', required: true, placeholder: 'https://api.example.com/data' },
      { name: 'headers', type: 'json', label: 'Headers', default: {} },
      { name: 'body', type: 'json', label: 'Body' },
      { name: 'queryParams', type: 'json', label: 'Query Parameters', default: {} },
      { name: 'timeout', type: 'number', label: 'Timeout (ms)', default: 30000 },
    ],
  };

  async execute(ctx: IExecutionContext): Promise<INodeOutput> {
    const config = ctx.$nodes[ctx.nodeId] as Record<string, unknown>;
    const method = ctx.evaluate(String(config['method'] ?? 'GET')) as Method;
    const url = ctx.evaluate(String(config['url'])) as string;
    const headers = (config['headers'] ?? {}) as Record<string, string>;
    const body = config['body'];
    const params = (config['queryParams'] ?? {}) as Record<string, string>;
    const timeout = Number(config['timeout'] ?? 30000);

    ctx.log(`[HTTP] ${method} ${url}`);

    try {
      const response = await axios({
        method,
        url,
        headers,
        data: body,
        params,
        timeout,
      });

      return {
        data: {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
          body: response.data,
        },
        meta: { statusCode: response.status },
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'HTTP request failed';
      ctx.log(msg, 'error');
      throw new Error(`HTTP node failed: ${msg}`);
    }
  }
}
