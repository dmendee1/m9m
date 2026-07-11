import { useState } from 'react';
import { X, Trash2, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { useEditorStore } from '../../store/workflow-editor.store';
import { useExecutionStore } from '../../store/execution.store';
import { useNodeDefinitions } from '../../hooks/useNodeDefinitions';
import { nodeIcon } from '../../lib/node-icons';
import { CATEGORY_COLORS, type M9MNodeData } from '../../lib/node-data';
import { PropertyField } from './PropertyField';
import { JsonTree } from './JsonTree';

type Tab = 'params' | 'output';

export function NodeInspector() {
  const { byType } = useNodeDefinitions();
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const node = useEditorStore((s) => s.nodes.find((n) => n.id === s.selectedNodeId));
  const { selectNode, updateNodeConfig, updateNodeLabel, deleteNode } = useEditorStore();
  const runResult = useExecutionStore((s) => (selectedNodeId ? s.nodeResults[selectedNodeId] : undefined));
  const [tab, setTab] = useState<Tab>('params');

  if (!selectedNodeId || !node) return null;

  const data = node.data as M9MNodeData;
  const def = byType.get(data.type);
  const color = data.color ?? CATEGORY_COLORS[data.category] ?? '#64748b';
  const Icon = nodeIcon(data.icon);
  const config = data.config ?? {};

  const setField = (name: string, value: unknown) => {
    const next = { ...config };
    if (value === undefined) delete next[name];
    else next[name] = value;
    updateNodeConfig(node.id, next);
  };

  return (
    <aside className="w-[340px] h-full bg-white border-l border-gray-200 flex flex-col flex-shrink-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${color}1a`, color }}
        >
          <Icon size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <input
            value={data.label}
            onChange={(e) => updateNodeLabel(node.id, e.target.value)}
            className="w-full text-sm font-semibold text-gray-800 bg-transparent border-b border-transparent
              hover:border-gray-200 focus:border-blue-400 focus:outline-none transition pb-0.5"
          />
          <p className="text-[11px] text-gray-400 mt-0.5 truncate">{data.type}</p>
        </div>
        <button
          onClick={() => selectNode(null)}
          className="p-1 rounded-md hover:bg-gray-100 text-gray-400 flex-shrink-0"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-100 px-2">
        {(['params', 'output'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              'px-3 py-2 text-xs font-medium border-b-2 -mb-px transition ' +
              (tab === t
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-400 hover:text-gray-600')
            }
          >
            {t === 'params' ? 'Parameters' : 'Output'}
            {t === 'output' && runResult && (
              <span className="ml-1.5 inline-flex align-middle">
                {runResult.status === 'running' ? (
                  <Loader2 size={11} className="animate-spin text-blue-400" />
                ) : runResult.status === 'success' ? (
                  <CheckCircle2 size={11} className="text-green-500" />
                ) : (
                  <XCircle size={11} className="text-red-500" />
                )}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {tab === 'params' ? (
          <>
            {def?.description && (
              <p className="text-xs text-gray-500 leading-relaxed">{def.description}</p>
            )}

            {!def ? (
              <p className="text-sm text-gray-400">Loading node definition…</p>
            ) : def.properties.length === 0 ? (
              <p className="text-sm text-gray-400">This node has no parameters.</p>
            ) : (
              def.properties.map((prop) => (
                <div key={prop.name}>
                  <label className="flex items-center gap-1 text-xs font-medium text-gray-700 mb-1.5">
                    {prop.label}
                    {prop.required && <span className="text-red-500">*</span>}
                  </label>
                  <PropertyField
                    prop={prop}
                    value={config[prop.name]}
                    onChange={(v) => setField(prop.name, v)}
                  />
                  {prop.description && (
                    <p className="text-[11px] text-gray-400 mt-1">{prop.description}</p>
                  )}
                </div>
              ))
            )}

            {def && def.properties.length > 0 && (
              <p className="text-[11px] text-gray-400 pt-1 border-t border-gray-100">
                Tip: use expressions like{' '}
                <code className="bg-gray-100 px-1 rounded">{'{{ $input.field }}'}</code> to
                reference data from previous nodes.
              </p>
            )}
          </>
        ) : (
          /* Output tab — execution input/output from the latest run */
          <>
            {!runResult ? (
              <p className="text-sm text-gray-400">
                Run the workflow to see this node's input and output here.
              </p>
            ) : (
              <>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={
                      'px-2 py-0.5 rounded-full font-medium ' +
                      (runResult.status === 'success'
                        ? 'bg-green-100 text-green-700'
                        : runResult.status === 'failed'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-blue-100 text-blue-700')
                    }
                  >
                    {runResult.status}
                  </span>
                  {runResult.durationMs !== undefined && (
                    <span className="text-gray-400">{runResult.durationMs} ms</span>
                  )}
                </div>

                {runResult.error && (
                  <div>
                    <h4 className="text-xs font-semibold text-red-600 mb-1.5">Error</h4>
                    <JsonTree data={runResult.error.message ?? runResult.error} defaultExpandedDepth={2} />
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold text-gray-700 mb-1.5">Input (request)</h4>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 overflow-x-auto max-h-60 overflow-y-auto">
                    <JsonTree data={runResult.input} defaultExpandedDepth={2} empty="No input data" />
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-gray-700 mb-1.5">Output (response)</h4>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 overflow-x-auto max-h-60 overflow-y-auto">
                    <JsonTree data={runResult.output} defaultExpandedDepth={2} empty="No output data" />
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-gray-100">
        <button
          onClick={() => deleteNode(node.id)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50
            rounded-lg transition w-full justify-center"
        >
          <Trash2 size={14} />
          Delete node
        </button>
      </div>
    </aside>
  );
}
