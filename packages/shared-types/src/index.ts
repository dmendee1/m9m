// ── Workflow Types ─────────────────────────────────────────────

export type WorkflowStatus = 'active' | 'inactive' | 'draft';
export type ExecutionStatus = 'pending' | 'running' | 'success' | 'failed' | 'cancelled' | 'timeout';
export type TriggerType = 'webhook' | 'cron' | 'manual' | 'event' | 'polling';
export type NodeCategory = 'trigger' | 'action' | 'transform' | 'logic' | 'code';

export interface WorkflowNode {
  id: string;
  type: string;                     // e.g. 'action.http', 'logic.condition'
  name: string;
  position: { x: number; y: number };
  config: Record<string, unknown>;   // Node-specific configuration
  credentials?: string;              // Credential ID reference
  retryOnFail?: boolean;
  maxRetries?: number;
  continueOnFail?: boolean;
}

export interface WorkflowEdge {
  id: string;
  source: string;                    // Source node ID
  target: string;                    // Target node ID
  sourceHandle?: string;             // 'true' | 'false' for condition nodes
  targetHandle?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description?: string;
  status: WorkflowStatus;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  settings?: WorkflowSettings;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowSettings {
  timezone?: string;
  errorWorkflowId?: string;          // Run this workflow on error
  saveDataSuccessExecution?: 'all' | 'none' | 'first' | 'last';
  saveDataErrorExecution?: 'all' | 'none';
  executionTimeout?: number;
}

// ── Execution Types ────────────────────────────────────────────

export interface ExecutionData {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  triggerType: TriggerType;
  data?: ExecutionNodeData[];
  error?: ExecutionError;
  mode: 'production' | 'test';
}

export interface ExecutionNodeData {
  nodeId: string;
  nodeName: string;
  status: 'success' | 'failed' | 'skipped';
  input?: unknown;
  output?: unknown;
  error?: ExecutionError;
  startedAt: string;
  durationMs: number;
}

export interface ExecutionError {
  message: string;
  stack?: string;
  nodeId?: string;
  timestamp: string;
}

// ── Node Definition (for Registry/Marketplace) ─────────────────

export interface NodeDefinition {
  type: string;                      // 'action.http'
  name: string;                      // 'HTTP Request'
  description: string;
  category: NodeCategory;
  version: number;
  icon?: string;
  color?: string;
  inputs: NodePortDefinition[];
  outputs: NodePortDefinition[];
  properties: NodePropertyDefinition[];
  credentials?: NodeCredentialDefinition[];
}

export interface NodePortDefinition {
  name: string;
  type: 'main' | 'condition';
  label?: string;
}

export interface NodePropertyDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'json' | 'options' | 'multiOptions' | 'collection' | 'code';
  label: string;
  description?: string;
  default?: unknown;
  required?: boolean;
  options?: Array<{ name: string; value: string }>;
  placeholder?: string;
}

export interface NodeCredentialDefinition {
  name: string;
  required: boolean;
}

// ── API Response Types ─────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

// ── WebSocket Events ───────────────────────────────────────────

export type WsEventType =
  | 'execution:started'
  | 'execution:node:started'
  | 'execution:node:finished'
  | 'execution:log'
  | 'execution:finished'
  | 'execution:error';

export interface WsEvent<T = unknown> {
  type: WsEventType;
  executionId: string;
  workflowId: string;
  payload: T;
  timestamp: string;
}
