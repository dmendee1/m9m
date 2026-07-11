import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';

interface Theme {
  key: string;
  string: string;
  number: string;
  boolean: string;
  null: string;
  punct: string;
  hover: string;
}

const LIGHT: Theme = {
  key: 'text-indigo-700',
  string: 'text-green-700',
  number: 'text-amber-700',
  boolean: 'text-purple-700',
  null: 'text-gray-400',
  punct: 'text-gray-400',
  hover: 'hover:bg-gray-100',
};

const DARK: Theme = {
  key: 'text-indigo-300',
  string: 'text-green-300',
  number: 'text-amber-300',
  boolean: 'text-purple-300',
  null: 'text-gray-500',
  punct: 'text-gray-500',
  hover: 'hover:bg-white/5',
};

function kind(v: unknown): 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v as 'object' | 'string' | 'number' | 'boolean';
}

function Primitive({ value, theme }: { value: unknown; theme: Theme }) {
  const k = kind(value);
  if (k === 'string') return <span className={theme.string}>"{String(value)}"</span>;
  if (k === 'number') return <span className={theme.number}>{String(value)}</span>;
  if (k === 'boolean') return <span className={theme.boolean}>{String(value)}</span>;
  return <span className={theme.null}>{value === undefined ? 'undefined' : 'null'}</span>;
}

interface NodeProps {
  name?: string | number;
  value: unknown;
  depth: number;
  theme: Theme;
  defaultExpandedDepth: number;
}

function TreeNode({ name, value, depth, theme, defaultExpandedDepth }: NodeProps) {
  const k = kind(value);
  const isBranch = k === 'object' || k === 'array';
  const [open, setOpen] = useState(depth < defaultExpandedDepth);

  const label =
    name !== undefined ? <span className={theme.key}>{name}</span> : null;

  if (!isBranch) {
    return (
      <div className="flex gap-1 pl-4" style={{ paddingLeft: depth * 12 + 16 }}>
        {label && (
          <>
            {label}
            <span className={theme.punct}>:</span>
          </>
        )}
        <Primitive value={value} theme={theme} />
      </div>
    );
  }

  const entries =
    k === 'array'
      ? (value as unknown[]).map((v, i) => [i, v] as const)
      : Object.entries(value as Record<string, unknown>);
  const count = entries.length;
  const bracket = k === 'array' ? ['[', ']'] : ['{', '}'];
  const summary = k === 'array' ? `${count} item${count === 1 ? '' : 's'}` : `${count} key${count === 1 ? '' : 's'}`;

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{ paddingLeft: depth * 12 + 2 }}
        className={clsx('flex items-center gap-1 w-full text-left rounded pr-2', theme.hover)}
      >
        <ChevronRight
          size={12}
          className={clsx('flex-shrink-0 transition-transform', theme.punct, open && 'rotate-90')}
        />
        {label && (
          <>
            {label}
            <span className={theme.punct}>:</span>
          </>
        )}
        <span className={theme.punct}>{bracket[0]}</span>
        {!open && <span className={theme.punct}>{summary}{bracket[1]}</span>}
      </button>

      {open && (
        <>
          {entries.map(([childKey, childVal]) => (
            <TreeNode
              key={String(childKey)}
              name={childKey}
              value={childVal}
              depth={depth + 1}
              theme={theme}
              defaultExpandedDepth={defaultExpandedDepth}
            />
          ))}
          <div className={theme.punct} style={{ paddingLeft: depth * 12 + 16 }}>
            {bracket[1]}
          </div>
        </>
      )}
    </div>
  );
}

interface JsonTreeProps {
  data: unknown;
  dark?: boolean;
  /** Nesting levels expanded by default (0 = root collapsed). */
  defaultExpandedDepth?: number;
  empty?: string;
}

/** Collapsible, navigable JSON viewer — click any object/array to expand or collapse it. */
export function JsonTree({ data, dark = false, defaultExpandedDepth = 1, empty = 'No data' }: JsonTreeProps) {
  const theme = dark ? DARK : LIGHT;

  if (data === undefined || data === null) {
    return <p className={clsx('text-xs italic', dark ? 'text-gray-500' : 'text-gray-400')}>{empty}</p>;
  }

  // Primitives render plainly without a tree.
  if (kind(data) !== 'object' && kind(data) !== 'array') {
    return (
      <div className="font-mono text-[11px]">
        <Primitive value={data} theme={theme} />
      </div>
    );
  }

  return (
    <div className="font-mono text-[11px] leading-relaxed">
      <TreeNode value={data} depth={0} theme={theme} defaultExpandedDepth={defaultExpandedDepth} />
    </div>
  );
}
