import type { NodeDefinition } from '@m9m/shared-types';

// ── Execution Context ────────────────────────────────────────────
// Passed to every node's execute() — read-only access to upstream data
export interface IExecutionContext {
  /** Current execution ID */
  executionId: string;
  /** Current workflow ID */
  workflowId: string;
  /** Current node ID */
  nodeId: string;
  /** Data from all previous nodes — keyed by nodeId */
  $nodes: Record<string, unknown>;
  /** Shorthand: output of the immediately preceding node */
  $input: unknown;
  /** Resolved credentials for this node */
  credentials: Record<string, string>;
  /** Evaluate a template expression like "{{ $nodes.n1.body.id }}" */
  evaluate(expression: string): unknown;
  /** Log a message (visible in execution panel) */
  log(message: string, level?: 'info' | 'warn' | 'error'): void;
}

// ── Node Output ──────────────────────────────────────────────────
export interface INodeOutput {
  /** Main output data passed to the next node */
  data: unknown;
  /** For condition/branch nodes — which handle to activate */
  handle?: string;
  /** Optional metadata (timing, status codes, etc.) */
  meta?: Record<string, unknown>;
}

// ── Node Interface ───────────────────────────────────────────────
// Every node (built-in or custom) must implement this
export interface INode {
  /** Static definition — registered in NodeRegistry */
  definition: NodeDefinition;
  /** Execute the node logic, return output */
  execute(context: IExecutionContext): Promise<INodeOutput>;
}

// ── Node Constructor ─────────────────────────────────────────────
export type NodeConstructor = new () => INode;
