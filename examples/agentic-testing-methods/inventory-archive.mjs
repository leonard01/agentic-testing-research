import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { captureCall } from './tp4-pilot.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { fingerprint } from './review-evidence.mjs';
import { perCallLimit, profileOutputLimit, formatAssessment, formatRevision } from './profile-policy.mjs';
import { baselines } from './inventory-fixtures.mjs';
import { runBaseline } from './inventory-baseline.mjs';

export const formattedRoles = new Set(['tester','independent','reviewer','reconciler','challenger','result-reviewer']);
const read = url => JSON.parse(readFileSync(url, 'utf8'));
export const inventoryArchive = new URL('./inventory-captures.json', import.meta.url);
export const reviewArchive = new URL('./inventory-reviews.json', import.meta.url);
const schema = 'inventory-baseline@1';
const integer = n => Number.isSafeInteger(n) && n >= 0;

// Publish relative offsets only. A later promotion gets its own time origin.
export function batchIntervals() {
  const batch = randomUUID(), origin = Date.now();
  return ({interval}) => interval ? {interval:{batch, queued:interval.queued-origin,
    started:interval.started-origin, ended:interval.ended-origin}} : {};
}

export function validateInventoryCall(row, role, input, revision, outputLimit = profileOutputLimit) {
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

// One key per physical call. The solver is blind to the trace, so two
// controls may share it only for byte-equivalent public requests. RP1's
// blind step sees no TP verdict. Its diagnoses are always TP-specific.
export function callKey(f, role, arm) {
  return [role === 'solver' ? f.caseId : f.id, arm, role].filter(Boolean).join('-');
}

export async function inventorySession(fetchCall, { fixtures = baselines, reviews = true, parallel = false } = {}) {
  const calls = new Map();
  let failure;
  const runs = await runBaseline(async (fixture, role, request, arm) => {
    try {
      if (failure) throw failure;
      const key = callKey(fixture, role, arm);
      const input = formattedRoles.has(role) ? formatAssessment(request) : request;
      const prior = calls.get(key);
      const row = prior ?? await fetchCall({ fixture, key, role, request });
      assert.equal(row.key, key);
      validateInventoryCall(row, role, input, prior && role === 'solver' ? prior.revision : fixture.revision);
      calls.set(key, row);
      return { ...row, id: key, input, ...(prior && { reused: true, dispatched: 0 }) };
    } catch (error) {
      // RP1 wraps provider failures. Integrity failures must still abort replay.
      failure ??= error;
      throw error;
    }
  }, { fixtures, reviews, parallel });
  if (failure) throw failure;
  return { runs, calls: [...calls.values()] };
}

export function archiveOf(calls) {
  return { schema, fixtures: baselines.map(f => [f.id, f.revision]), calls,
    checksum: fingerprint(calls) };
}
export function attachReviews(testing, reviews) {
  assert.equal(reviews.schema, 'inventory-reviews@1');
  assert.equal(reviews.testingChecksum, testing.checksum, 'Reviews belong to a different baseline');
  assert.equal(testing.checksum, fingerprint(testing.calls), 'Changed Inventory recordings');
  assert.equal(reviews.checksum, fingerprint(reviews.calls), 'Changed RP1 recordings');
  const calls = [...testing.calls, ...reviews.calls];
  return { ...testing, calls, checksum: fingerprint(calls) };
}

// The testing-only record remains usable without the separate review release.
export async function replayInventory(archive, { reviews = true } = {}) {
  if (archive === undefined) {
    archive = read(inventoryArchive);
    if (reviews && existsSync(reviewArchive)) archive = attachReviews(archive, read(reviewArchive));
    else reviews = false;
  }
  assert.equal(archive.schema, schema);
  assert.deepEqual(archive.fixtures, baselines.map(f => [f.id, f.revision]));
  assert.equal(archive.checksum, fingerprint(archive.calls), 'Changed Inventory recording');
  const byKey = new Map(archive.calls.map(row => [row.key, row]));
  assert.equal(byKey.size, archive.calls.length, 'Duplicate call identity');
  const result = await inventorySession(({ key }) => {
    assert.ok(byKey.has(key), 'Missing call ' + key);
    return byKey.get(key);
  }, { reviews });
  assert.equal(result.calls.length, archive.calls.length, 'Unbound call');
  return result;
}

// This is the only live path for baseline collection. Exclusive markers
// prevent a restart from paying for an uncertain dispatch a second time.
export async function captureInventory(adapter, dir) {
  const captureInterval = batchIntervals();
  mkdirSync(dir, { recursive: true });
  const result = await inventorySession(async ({ fixture, key, role, request }) => {
    const path = new URL(key + '.json', dir);
    if (existsSync(path)) return read(path);
    writeFileSync(new URL(key + '.started', dir), new Date().toISOString(), { flag: 'wx' });
    const stage = await completion(adapter, { id: randomUUID(), role, input: request, timeoutMs: 300000 });
    const saved = { key, ...captureCall(stage), ...captureInterval(stage), settings: stage.settings ?? null, revision: fixture.revision };
    writeFileSync(path, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' });
    if (!stage.usable) throw new Error('Provider stopped at ' + key + ' · ' + stage.stop);
    return saved;
  }, { parallel: adapter.managedPendra && adapter.capacity === 2 });
  const archive = archiveOf(result.calls);
  await replayInventory(archive);
  writeFileSync(new URL('inventory-captures.json', dir), JSON.stringify(archive, null, 2) + '\n', { flag: 'wx' });
  return result;
}
