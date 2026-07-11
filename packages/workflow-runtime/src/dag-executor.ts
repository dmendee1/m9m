import type { WorkflowDefinition, WorkflowNode, ExecutionNodeData } from '@m9m/shared-types';
import type { INode, IExecutionContext, INodeOutput } from '@m9m/node-sdk';

// ── Types ──────────────────────────────────────────────────────────

export interface RuntimeOptions {
  executionId: string;
  workflowId: string;
  inputData?: unknown;
  credentials?: Record<string, Record<string, string>>;
  onNodeStart?: (nodeId: string, nodeName: string) => void;
  onNodeFinish?: (result: ExecutionNodeData) => void;
  onLog?: (nodeId: string, message: string, level: string) => void;
  timeout?: number;
}

export interface RuntimeResult {
  status: 'success' | 'failed';
  nodeResults: ExecutionNodeData[];
  output?: unknown;
  error?: { message: string; nodeId?: string; stack?: string };
  durationMs: number;
}

// ── Node Registry (injected) ───────────────────────────────────────

export type NodeRegistry = Map<string, INode>;

// ── Expression Evaluator ───────────────────────────────────────────

/**
 * Resolve a single path segment against a value. Supports plain property access
 * (`body`, `0`) and no-argument method/helper calls written as `name()`:
 *   - length() / count() / size()  → length of array/string, key count of object
 *   - first() / last()             → first / last array element
 *   - keys() / values()            → object keys / values
 *   - any real no-arg method       → e.g. toUpperCase(), trim()
 */
function resolveSegment(value: unknown, token: string): unknown {
  if (value == null) return undefined;

  const call = token.match(/^([A-Za-z_$][\w$]*)\(\)$/);
  if (!call) {
    return (value as Record<string, unknown>)[token];
  }

  const name = call[1];
  switch (name) {
    case 'length':
    case 'count':
    case 'size':
      if (Array.isArray(value) || typeof value === 'string') return (value as { length: number }).length;
      if (typeof value === 'object') return Object.keys(value as object).length;
      return undefined;
    case 'first':
      return Array.isArray(value) ? value[0] : undefined;
    case 'last':
      return Array.isArray(value) ? value[value.length - 1] : undefined;
    case 'keys':
      return typeof value === 'object' ? Object.keys(value as object) : undefined;
    case 'values':
      return typeof value === 'object' ? Object.values(value as object) : undefined;
    default: {
      const fn = (value as Record<string, unknown>)[name];
      return typeof fn === 'function'
        ? (fn as (...a: unknown[]) => unknown).call(value)
        : undefined;
    }
  }
}

function evaluateExpression(expression: string, context: Record<string, unknown>): unknown {
  if (!expression.includes('{{')) return expression;

  return expression.replace(/\{\{\s*(.*?)\s*\}\}/g, (_, path: string) => {
    try {
      // Safe path traversal — no eval. Split on `.`, `[`, `]`; segments may be
      // properties, array indices, or no-arg method calls like `length()`.
      const parts = path.trim().split(/[.[\]]+/).filter(Boolean);
      let value: unknown = context;
      for (const part of parts) {
        value = resolveSegment(value, part);
      }
      if (value == null) return '';
      return typeof value === 'object' ? JSON.stringify(value) : String(value);
    } catch {
      return '';
    }
  });
}

// ── DAG Executor ──────────────────────────────────────────────────

export class DagExecutor {
  constructor(private readonly nodeRegistry: NodeRegistry) {}

