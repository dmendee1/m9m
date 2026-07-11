import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useEditorStore } from '../../store/workflow-editor.store';
import { useNodeDefinitions } from '../../hooks/useNodeDefinitions';
import { nodeIcon } from '../../lib/node-icons';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  toNodeData,
  type M9MNodeData,
} from '../../lib/node-data';
import type { NodeDefinition } from '@m9m/shared-types';

export function NodePalette() {
  const addNode = useEditorStore((s) => s.addNode);
  const { definitions } = useNodeDefinitions();
  const [search, setSearch] = useState('');

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? definitions.filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.type.toLowerCase().includes(q) ||
            n.description.toLowerCase().includes(q),
        )
      : definitions;
    return filtered.reduce<Record<string, NodeDefinition[]>>((acc, node) => {
      (acc[node.category] ??= []).push(node);
      return acc;
    }, {});
  }, [definitions, search]);

  const onDragStart = (e: React.DragEvent, node: NodeDefinition) => {
    e.dataTransfer.setData('application/m9m-node', JSON.stringify(node));
    e.dataTransfer.effectAllowed = 'move';
  };

  const onPaletteClick = (def: NodeDefinition) => {
    addNode({
      id: `${def.type}-${Date.now()}`,
      type: 'm9mNode',
      position: { x: 220 + Math.random() * 120, y: 160 + Math.random() * 160 },
      data: toNodeData(def) as unknown as M9MNodeData & Record<string, unknown>,
    });
  };

  return (
    <aside className="w-64 h-full bg-white border-r border-gray-200 overflow-hidden flex flex-col flex-shrink-0">
      <div className="px-4 py-3 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Nodes</h2>
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes…"
            className="w-full pl-8 pr-2 py-1.5 text-sm border border-gray-200 rounded-lg
              focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {Object.keys(grouped).length === 0 && (
          <p className="text-xs text-gray-400 text-center py-6">No nodes found</p>
        )}
        {Object.entries(grouped).map(([category, categoryNodes]) => (
          <div key={category}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              {CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? category}
            </p>
            <div className="space-y-1">
              {categoryNodes.map((node) => {
                const color = node.color ?? CATEGORY_COLORS[node.category];
                const Icon = nodeIcon(node.icon);
                return (
                  <div
                    key={node.type}
                    draggable
                    onDragStart={(e) => onDragStart(e, node)}
                    onClick={() => onPaletteClick(node)}
                    title={node.description}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm cursor-grab
                      hover:bg-gray-50 border border-transparent hover:border-gray-200 transition-all"
                  >
                    <div
                      className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${color}1a`, color }}
                    >
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-gray-700 font-medium leading-tight truncate">
                        {node.name}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">{node.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
