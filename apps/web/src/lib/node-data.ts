import type { NodeCategory, NodeDefinition, NodePortDefinition } from '@m9m/shared-types';

// ── Canvas node data ───────────────────────────────────────────
// This is the `data` payload carried by every React Flow node on the canvas.
export interface M9MNodeData {
  label: string;
  type: string; // e.g. 'action.http'
  category: NodeCategory;
  icon?: string;
  color?: string;
  outputs?: NodePortDefinition[];
  config?: Record<string, unknown>;
  status?: 'idle' | 'running' | 'success' | 'failed';
  [key: string]: unknown;
}

export const CATEGORY_COLORS: Record<NodeCategory, string> = {
  trigger: '#16a34a',
  action: '#2563eb',
  transform: '#7c3aed',
  logic: '#d97706',
  code: '#0f172a',
};

export const CATEGORY_LABELS: Record<NodeCategory, string> = {
  trigger: 'Triggers',
  action: 'Actions',
  transform: 'Transform',
  logic: 'Logic',
  code: 'Code',
};

/** Build the default config object from a node definition's property defaults. */
export function defaultConfig(def: NodeDefinition): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  for (const prop of def.properties) {
    if (prop.default !== undefined) config[prop.name] = prop.default;
  }
  return config;
}

/** Turn a node definition into the canvas `data` payload. */
export function toNodeData(def: NodeDefinition): M9MNodeData {
  return {
    label: def.name,
    type: def.type,
    category: def.category,
    icon: def.icon,
    color: def.color ?? CATEGORY_COLORS[def.category],
    outputs: def.outputs?.length ? def.outputs : [{ name: 'main', type: 'main' }],
    config: defaultConfig(def),
    status: 'idle',
  };
}
