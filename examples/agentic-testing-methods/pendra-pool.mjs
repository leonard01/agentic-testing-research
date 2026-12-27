import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as wait } from 'node:timers/promises';
import { Worker } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

export const poolDirectory = join(homedir(), '.agentic-testing-local', 'pendra');
const roles = new Set(['subject', 'tester', 'tester-b', 'independent', 'reviewer', 'reconciler',
  'challenger', 'solver', 'witness', 'support', 'opposition', 'adjudicator', 'result-reviewer', 'result-reliability-reviewer',
  'batch-reviewer-blind', 'batch-reviewer-evidence', 'probe']);
const stops = new Set(['final-response', 'invalid-json', 'output-limit', 'length', 'timeout',
  'provider-error', 'invalid-provider-response', 'content_filter', 'stopped', 'tool_calls']);
const count = x => Number.isSafeInteger(x) && x >= 0 ? x : null;

// All checkouts, UI and CLI processes under the same OS account share this ledger.
// Only bounded metadata crosses the storage boundary. Never store the request or reply.
export function openLedger(directory = poolDirectory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, 'calls.sqlite'));
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY, pid INTEGER, cohort TEXT, role TEXT, capacity INTEGER,
      queued INTEGER, started INTEGER, ended INTEGER, state TEXT, details TEXT
    );
    CREATE INDEX IF NOT EXISTS active_attempts ON attempts(state);`);
  // Upgrade existing ledgers without resetting outstanding reservations.
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('PRAGMA table_info(attempts)').all().some(c => c.name === 'interactive')) {
      db.exec('ALTER TABLE attempts ADD COLUMN interactive INTEGER NOT NULL DEFAULT 0');
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }
}

const queueLimit = 300000;

// Only queued work can lose its place. Crashed running owners still require reconciliation.
function nextWaiting(db) {
  const rows = db.prepare(`SELECT id,pid FROM attempts WHERE state='queued' AND queued>=?
    ORDER BY interactive DESC, queued, rowid`).all(Date.now() - queueLimit);
  for (const row of rows) {
    try {
      process.kill(row.pid, 0); // Existence check, no signal sent.
    } catch (error) {
      if (error.code === 'ESRCH') {
        db.prepare("UPDATE attempts SET state='cancelled', ended=? WHERE id=?").run(Date.now(),row.id);
        continue;
      }
    }
    return row.id;
  }
}

function reserve(db, id, capacity) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const active = db.prepare("SELECT capacity FROM attempts WHERE state IN ('running','unknown')").all();
    const available = active.length < capacity && active.every(row => row.capacity === 2) && nextWaiting(db) === id;
    if (available) db.prepare("UPDATE attempts SET started=?, state='running' WHERE id=?").run(Date.now(), id);
    db.exec('COMMIT');
    return available;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function isolated(href, method, input, options, signal) {
  return new Promise((resolveCall, reject) => {
    const worker = new Worker(new URL('./pendra-worker.mjs', import.meta.url), {
      workerData: { href, method, input, options }, execArgv: [], stdout: true, stderr: true,
    });
    worker.stdout.resume();
    worker.stderr.resume();
    let message, started, kill;
    const cancel = () => {
      worker.postMessage('abort');
      kill = setTimeout(() => worker.terminate(), 3000);
    };
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    worker.on('message', m => {
      if (m.ready) started = Date.now();
      else message = m;
    });
    worker.on('error', () => { message = { failed: true }; });
    worker.once('exit', () => {
      clearTimeout(kill);
      signal.removeEventListener('abort', cancel);
      if (!message || message.failed) reject(new Error('Isolated live adapter failed.'));
      else resolveCall({ result: message.result, started });
    });
  });
}

function measure(result, method, started) {
  const single = method === 'complete';
  const entries = single ? [{ usage: result?.usage, stop: result ? 'final-response' : 'stopped' }]
    : Array.isArray(result?.entries) ? result.entries : [];
  const dispatched = single ? 1 : count(result?.dispatched);
  const calls = entries.map(e => {
    const u = e?.usage;
    const known = [u?.input, u?.output, u?.total].every(n => count(n) !== null)
      && u.input + u.output === u.total;
    const reasoning = known && count(u.reasoning) !== null && u.reasoning <= u.output ? u.reasoning : null;
    return { stop: stops.has(e?.stop) ? e.stop : 'other', http: count(e?.httpStatus),
      budgetNotice: e?.noticeCode === 'reasoning_budget_reached',
      input: known ? u.input : null, output: known ? u.output : null,
      reasoning, response: reasoning === null ? null : u.output - reasoning,
      total: known ? u.total : null };
  });
  const unknown = dispatched === null || dispatched > entries.length || (dispatched > 0 &&
    calls.some(e => ['provider-error', 'timeout', 'stopped', 'other'].includes(e.stop) && !e.http));
  return { started, dispatched, calls, unknown };
}

async function execute(config, method, input, { signal, role, ...options }) {
  const { directory, href, capacity, cohort, interactive } = config;
  const db = openLedger(directory);
  const id = randomUUID();
  const queued = Date.now();
  let state = 'cancelled', details = null, ended;
  // Profile deadlines start at dispatch. Caller-provided cancellation still applies in the queue.
  const waiting = AbortSignal.timeout(queueLimit);
  const queueSignal = signal ? AbortSignal.any([waiting, signal]) : waiting;
  try {
    db.prepare(`INSERT INTO attempts(id,pid,cohort,role,capacity,queued,state,interactive)
      VALUES(?,?,?,?,?,?,'queued',?)`).run(id, process.pid, cohort, roles.has(role) ? role : method, capacity, queued, Number(interactive));
    while (true) {
      queueSignal.throwIfAborted();
      if (reserve(db, id, capacity)) break;
      await wait(50, undefined, { signal: queueSignal });
    }
    state = 'unknown';
    const deadline = AbortSignal.timeout(options.timeoutMs ?? 300000);
    const stop = signal ? AbortSignal.any([signal, deadline]) : deadline;
    const { result, started } = await isolated(href, method, input, options, stop);
    details = measure(result, method, started);
    if (stop.aborted && details.dispatched !== 0 && !details.calls.every(c => c.http)) details.unknown = true;
    state = details.unknown ? 'unknown' : 'finished';
    if (method === 'run' && result) {
      ended = Date.now();
      const { started } = db.prepare('SELECT started FROM attempts WHERE id=?').get(id);
      result.queueMs = started - queued;
      result.interval = { queued, started, ended };
      result.attemptId = id;
      result.outcomeUnknown = details.unknown;
    }
    return result;
  } finally {
    try {
      db.prepare('UPDATE attempts SET state=?, ended=?, details=? WHERE id=?')
        .run(state, ended ?? Date.now(), JSON.stringify(details), id);
      if (state === 'unknown') console.error('Pendra outcome unknown. Reconcile before releasing slot:', id);
    } finally {
      db.close();
    }
  }
}

// A trusted adapter's compare method owns one slot for its serial, bounded legacy pair.
// Individual profile, review and tool calls use run or complete, one completion per invocation.
export async function loadLiveAdapter(path, { directory = poolDirectory, interactive = false,
  capacity = Number(process.env.PENDRA_CONCURRENCY ?? 2), cohort = process.env.PENDRA_COHORT ?? randomUUID() } = {}) {
  if (![1, 2].includes(capacity)) throw new Error('PENDRA_CONCURRENCY must be 1 or 2.');
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(cohort)) throw new Error('Use a UUID for PENDRA_COHORT.');
  const href = path instanceof URL ? path.href : pathToFileURL(resolve(path)).href;
  const adapter = (await import(href)).default;
  const wrapped = { ...adapter, capacity, cohort, managedPendra: true };
  for (const method of ['run', 'compare', 'complete']) {
    if (typeof adapter?.[method] === 'function') {
      wrapped[method] = (input, options) => execute({ directory, href, capacity, cohort, interactive }, method, input, options);
    }
  }
  for (const method of ['preview', 'saveBlindSpotRun']) {
    if (typeof adapter?.[method] === 'function') wrapped[method] = adapter[method].bind(adapter);
  }
  return wrapped;
}