  async execute(workflow: WorkflowDefinition, opts: RuntimeOptions): Promise<RuntimeResult> {
    const start = Date.now();
    const nodeResults: ExecutionNodeData[] = [];
    const nodeOutputs: Record<string, unknown> = {};

    // Build adjacency list from edges
    const adjacency = this.buildAdjacency(workflow);
    // Topological sort to determine execution order
    const order = this.topologicalSort(workflow);

    // Apply timeout if specified
    const controller = new AbortController();
    let timeoutId: NodeJS.Timeout | undefined;
    if (opts.timeout) {
      timeoutId = setTimeout(() => controller.abort(), opts.timeout);
    }

    try {
      for (const nodeId of order) {
        if (controller.signal.aborted) {
          throw new Error('Execution timed out');
        }

        const nodeDef = workflow.nodes.find((n) => n.id === nodeId);
        if (!nodeDef) continue;

        const node = this.nodeRegistry.get(nodeDef.type);
        if (!node) throw new Error(`Node type not found: ${nodeDef.type}`);

        opts.onNodeStart?.(nodeId, nodeDef.name);
        const nodeStart = Date.now();

        // Get input from parent node output
        const parentEdge = workflow.edges.find((e) => e.target === nodeId);
        const $input = parentEdge ? nodeOutputs[parentEdge.source] : opts.inputData;

        // Build execution context
        const context = this.buildContext({
          executionId: opts.executionId,
          workflowId: opts.workflowId,
          nodeId,
          nodeDef,
          $input,
          nodeOutputs,
          credentials: opts.credentials?.[nodeDef.credentials ?? ''] ?? {},
          onLog: opts.onLog,
        });

        try {
          const output: INodeOutput = await node.execute(context);
          nodeOutputs[nodeId] = output.data;

          const result: ExecutionNodeData = {
            nodeId,
            nodeName: nodeDef.name,
            status: 'success',
            input: $input,
            output: output.data,
            startedAt: new Date(nodeStart).toISOString(),
            durationMs: Date.now() - nodeStart,
          };
          nodeResults.push(result);
          opts.onNodeFinish?.(result);

          // Handle branching — skip nodes not on active branch
          if (output.handle) {
            this.skipInactiveBranch(nodeId, output.handle, workflow, order, adjacency);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          const result: ExecutionNodeData = {
            nodeId,
            nodeName: nodeDef.name,
            status: 'failed',
            input: $input,
            error: { message, timestamp: new Date().toISOString() },
            startedAt: new Date(nodeStart).toISOString(),
            durationMs: Date.now() - nodeStart,
          };
          nodeResults.push(result);
          opts.onNodeFinish?.(result);

          if (!nodeDef.continueOnFail) {
            return {
              status: 'failed',
              nodeResults,
              error: { message, nodeId, stack: err instanceof Error ? err.stack : undefined },
              durationMs: Date.now() - start,
            };
          }
        }
      }

      return {
        status: 'success',
        nodeResults,
        output: nodeOutputs[order[order.length - 1]],
        durationMs: Date.now() - start,
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  private buildContext(params: {
    executionId: string;
    workflowId: string;
    nodeId: string;
    nodeDef: WorkflowNode;
    $input: unknown;
    nodeOutputs: Record<string, unknown>;
    credentials: Record<string, string>;
    onLog?: (nodeId: string, message: string, level: string) => void;
  }): IExecutionContext {
    const { nodeId, nodeDef, $input, nodeOutputs, credentials, onLog } = params;

    // Merge node config into nodeOutputs so evaluate() can access it
    const $nodes: Record<string, unknown> = { ...nodeOutputs, [nodeId]: nodeDef.config };

    return {
      executionId: params.executionId,
      workflowId: params.workflowId,
      nodeId,
      $nodes,
      $input,
      credentials,
      evaluate: (expr: string) => evaluateExpression(expr, { $input, $nodes }),
      log: (message: string, level = 'info') => {
        onLog?.(nodeId, message, level);
      },
    };
  }

  private buildAdjacency(workflow: WorkflowDefinition): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const edge of workflow.edges) {
      const targets = map.get(edge.source) ?? [];
      targets.push(edge.target);
      map.set(edge.source, targets);
    }
    return map;
  }

  private topologicalSort(workflow: WorkflowDefinition): string[] {
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();

    for (const node of workflow.nodes) {
      inDegree.set(node.id, 0);
      adj.set(node.id, []);
    }
    for (const edge of workflow.edges) {
      adj.get(edge.source)?.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    }

    const queue = [...inDegree.entries()].filter(([, d]) => d === 0).map(([id]) => id);
    const result: string[] = [];

    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      result.push(nodeId);
      for (const neighbor of adj.get(nodeId) ?? []) {
        const deg = (inDegree.get(neighbor) ?? 0) - 1;
        inDegree.set(neighbor, deg);
        if (deg === 0) queue.push(neighbor);
      }
    }

    return result;
  }

  private skipInactiveBranch(
    sourceNodeId: string,
    activeHandle: string,
    workflow: WorkflowDefinition,
    order: string[],
    adjacency: Map<string, string[]>,
  ): void {
    // Mark nodes reachable only via inactive branch as skipped
    const inactiveEdges = workflow.edges.filter(
      (e) => e.source === sourceNodeId && e.sourceHandle !== activeHandle,
    );
    for (const edge of inactiveEdges) {
      const idx = order.indexOf(edge.target);
      if (idx !== -1) order.splice(idx, 1);
    }
  }
}
