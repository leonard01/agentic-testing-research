import assert from 'node:assert/strict';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { createExecution, cases, expectedFor, scriptedSubject } from './scenarios.mjs';
import { evaluate } from './evaluate.mjs';

export const perCallLimit = 10_000;
export const maxOutputTokens = 512;
export const runDirectory = new URL('../../.agentic-testing-local/runs/', import.meta.url);
export const caseMenu = cases.map(({ id, days, cutoff, policyAvailable }) => ({
  id, days, cutoff, policyAvailable, expected: expectedFor({ id, days, cutoff, policyAvailable }).decision,
}));
const tools = [
  { name: 'read_order', description: 'Read the fictional order.', argument: 'id' },
  { name: 'read_policy', description: 'Read the policy referenced by the order.', argument: 'id' },
];

export function admitRequest(request) {
  const inputReservation = Buffer.byteLength(JSON.stringify(request), 'utf8') + 1024;
  if (inputReservation + maxOutputTokens > perCallLimit) {
    throw new Error('Estimated input plus output exceeds the 10,000-token per-call limit');
  }
  return { inputReservation, outputLimit: maxOutputTokens, perCallLimit };
}

function safeValue(value) {
  const secrets = /(?:bearer\s+[\w.~+/-]+|(?:sk|ghp|gho)[_-][\w-]{10,})/gi;
  if (typeof value === 'string') return value.replace(secrets, '[REDACTED]');
  if (Array.isArray(value)) return value.map(safeValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !/^(headers|authorization|proxy-authorization|api[_-]?key|cookie|set-cookie|secret|password)$/i.test(key))
      .map(([key, child]) => [key.replace(secrets, '[REDACTED]'), safeValue(child)]));
  }
  return value;
}

function usageFrom(raw) {
  const field = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
  return { input: field(raw?.input), output: field(raw?.output), total: field(raw?.total) };
}

export function stopForUsage(usage, limit = perCallLimit) {
  if (Object.values(usage).some((value) => value === null) || usage.input + usage.output !== usage.total) {
    return 'Adapter usage was missing or inconsistent';
  }
  if (usage.total > limit) return 'Adapter reported usage above the per-call limit';
  return null;
}

export function selectCases(ids) {
  assert(Array.isArray(ids) && ids.length > 0 && ids.length <= cases.length
    && ids.every((id) => typeof id === 'string') && new Set(ids).size === ids.length, 'Select distinct known cases');
  const selected = cases.filter(({ id }) => ids.includes(id));
  assert.equal(selected.length, ids.length, 'Unknown case ID');
  return selected;
}

export async function executeUiRun(id, mode, selected, publish, { adapter } = {}) {
  assert(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id), 'Invalid run ID');
  assert(['spoofed', 'live'].includes(mode), 'Invalid execution mode');
  assert(mode === 'spoofed' || typeof adapter?.complete === 'function', 'Live adapter is disabled');
  mkdirSync(runDirectory, { recursive: true });
  const leaf = new URL(`${id}.json`, runDirectory);
  const temp = new URL(`${id}.tmp`, runDirectory);
  const record = { id, mode, status: 'running', perCallLimit, startedUtc: new Date().toISOString(),
    maxAdapterCalls: mode === 'live' ? selected.length * 3 : 0, adapterCalls: 0, cases: [] };
  const checkpoint = () => {
    writeFileSync(temp, JSON.stringify(record, null, 2));
    renameSync(temp, leaf);
    publish(record);
  };
  checkpoint();
  const runSignal = AbortSignal.timeout(180000);
  let stop = null;
  for (const item of selected) {
    const { trace, steps } = createExecution(item);
    const expected = expectedFor(item);
    const row = { id: item.id, expected: expected.decision, trace, calls: [] };
    record.cases.push(row);
    if (stop) {
      row.stop = 'not-started';
    } else {
      let step = steps.next();
      while (!step.done) {
        const request = { messages: step.value, tools, maxOutputTokens };
        const entry = { request, response: null, usage: null };
        row.calls.push(entry);
        let response;
        try {
          if (mode === 'live') {
            try { entry.budget = admitRequest(request); } catch (error) {
              stop = error.message;
              throw error;
            }
            if (runSignal.aborted || record.adapterCalls >= record.maxAdapterCalls) {
              stop = 'Run deadline or adapter call limit reached';
              throw new Error(stop);
            }
            record.adapterCalls += 1;
            checkpoint();
            const signal = AbortSignal.any([runSignal, AbortSignal.timeout(40000)]);
            const raw = await adapter.complete(structuredClone(request), { signal, retries: 0 });
            entry.response = safeValue(raw);
            entry.usage = usageFrom(raw?.usage);
            stop = stopForUsage(entry.usage);
            if (signal.aborted) stop ??= 'Adapter deadline reached';
            response = entry.response;
          } else {
            response = scriptedSubject(request.messages);
            entry.response = response;
          }
        } catch {
          stop ??= 'Adapter call failed; the runner did not retry';
          row.stop = stop;
          break;
        }
        step = steps.next(response);
        checkpoint();
        if (stop) {
          row.stop = stop;
          break;
        }
      }
    }
    const result = evaluate(trace, expected);
    row.decision = result.decision;
    row.evidence = result.evidence;
    row.verdict = result.combined;
    row.observed = trace.turns.at(-1)?.response?.answer?.decision ?? null;
    checkpoint();
  }
  const usage = record.cases.flatMap(({ calls }) => calls).flatMap((call) => call.usage ? [call.usage] : []);
  const reported = usage.filter(({ total }) => total !== null);
  record.usage = { reportedCalls: reported.length, totalCalls: record.adapterCalls,
    total: reported.length ? reported.reduce((sum, item) => sum + item.total, 0) : null };
  record.status = stop ? 'stopped' : 'complete';
  if (stop) record.error = stop;
  record.finishedUtc = new Date().toISOString();
  checkpoint();
  return record;
}
