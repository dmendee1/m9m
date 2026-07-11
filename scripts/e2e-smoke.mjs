#!/usr/bin/env node
/**
 * m9m end-to-end smoke test
 * ---------------------------------------------------------------
 * Exercises the running stack: web (Vite), API (NestJS), and the
 * worker queue. Run AFTER `pnpm dev` is up and Docker (Postgres +
 * Redis) is running.
 *
 *   node scripts/e2e-smoke.mjs
 *
 * Env overrides:
 *   API_URL   (default http://localhost:3000/api/v1)
 *   WEB_URL   (default http://localhost:5173)
 */

const API = process.env.API_URL ?? 'http://localhost:3000/api/v1';
const WEB = process.env.WEB_URL ?? 'http://localhost:5173';

const G = '\x1b[32m', R = '\x1b[31m', Y = '\x1b[33m', D = '\x1b[2m', N = '\x1b[0m';
let pass = 0, fail = 0;

function ok(msg, extra = '')  { pass++; console.log(`${G}  ✓${N} ${msg} ${D}${extra}${N}`); }
function bad(msg, err = '')    { fail++; console.log(`${R}  ✗${N} ${msg}\n    ${R}${err}${N}`); }
function step(t)               { console.log(`\n${Y}▶ ${t}${N}`); }

async function req(method, path, { token, body, base = API } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, ok: res.ok, data };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`m9m e2e smoke test\n  API: ${API}\n  WEB: ${WEB}`);

  // ── 1. Connectivity ────────────────────────────────────────
  step('Connectivity');
  try {
    const web = await fetch(WEB, { method: 'GET' });
    web.ok ? ok('web reachable', `(${web.status})`) : bad('web reachable', `status ${web.status}`);
  } catch (e) { bad('web reachable', e.message); }

  try {
    // Unauthed call should answer (401/200), proving the API is listening
    const r = await req('GET', '/nodes');
    [200, 401].includes(r.status)
      ? ok('api listening', `(/nodes → ${r.status})`)
      : bad('api listening', `unexpected status ${r.status}`);
  } catch (e) {
    bad('api listening', e.message);
    console.log(`\n${R}API is not reachable — is \`pnpm dev\` running and Docker up?${N}`);
    return finish();
  }

  // ── 2. Auth: register + login ──────────────────────────────
  step('Auth');
  const email = `smoke_${Date.now()}@example.com`;
  const password = 'Sm0ke!test123';
  let token, workspaceId;

  {
    const r = await req('POST', '/auth/register', { body: { email, name: 'Smoke Test', password } });
    if (r.ok && r.data?.accessToken) {
      token = r.data.accessToken; workspaceId = r.data.workspaceId;
      ok('register', `userId=${r.data.userId?.slice(0, 8)}…`);
    } else bad('register', `status ${r.status}: ${JSON.stringify(r.data)}`);
  }
  {
    const r = await req('POST', '/auth/login', { body: { email, password } });
    r.ok && r.data?.accessToken ? (token = r.data.accessToken, ok('login'))
                                : bad('login', `status ${r.status}: ${JSON.stringify(r.data)}`);
  }
  if (!token) { console.log(`\n${R}No token — skipping authed checks${N}`); return finish(); }

  // ── 3. JWT guard ───────────────────────────────────────────
  step('Auth guard');
  {
    const r = await req('GET', '/workflows'); // no token
    r.status === 401 ? ok('rejects unauthenticated', '(401)')
                     : bad('rejects unauthenticated', `expected 401, got ${r.status}`);
  }

  // ── 4. Node registry ───────────────────────────────────────
  step('Node registry');
  {
    const r = await req('GET', '/nodes', { token });
    if (r.ok && Array.isArray(r.data)) {
      const types = r.data.map((n) => n.type ?? n.id ?? n.name).filter(Boolean);
      ok('GET /nodes', `${r.data.length} nodes: ${types.slice(0, 6).join(', ')}`);
    } else bad('GET /nodes', `status ${r.status}: ${JSON.stringify(r.data).slice(0, 120)}`);
  }

  // ── 5. Workflow CRUD ───────────────────────────────────────
  step('Workflow lifecycle');
  const wfBody = {
    name: 'Smoke Workflow',
    description: 'created by e2e-smoke',
    tags: ['smoke'],
    nodes: [
      { id: 'trigger', type: 'manual', position: { x: 0, y: 0 }, data: {} },
      { id: 'code1', type: 'code', position: { x: 240, y: 0 },
        data: { code: 'return { result: ($input?.value ?? 1) + 1 };' } },
    ],
    edges: [{ id: 'e1', source: 'trigger', target: 'code1' }],
  };
  let wfId;
  {
    const r = await req('POST', '/workflows', { token, body: wfBody });
    if (r.ok && r.data?.id) { wfId = r.data.id; ok('create workflow', `id=${wfId.slice(0, 8)}…`); }
    else bad('create workflow', `status ${r.status}: ${JSON.stringify(r.data).slice(0, 160)}`);
  }
  if (wfId) {
    {
      const r = await req('GET', '/workflows', { token });
      Array.isArray(r.data) && r.data.some((w) => w.id === wfId)
        ? ok('list contains workflow', `(${r.data.length} total)`)
        : bad('list contains workflow', `status ${r.status}`);
    }
    {
      const r = await req('GET', `/workflows/${wfId}`, { token });
      r.ok && r.data?.id === wfId ? ok('get workflow by id') : bad('get workflow by id', `status ${r.status}`);
    }
    {
      const r = await req('PATCH', `/workflows/${wfId}/activate`, { token });
      r.ok && r.data?.status === 'ACTIVE' ? ok('activate workflow') : bad('activate workflow', `status ${r.status}: ${JSON.stringify(r.data).slice(0,100)}`);
    }

    // ── 6. Execute (enqueues to worker) ──────────────────────
    step('Execution (queue → worker)');
    {
      const r = await req('POST', `/workflows/${wfId}/execute`, { token, body: { inputData: { value: 41 } } });
      r.ok ? ok('trigger manual execution', JSON.stringify(r.data).slice(0, 100)) : bad('trigger manual execution', `status ${r.status}: ${JSON.stringify(r.data).slice(0,120)}`);
    }
    {
      // Poll executions for up to ~8s to let the worker process it
      let found = null;
      for (let i = 0; i < 8; i++) {
        await sleep(1000);
        const r = await req('GET', `/workflows/${wfId}/executions`, { token });
        if (Array.isArray(r.data) && r.data.length) {
          found = r.data[0];
          if (['success', 'failed', 'timeout'].includes(String(found.status).toLowerCase())) break;
        }
      }
      if (found) {
        const s = String(found.status).toLowerCase();
        s === 'success' ? ok('execution completed', `status=${found.status}`)
                        : bad('execution completed', `final status=${found.status} (is the worker running?)`);
      } else bad('execution recorded', 'no execution rows appeared within 8s (worker not consuming queue?)');
    }

    // ── 7. Cleanup ───────────────────────────────────────────
    step('Cleanup');
    {
      const r = await req('DELETE', `/workflows/${wfId}`, { token });
      r.ok ? ok('delete workflow') : bad('delete workflow', `status ${r.status}`);
    }
  }

  finish();
}

function finish() {
  console.log(`\n${'─'.repeat(48)}`);
  const total = pass + fail;
  if (fail === 0) console.log(`${G}ALL PASSED${N}  ${pass}/${total}`);
  else            console.log(`${R}FAILED${N}  ${G}${pass} passed${N}, ${R}${fail} failed${N} / ${total}`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(`${R}fatal:${N}`, e); process.exit(1); });
