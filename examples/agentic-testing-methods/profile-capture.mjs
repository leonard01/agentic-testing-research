import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { perCallLimit, profileOutputLimit, formatRevision } from './profile-policy.mjs';
import { fingerprint } from './review-evidence.mjs';

export const formattedRoles = new Set(['tester','independent','reviewer','reconciler','challenger','result-reviewer']);

export function captureCall(stage) {
  const { role, input, formatRevision, usage, elapsedMs, dispatched, stop, usable, answer, reasoningLimitReached } = stage;
  return { role, inputKey: fingerprint(input), formatRevision, dispatched, elapsedMs, usage, stop,
    temperature: stage.settings?.temperature ?? null,
    ...(reasoningLimitReached ? { reasoningLimitReached } : {}), usable, answer: usable ? answer : null };
}

const integer = n => Number.isSafeInteger(n) && n >= 0;

// Publish relative offsets only. A later promotion gets its own time origin.
export function batchIntervals() {
  const batch = randomUUID(), origin = Date.now();
  return ({interval}) => interval ? {interval:{batch, queued:interval.queued-origin,
    started:interval.started-origin, ended:interval.ended-origin}} : {};
}

export function validateCapture(row, role, input, revision, outputLimit = profileOutputLimit) {
  assert.equal(row.role, role);
  assert.equal(row.revision, revision);
  assert.equal(row.inputKey, fingerprint(input), 'Changed assessment input');
  assert.equal(row.formatRevision, formattedRoles.has(role) ? formatRevision : undefined);
  const { usage, settings } = row;
  assert.ok(integer(row.elapsedMs) && [0, 1, null].includes(row.dispatched));
  if (row.interval) {
    const { batch, queued, started, ended } = row.interval;
    assert.ok(typeof batch === 'string' && /^[a-f0-9-]{36}$/.test(batch) &&
      [queued,started,ended].every(integer) && queued <= started && ended-started === row.elapsedMs);
  }
  assert.equal(row.usable, row.stop === 'final-response' && row.dispatched === 1 && row.answer !== null);
  if (row.usable) assert.ok(usage && settings?.model && settings.retries === 0
    && settings.perCallLimit === perCallLimit && settings.outputLimit === outputLimit);
  if (usage) {
    assert.ok([usage.input, usage.output, usage.total].every(integer) && usage.input + usage.output === usage.total);
    if (usage.reasoning != null) assert.ok(integer(usage.reasoning) && integer(usage.response)
      && usage.reasoning + usage.response === usage.output);
  }
}
