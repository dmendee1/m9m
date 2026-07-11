import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { clsx } from 'clsx';
import { nodeIcon } from '../../lib/node-icons';
import { CATEGORY_COLORS, type M9MNodeData } from '../../lib/node-data';
import type { NodePortDefinition } from '@m9m/shared-types';

const DEFAULT_OUTPUTS: NodePortDefinition[] = [{ name: 'main', type: 'main' }];

const STATUS_RING: Record<NonNullable<M9MNodeData['status']>, string> = {
  idle: '',
  running: 'ring-2 ring-blue-400 ring-offset-2 animate-pulse',
  success: 'ring-2 ring-green-500 ring-offset-2',
  failed: 'ring-2 ring-red-500 ring-offset-2',
};

/** Short, human-readable summary of the node's main config value. */
function configSummary(data: M9MNodeData): string | null {
  const cfg = data.config ?? {};
  if (typeof cfg.url === 'string' && cfg.url) {
    const method = typeof cfg.method === 'string' ? cfg.method : 'GET';
    return `${method} ${cfg.url}`;
  }
  if (typeof cfg.operator === 'string') {
    return `${cfg.value1 ?? '?'} ${cfg.operator} ${cfg.value2 ?? ''}`.trim();
  }
  return null;
}

export const M9MNode = memo(({ data, selected }: NodeProps) => {
  const nodeData = data as M9MNodeData;
  const color = nodeData.color ?? CATEGORY_COLORS[nodeData.category] ?? '#64748b';
  const statusRing = STATUS_RING[nodeData.status ?? 'idle'];
  const Icon = nodeIcon(nodeData.icon);
  const outputs = nodeData.outputs?.length ? nodeData.outputs : DEFAULT_OUTPUTS;
  const summary = configSummary(nodeData);
  const multiOut = outputs.length > 1;

  return (
    <div
      className={clsx(
        'bg-white border rounded-xl min-w-[180px] max-w-[240px] shadow-sm transition-all',
        selected ? 'border-blue-500 shadow-md' : 'border-gray-200 hover:border-gray-300',
        statusRing,
      )}
    >
      {/* Input handle */}
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !border-2 !border-white"
        style={{ background: color }}
      />

      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${color}1a`, color }}
        >
          <Icon size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-gray-800 leading-tight truncate">
            {nodeData.label}
          </div>
          {summary ? (
            <div className="text-[10px] text-gray-400 mt-0.5 truncate font-mono">{summary}</div>
          ) : (
            <div className="text-[10px] text-gray-400 mt-0.5 truncate">{nodeData.type}</div>
          )}
        </div>
      </div>

      {nodeData.status === 'running' && (
        <div className="mx-3 mb-2 h-0.5 bg-blue-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-500 animate-progress rounded-full" style={{ width: '60%' }} />
        </div>
      )}

      {/* Output handle(s) — labeled when there is more than one (e.g. condition true/false) */}
      {multiOut ? (
        <div className="relative" style={{ height: outputs.length * 18 + 4 }}>
          {outputs.map((out, i) => {
            const top = `${((i + 1) / (outputs.length + 1)) * 100}%`;
            return (
              <div key={out.name}>
                <span
                  className="absolute right-4 -translate-y-1/2 text-[9px] font-semibold text-gray-400 uppercase"
                  style={{ top }}
                >
                  {out.label ?? out.name}
                </span>
                <Handle
                  id={out.name}
                  type="source"
                  position={Position.Right}
                  className="!w-2.5 !h-2.5 !border-2 !border-white"
                  style={{ background: color, top }}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <Handle
          id={outputs[0].name}
          type="source"
          position={Position.Right}
          className="!w-2.5 !h-2.5 !border-2 !border-white"
          style={{ background: color }}
        />
      )}
    </div>
  );
});

M9MNode.displayName = 'M9MNode';
