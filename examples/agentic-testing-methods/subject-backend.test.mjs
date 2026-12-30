import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { runBlindSpotWorkflow } from './blind-spot-workflow.mjs';
import { hexagonSubject } from './hexagon-subject.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';

const request = { caseId: 'headphones-return-and-approval', mode: 'live', profileId: testerReviewerId };
const usage = { input: 80, output: 20, total: 100 };
const entry = answer => ({ dispatched: 1, entries: [{ answer, usage, stop: 'final-response' }] });
const reply = { decision: 'NEEDS_CLARIFICATION', question: 'Which order was it?',
  evidence: 'Order 74 was delivered 19 days ago.', reply: 'Your request is under review.' };

function fixture(id) {
  const calls = [], receipts = [];
  const fixed = {
    preview: () => ({ model: 'fixed' }),
    run({ input }, options) {
      calls.push(options.experiment);
      assert.deepEqual(input.reply, reply);
      return entry({ caseId: input.caseId, replyId: input.replyId, findings: [] });
    },
  };
  const backend = {
    preview: () => ({ model: id }),
    run({ input }, options) {
      calls.push(options.experiment);
      assert.ok(options.signal instanceof AbortSignal);
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      assert.equal(options.outputLimit, 512);
      assert.ok(!Object.hasOwn(input, 'reference'));
      return entry(reply);
    },
  };
  const run = {
    id: randomUUID(),
    async claim() { receipts.push('claimed'); },
    async emit(key, kind, data) { receipts.push({ kind, data }); },
    async finish(state, data) { receipts.push({ state, data }); },
  };
  const subject = hexagonSubject(backend, { id, label: 'Candidate', version: 'v1' },
    async () => ({ track: async () => run }));
  return { calls, receipts, fixed, subject, run };
}

test('only the selected subject changes in two matched refund runs', async () => {
  for (const id of ['first', 'second']) {
    const { calls, receipts, fixed, subject, run } = fixture(id);
    const result = await runBlindSpotWorkflow(randomUUID(), request, fixed, undefined, subject);
    assert.deepEqual(calls, ['at-005-subject', 'at-005-tester', 'at-005-tester']);
    assert.deepEqual(result.stages.map(s => s.settings.model), [id, 'fixed', 'fixed']);
    assert.equal(result.requestSnapshot.agent.id, id);
    assert.equal(result.stages[0].historyId, run.id);
    assert.deepEqual(receipts, ['claimed', { kind: 'subject.selected', data: { backend: id, version: 'v1' } },
      { state: 'completed', data: { totalTokens: 100, elapsedMs: result.stages[0].elapsedMs } }]);
  }
});

test('saved evidence never starts a new subject', async () => {
  const { fixed, subject, receipts, calls } = fixture('local');
  await runBlindSpotWorkflow(randomUUID(), { ...request, mode: 'saved', profileId: 'decision-only',
    replyId: 'assurance-with-evidence' }, fixed, undefined, subject);
  assert.deepEqual({ calls, receipts }, { calls: [], receipts: [] });
});

test('a failed claim blocks dispatch, a lost receipt does not discard a reply', async () => {
  const { fixed, subject, calls, run } = fixture('local');
  run.claim = async () => { throw new Error('private'); };
  await assert.rejects(runBlindSpotWorkflow(randomUUID(), request, fixed, undefined, subject), /Could not claim/);
  assert.equal(calls.length, 0);
  run.claim = async () => {};
  run.finish = async () => { throw new Error('private'); };
  const result = await runBlindSpotWorkflow(randomUUID(), request, fixed, undefined, subject);
  assert.deepEqual(result.answer, reply);
  assert.match(result.saveWarning, /history/);
  assert.equal(calls.length, 3);
});

test('an ambiguous provider outcome leaves the receipt open for reconciliation', async () => {
  const { fixed, subject, receipts } = fixture('local');
  subject.run = async () => { throw new Error('private'); };
  const result = await runBlindSpotWorkflow(randomUUID(), request, fixed, undefined, subject);
  assert.equal(result.status, 'stopped');
  assert.equal(receipts.at(-1).kind, 'subject.unknown');
  assert.equal(receipts.at(-1).data.totalTokens, null);
});
