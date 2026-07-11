import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { WsEvent } from '@m9m/shared-types';
import { useEditorStore } from '../store/workflow-editor.store';
import { useExecutionStore } from '../store/execution.store';

/**
 * Connects to the API's /executions WebSocket namespace, subscribes to the
 * given workflow, and streams live execution events into the editor + log stores.
 */
export function useExecutionSocket(workflowId: string | undefined): void {
  useEffect(() => {
    if (!workflowId) return;

    // Connect straight to the API's socket.io server. In dev we bypass the Vite
    // ws-proxy (which throws EPIPE/ECONNRESET on reconnect churn) and hit the API
    // origin directly; the gateway has CORS enabled. In prod it's same-origin.
    const wsUrl =
      (import.meta.env.VITE_WS_URL as string | undefined) ||
      (import.meta.env.DEV ? 'http://localhost:3000' : '');
    const socket: Socket = io(`${wsUrl}/executions`, {
      path: '/socket.io',
      transports: ['websocket'],
      reconnectionAttempts: 5,
    });

    const editor = useEditorStore.getState;
    const exec = useExecutionStore.getState;

    const join = () => socket.emit('subscribe', { workflowId });
    socket.on('connect', join);

    socket.on('execution:started', (e: WsEvent) => {
      exec().startRun(e.executionId);
      const total = (e.payload as { totalNodes?: number })?.totalNodes;
      exec().addLog({
        kind: 'event',
        level: 'info',
        message: `Execution started${total ? ` — ${total} node(s)` : ''}`,
      });
    });

    socket.on('execution:node:started', (e: WsEvent) => {
      const p = e.payload as { nodeId: string; nodeName?: string };
      editor().setNodeStatus(p.nodeId, 'running');
      exec().setNodeResult({ nodeId: p.nodeId, nodeName: p.nodeName, status: 'running' });
      exec().addLog({
        kind: 'event',
        level: 'info',
        nodeId: p.nodeId,
        nodeName: p.nodeName,
        message: `▶ ${p.nodeName ?? p.nodeId} running…`,
      });
    });

    socket.on('execution:node:finished', (e: WsEvent) => {
      const p = e.payload as {
        nodeId: string;
        nodeName?: string;
        status: 'success' | 'failed';
        durationMs?: number;
        input?: unknown;
        output?: unknown;
        error?: { message?: string };
      };
      editor().setNodeStatus(p.nodeId, p.status === 'success' ? 'success' : 'failed');
      exec().setNodeResult({
        nodeId: p.nodeId,
        nodeName: p.nodeName,
        status: p.status,
        input: p.input,
        output: p.output,
        error: p.error,
        durationMs: p.durationMs,
      });
      exec().addLog({
        kind: 'event',
        level: p.status === 'success' ? 'success' : 'error',
        nodeId: p.nodeId,
        nodeName: p.nodeName,
        message:
          p.status === 'success'
            ? `✓ ${p.nodeName ?? p.nodeId} (${p.durationMs ?? 0}ms)`
            : `✗ ${p.nodeName ?? p.nodeId} failed: ${p.error?.message ?? 'error'}`,
      });
    });

    socket.on('execution:log', (e: WsEvent) => {
      const p = e.payload as { nodeId?: string; message: string; level?: string };
      const lvl = p.level === 'error' ? 'error' : p.level === 'warn' ? 'warn' : 'info';
      exec().addLog({ kind: 'log', level: lvl, nodeId: p.nodeId, message: p.message });
    });

    socket.on('execution:finished', (e: WsEvent) => {
      const p = e.payload as { durationMs?: number; output?: unknown };
      exec().finishRun('success', p?.output);
      exec().addLog({
        kind: 'event',
        level: 'success',
        message: `● Execution finished (${p?.durationMs ?? 0}ms)`,
      });
    });

    socket.on('execution:error', (e: WsEvent) => {
      const p = e.payload as { error?: { message?: string } };
      exec().finishRun('failed');
      exec().addLog({
        kind: 'event',
        level: 'error',
        message: `● Execution failed: ${p?.error?.message ?? 'unknown error'}`,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [workflowId]);
}
