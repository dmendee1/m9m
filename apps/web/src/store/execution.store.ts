import { create } from 'zustand';

export type LogLevel = 'info' | 'warn' | 'error' | 'success';

export interface LogEntry {
  id: string;
  ts: number;
  kind: 'event' | 'log';
  level: LogLevel;
  nodeId?: string;
  nodeName?: string;
  message: string;
}

export interface NodeRunResult {
  nodeId: string;
  nodeName?: string;
  status: 'running' | 'success' | 'failed';
  input?: unknown;
  output?: unknown;
  error?: { message?: string };
  durationMs?: number;
}

interface ExecutionUIState {
  open: boolean;
  isRunning: boolean;
  executionId: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  result: 'success' | 'failed' | null;
  logs: LogEntry[];
  /** Per-node execution data (input/output/error) from the latest run. */
  nodeResults: Record<string, NodeRunResult>;
  /** Final workflow output (variables remaining when the run finished). */
  finalOutput: unknown;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  /** Called locally when the user clicks Run (before the socket confirms). */
  beginRun: () => void;
  /** Called when the server confirms the execution started. */
  startRun: (executionId: string) => void;
  finishRun: (result: 'success' | 'failed', finalOutput?: unknown) => void;
  addLog: (entry: Omit<LogEntry, 'id' | 'ts'> & { ts?: number }) => void;
  setNodeResult: (result: NodeRunResult) => void;
  clear: () => void;
}

let counter = 0;
const nextId = () => `log-${Date.now()}-${counter++}`;

export const useExecutionStore = create<ExecutionUIState>((set) => ({
  open: false,
  isRunning: false,
  executionId: null,
  startedAt: null,
  finishedAt: null,
  result: null,
  logs: [],
  nodeResults: {},
  finalOutput: undefined,

  setOpen: (open) => set({ open }),
  toggleOpen: () => set((s) => ({ open: !s.open })),

  beginRun: () =>
    set({
      open: true,
      isRunning: true,
      executionId: null,
      startedAt: Date.now(),
      finishedAt: null,
      result: null,
      logs: [],
      nodeResults: {},
      finalOutput: undefined,
    }),

  startRun: (executionId) => set({ executionId, isRunning: true }),

  finishRun: (result, finalOutput) =>
    set((s) => ({
      isRunning: false,
      finishedAt: Date.now(),
      result,
      finalOutput: finalOutput !== undefined ? finalOutput : s.finalOutput,
    })),

  addLog: (entry) =>
    set((s) => ({
      logs: [...s.logs, { id: nextId(), ts: entry.ts ?? Date.now(), ...entry }].slice(-500),
    })),

  setNodeResult: (result) =>
    set((s) => ({ nodeResults: { ...s.nodeResults, [result.nodeId]: result } })),

  clear: () =>
    set({ logs: [], result: null, executionId: null, nodeResults: {}, finalOutput: undefined }),
}));
