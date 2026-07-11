import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Play, Save, ArrowLeft } from 'lucide-react';
import type { Node, Edge } from '@xyflow/react';
import { WorkflowCanvas } from '../canvas/WorkflowCanvas';
import { NodePalette } from '../panels/NodePalette';
import { NodeInspector } from '../panels/NodeInspector';
import { LogsPanel } from '../panels/LogsPanel';
import { useEditorStore } from '../../store/workflow-editor.store';
import { useExecutionStore } from '../../store/execution.store';
import { useExecutionSocket } from '../../hooks/useExecutionSocket';
import { useNodeDefinitions } from '../../hooks/useNodeDefinitions';
import { toNodeData, CATEGORY_COLORS, type M9MNodeData } from '../../lib/node-data';
import { apiClient } from '../../api/client';
import type { WorkflowDefinition, WorkflowNode, WorkflowEdge } from '@m9m/shared-types';

export function WorkflowEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { setNodes, setEdges, isDirty, markClean } = useEditorStore();
  const { byType } = useNodeDefinitions();
  const [nameDraft, setNameDraft] = useState('');

  // Stream live execution events (node statuses + logs) for this workflow.
  useExecutionSocket(id);

  const { data: workflow } = useQuery<WorkflowDefinition>({
    queryKey: ['workflow', id],
    queryFn: () => apiClient.get<WorkflowDefinition>(`/workflows/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  // Keep the editable title in sync with the loaded workflow name.
  useEffect(() => {
    if (workflow) setNameDraft(workflow.name);
  }, [workflow?.name]);

  const renameMutation = useMutation({
    mutationFn: (name: string) => apiClient.put(`/workflows/${id}`, { name }).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workflow', id] });
      void qc.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  const commitRename = () => {
    const name = nameDraft.trim();
    if (name && workflow && name !== workflow.name) renameMutation.mutate(name);
    else if (workflow) setNameDraft(workflow.name);
  };

  // Load workflow into canvas — re-run when definitions arrive so nodes get icons/outputs.
  useEffect(() => {
    if (!workflow) return;

    setNodes(
      (workflow.nodes ?? []).map((n): Node => {
        const def = byType.get(n.type);
        const base: M9MNodeData = def
          ? toNodeData(def)
          : { label: n.name, type: n.type, category: 'action', color: CATEGORY_COLORS.action };
        return {
          id: n.id,
          type: 'm9mNode',
          position: n.position,
          data: {
            ...base,
            label: n.name,
            config: { ...(base.config ?? {}), ...(n.config ?? {}) },
          } as unknown as Record<string, unknown>,
        };
      }),
    );
    setEdges(
      (workflow.edges ?? []).map(
        (e): Edge => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
        }),
      ),
    );
    markClean();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflow, byType]);

  const saveMutation = useMutation({
    mutationFn: (data: Partial<WorkflowDefinition>) =>
      apiClient.put(`/workflows/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      markClean();
      void qc.invalidateQueries({ queryKey: ['workflow', id] });
    },
  });

  const executeMutation = useMutation({
    mutationFn: () => apiClient.post(`/workflows/${id}/execute`).then((r) => r.data),
    onError: () => {
      const exec = useExecutionStore.getState();
      exec.addLog({ kind: 'event', level: 'error', message: 'Failed to start execution.' });
      exec.finishRun('failed');
    },
  });

  const handleRun = () => {
    // Reset node visuals, clear logs, open the panel, then trigger the run.
    useEditorStore.getState().resetNodeStatuses();
    useExecutionStore.getState().beginRun();
    executeMutation.mutate();
  };

  const handleSave = () => {
    const { nodes, edges } = useEditorStore.getState();
    const wfNodes: WorkflowNode[] = nodes.map((n) => {
      const d = n.data as M9MNodeData;
      return {
        id: n.id,
        type: d.type,
        name: d.label,
        position: n.position,
        config: d.config ?? {},
      };
    });
    const wfEdges: WorkflowEdge[] = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
    }));
    saveMutation.mutate({ nodes: wfNodes, edges: wfEdges });
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Toolbar */}
      <header className="h-14 bg-white border-b border-gray-200 flex items-center px-4 gap-3 flex-shrink-0">
        <button
          onClick={() => navigate('/')}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape' && workflow) {
                setNameDraft(workflow.name);
                e.currentTarget.blur();
              }
            }}
            placeholder="Workflow name"
            title="Rename workflow"
            className="text-sm font-semibold text-gray-800 bg-transparent rounded px-1.5 py-1 max-w-xs
              border border-transparent hover:border-gray-200 focus:border-blue-400 focus:outline-none transition"
          />
          {isDirty && <span className="text-xs text-orange-400 flex-shrink-0">● unsaved</span>}
        </div>
        <button
          onClick={handleRun}
          disabled={executeMutation.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg
            hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <Play size={14} />
          {executeMutation.isPending ? 'Running…' : 'Run'}
        </button>
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending || !isDirty}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg
            hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <Save size={14} />
          Save
        </button>
      </header>

      {/* Editor body */}
      <div className="flex-1 flex overflow-hidden">
        <NodePalette />
        <div className="flex-1 relative">
          <WorkflowCanvas />
        </div>
        <NodeInspector />
      </div>

      {/* Live execution logs (bottom drawer) */}
      <LogsPanel />
    </div>
  );
}
