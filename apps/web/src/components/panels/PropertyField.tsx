import { useState } from 'react';
import type { NodePropertyDefinition } from '@m9m/shared-types';

interface Props {
  prop: NodePropertyDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
}

const inputClass =
  'w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-md bg-white ' +
  'focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition';

/** Pretty-print a JSON value for the textarea editors. */
function stringifyJson(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function JsonField({ prop, value, onChange }: Props) {
  const [text, setText] = useState(() => stringifyJson(value));
  const [error, setError] = useState<string | null>(null);

  const commit = (raw: string) => {
    setText(raw);
    if (raw.trim() === '') {
      setError(null);
      onChange(undefined);
      return;
    }
    try {
      onChange(JSON.parse(raw));
      setError(null);
    } catch {
      // Keep the raw text so the user can keep typing; flag invalid JSON.
      setError('Invalid JSON');
    }
  };

  return (
    <>
      <textarea
        value={text}
        onChange={(e) => commit(e.target.value)}
        placeholder={prop.placeholder ?? '{ }'}
        spellCheck={false}
        rows={5}
        className={`${inputClass} font-mono text-xs resize-y ${error ? 'border-red-400' : ''}`}
      />
      {error && <p className="text-[11px] text-red-500 mt-1">{error}</p>}
    </>
  );
}

export function PropertyField({ prop, value, onChange }: Props) {
  switch (prop.type) {
    case 'options':
      return (
        <select
          value={(value as string) ?? (prop.default as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        >
          {prop.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.name}
            </option>
          ))}
        </select>
      );

    case 'multiOptions': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (v: string) =>
        onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
      return (
        <div className="space-y-1.5">
          {prop.options?.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={selected.includes(o.value)}
                onChange={() => toggle(o.value)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              {o.name}
            </label>
          ))}
        </div>
      );
    }

    case 'boolean':
      return (
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          {value ? 'Enabled' : 'Disabled'}
        </label>
      );

    case 'number':
      return (
        <input
          type="number"
          value={value === undefined || value === null ? '' : Number(value)}
          placeholder={prop.placeholder}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
          className={inputClass}
        />
      );

    case 'json':
    case 'collection':
      return <JsonField prop={prop} value={value} onChange={onChange} />;

    case 'code':
      return (
        <textarea
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={prop.placeholder ?? '// JavaScript'}
          spellCheck={false}
          rows={8}
          className={`${inputClass} font-mono text-xs resize-y`}
        />
      );

    case 'string':
    default:
      return (
        <input
          type="text"
          value={(value as string) ?? ''}
          placeholder={prop.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      );
  }
}
