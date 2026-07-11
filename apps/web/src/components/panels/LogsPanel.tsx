import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import {
  Terminal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  Braces,
} from 'lucide-react';
import { useExecutionStore, type LogLevel, type NodeRunResult } from '../../store/execution.store';
import { JsonTree } from './JsonTree';

type Tab = 'logs' | 'variables';

const STATUS_DOT: Record<NodeRunResult['status'], string> = {
  running: 'bg-blue-400',
  success: 'bg-green-400',
  failed: 'bg-red-400',
};

const LEVEL_COLOR: Record<LogLevel, string> = {
  info: 'text-gray-300',
  warn: 'text-amber-400',
  error: 'text-red-400',
  success: 'text-green-400',
};

function fmtTime(ts: number): string {
  const d = new Date(ts);
  return (
    d.toLocaleTimeString('en-GB', { hour12: false }) +
    '.' +
    String(d.getMilliseconds()).padStart(3, '0')
  );
}

function fmtValue(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** Step-by-step navigator through each executed node's variables. */
function VariablesView({
  variables,
  finalOutput,
  isRunning,
}: {
  variables: NodeRunResult[];
  finalOutput: unknown;
  isRunning: boolean;
}) {
  const [step, setStep] = useState(0);

  // Follow the newest step as nodes execute.
  useEffect(() => {
    if (variables.length) setStep(variables.length - 1);
  }, [variables.length]);

  if (variables.length === 0) {
    return (
      <p className="text-gray-600">
        No variables yet. Run the workflow — each step's input and output appears here as
        navigable variables.
      </p>
    );
  }

  const idx = Math.min(step, variables.length - 1);
  const cur = variables[idx];

  return (
    <div>
      {/* Step navigator */}
      <div className="flex items-center gap-2 mb-2 sticky top-0 bg-[#0f172a] pb-1.5 z-10">
        <button
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={idx === 0}
          className="p-0.5 rounded hover:bg-white/10 disabled:opacity-30 text-gray-300"
        >
          <ChevronLeft size={14} />
        </button>
        <span className="text-gray-500">
          Step {idx + 1}/{variables.length}
        </span>
        <button
          onClick={() => setStep((s) => Math.min(variables.length - 1, s + 1))}
          disabled={idx === variables.length - 1}
          className="p-0.5 rounded hover:bg-white/10 disabled:opacity-30 text-gray-300"
        >
          <ChevronRight size={14} />
        </button>

        <span className={clsx('w-1.5 h-1.5 rounded-full ml-1', STATUS_DOT[cur.status])} />
        <span className="text-indigo-300 font-semibold truncate">{cur.nodeName ?? cur.nodeId}</span>
        {cur.durationMs !== undefined && <span className="text-gray-600">{cur.durationMs}ms</span>}
      </div>

      {/* Quick-jump chips for every step */}
      <div className="flex flex-wrap gap-1 mb-2.5">
        {variables.map((v, i) => (
          <button
            key={v.nodeId}
            onClick={() => setStep(i)}
            title={v.nodeName ?? v.nodeId}
            className={clsx(
              'flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] max-w-[120px]',
              i === idx ? 'bg-white/15 text-white' : 'bg-white/5 text-gray-400 hover:text-gray-200',
            )}
          >
            <span className={clsx('w-1.5 h-1.5 rounded-full flex-shrink-0', STATUS_DOT[v.status])} />
            <span className="truncate">{v.nodeName ?? v.nodeId}</span>
          </button>
        ))}
      </div>

      {/* Selected step's variables */}
      {cur.error && (
        <div className="mb-2">
          <div className="text-red-400 font-semibold mb-1">Error</div>
          <pre className="text-red-400 whitespace-pre-wrap break-words pl-3.5">
            {cur.error.message ?? fmtValue(cur.error)}
          </pre>
        </div>
      )}
      <div className="mb-2">
        <div className="text-gray-400 font-semibold mb-1">Input (request)</div>
        <JsonTree data={cur.input} dark defaultExpandedDepth={1} empty="No input data" />
      </div>
      <div>
        <div className="text-gray-400 font-semibold mb-1">Output (response)</div>
        <JsonTree data={cur.output} dark defaultExpandedDepth={1} empty="No output data" />
      </div>

      {!isRunning && finalOutput !== undefined && (
        <div className="mt-3 pt-2 border-t border-gray-800">
          <div className="text-green-400 font-semibold mb-1">● Final output (remaining)</div>
          <JsonTree data={finalOutput} dark defaultExpandedDepth={1} />
        </div>
      )}
    </div>
  );
}

export function LogsPanel() {
  const { open, isRunning, result, logs, nodeResults, finalOutput, toggleOpen, clear } =
    useExecutionStore();
  const [tab, setTab] = useState<Tab>('logs');
  const scrollRef = useRef<HTMLDivElement>(null);

  const variables = Object.values(nodeResults);

  // Auto-scroll the logs view to the newest line
  useEffect(() => {
    if (open && tab === 'logs' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, open, tab]);

  return (
    <div
      className={clsx(
        'flex flex-col bg-[#0f172a] border-t border-gray-800 flex-shrink-0 transition-all duration-200',
        open ? 'h-64' : 'h-9',
      )}
    >
      {/* Header / status bar */}
      <div className="h-9 flex items-center gap-2 px-3 text-xs text-gray-300 flex-shrink-0">
        <button onClick={toggleOpen} className="flex items-center gap-2 hover:text-white">
          <Terminal size={14} className="text-gray-400" />
          <span className="font-medium">Execution</span>
        </button>

        {/* Tabs */}
        <div className="flex items-center gap-1 ml-1">
          <button
            onClick={() => {
              setTab('logs');
              if (!open) toggleOpen();
            }}
            className={clsx(
              'px-2 py-0.5 rounded',
              tab === 'logs' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-gray-200',
            )}
          >
            Logs <span className="text-gray-500">({logs.length})</span>
          </button>
          <button
            onClick={() => {
              setTab('variables');
              if (!open) toggleOpen();
            }}
            className={clsx(
              'flex items-center gap-1 px-2 py-0.5 rounded',
              tab === 'variables' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-gray-200',
            )}
          >
            <Braces size={11} /> Variables <span className="text-gray-500">({variables.length})</span>
          </button>
        </div>

        {isRunning ? (
          <span className="flex items-center gap-1 text-blue-400">
            <Loader2 size={12} className="animate-spin" /> running…
          </span>
        ) : result === 'success' ? (
          <span className="flex items-center gap-1 text-green-400">
            <CheckCircle2 size={12} /> success
          </span>
        ) : result === 'failed' ? (
          <span className="flex items-center gap-1 text-red-400">
            <XCircle size={12} /> failed
          </span>
        ) : null}

        <span className="flex-1" />

        {(logs.length > 0 || variables.length > 0) && (
          <button
            onClick={clear}
            className="flex items-center gap-1 text-gray-500 hover:text-gray-300 px-1.5 py-0.5 rounded"
          >
            <Trash2 size={12} /> clear
          </button>
        )}
        <button onClick={toggleOpen} className="text-gray-400 hover:text-white">
          <ChevronDown size={14} className={clsx('transition-transform', open ? '' : 'rotate-180')} />
        </button>
      </div>

      {/* Body */}
      {open && (
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-relaxed"
        >
          {tab === 'logs' ? (
            logs.length === 0 ? (
              <p className="text-gray-600">No logs yet. Press “Run” to execute the workflow.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="flex gap-2 whitespace-pre-wrap">
                  <span className="text-gray-600 flex-shrink-0">{fmtTime(l.ts)}</span>
                  {l.nodeId && l.kind === 'log' && (
                    <span className="text-indigo-400 flex-shrink-0">[{l.nodeName ?? l.nodeId}]</span>
                  )}
                  <span className={LEVEL_COLOR[l.level]}>{l.message}</span>
                </div>
              ))
            )
          ) : (
            <VariablesView variables={variables} finalOutput={finalOutput} isRunning={isRunning} />
          )}
        </div>
      )}
    </div>
  );
}
