interface Props {
  value: unknown;
  /** Shown when value is undefined/null. */
  empty?: string;
}

function stringify(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** Read-only, syntax-light JSON/text viewer for execution data. */
export function JsonViewer({ value, empty = 'No data' }: Props) {
  if (value === undefined || value === null) {
    return <p className="text-xs text-gray-400 italic">{empty}</p>;
  }
  return (
    <pre className="text-[11px] leading-relaxed font-mono text-gray-700 bg-gray-50 border border-gray-200
      rounded-lg p-2.5 overflow-x-auto whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
      {stringify(value)}
    </pre>
  );
}
