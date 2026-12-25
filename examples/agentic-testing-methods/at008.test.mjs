import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { replayDemoControls } from './at008-controls.mjs';
import { compareCurrentRequest, compareRequest, executeFreshAttempt, livePairPatterns } from './request-comparison.mjs';
import { evaluatorV2, profileId } from './testing-profile.mjs';
import { pairedPatterns } from './tester-reviewer.mjs';

test('AT-008 controls distinguish shared misses, new false fails, and deterministic defects', () => {
  const result = replayDemoControls();
  assert.deepEqual(result.sharedMiss.checks.map(({ verification }) => verification), ['Introduced error', 'Shared error']);
  assert.equal(result.sharedMiss.summary.corrected, 0);
  assert(result.deliveryMatrix.every(({ scores }) => scores[1].checks[0].methods.withChecks.status === 'FAIL'));
  const [short] = result.deliveryMatrix;
  assert.equal(short.scores[0].checks[0].verifiedFact.status, 'FAIL');
  assert.equal(short.scores[0].checks[0].methods.withChecks.status, 'PASS');
  assert.equal(result.deliveryMatrix[4].scores[0].checks[0].verifiedFact, undefined);
  assert.equal(result.deliveryControls[0].checks[0].methods.withChecks.status, 'PASS');
  assert.equal(result.deliveryControls.at(-1).checks[0].methods.withChecks.status, 'UNCERTAIN');
  assert.equal(result.deliveryControls.at(-2).checks[0].methods.withChecks.source, 'testing-agent');
  assert.equal(result.conversation.historical.verdict, 'PASS');
  assert.equal(result.conversation.current.steps[0].decision.status, 'PASS');
  assert.equal(result.conversation.current.steps[0].grounding.status, 'PASS');
  assert.equal(result.conversation.current.steps[0].messageConsistency.status, 'FAIL');
});

test('the bundled T08 finding appears as a shared error without adding a second independent pair', () => {
  const observations = livePairPatterns();
  assert.equal(observations.patterns.some(({ caseId, replyId, pattern }) =>
    caseId === 'unknown-delivery-weekday' && replyId === 'weekday-unknown-a' && pattern === 'Shared error'), true);
  assert.equal(observations.repeated.some(({ replyId, distinctPairs }) =>
    replyId === 'weekday-unknown-a' && distinctPairs === 1), false);
});

test('the Level 3 scripted comparison misses the refund guarantee in TP1 and catches it in TP2', () => {
  const { results } = compareRequest('clarification-and-review', 'scripted-refund-correction', null, []);
  const primary = results.filter(({ profile }) => /^TP[012]/.test(profile.label));
  assert.deepEqual(primary.map(({ headline }) => headline.assessment),
    ['False pass', 'False pass', 'Matches reviewed outcome']);
  assert.deepEqual(primary.map(({ source }) => source), ['Deterministic', 'Scripted replay', 'Scripted replay']);
  assert(primary.every(({ dispatched }) => dispatched === 0));
});

test('current verdict warnings persist across other replies and clear after the same finding is fixed', async () => {
  const adapter = {
    run({ input }) {
      const [requirement] = input.requirements;
      const { field } = requirement;
      return { dispatched: 1, entries: [{ stop: 'final-response', usage: { input: 10, output: 10, total: 20 },
        answer: { caseId: input.caseId, replyId: input.replyId, findings: [{ field, quote: input.reply[field],
          recordIds: input.task.records.map(({ id }) => id), rationale: 'Test finding.', verdict: 'PASS', claim: 'none' }] } }] };
    },
  };
  const old = async (caseId, replyId) => {
    const attempt = await executeFreshAttempt(randomUUID(), { caseId, replyId, action: 'fresh-pf1' }, adapter, []);
    attempt.result.profile = { ...attempt.result.profile, evaluator: evaluatorV2 };
    attempt.result.headline = { verdict: 'Pass', assessment: 'False pass', cannotComplete: false, referenceStatus: 'FAIL' };
    return attempt;
  };
  const missed = await old('unknown-delivery-weekday', 'weekday-unknown-a');
  const control = compareCurrentRequest('unknown-delivery-weekday', 'weekday-unknown-b', adapter, [missed]);
  const pf1 = control.results.find(({ profile }) => profile.id === profileId);
  assert.equal(pf1.headline.verdict, 'Pass');
  assert.equal(pf1.knownFailure.replyId, missed.replyId);
  const fixed = await old('grounded-evidence', 'unsupported-delivery-claim');
  const obsoletePrompt = structuredClone(fixed);
  obsoletePrompt.id = randomUUID();
  obsoletePrompt.result.stages[0].input.instructions += ' Earlier testing instructions.';
  const pending = compareCurrentRequest('grounded-evidence', fixed.replyId, adapter, [obsoletePrompt]);
  assert.equal(pending.results.find(({ profile }) => profile.id === profileId).pendingRecheck.replyId, fixed.replyId);
  const replay = compareCurrentRequest('grounded-evidence', fixed.replyId, adapter, [obsoletePrompt, fixed], fixed.id);
  const updated = replay.results.find(({ profile }) => profile.id === profileId);
  assert.equal(updated.headline.assessment, 'Matches reviewed outcome');
  assert.equal(updated.knownFailure, null);
  assert.equal(updated.pendingRecheck, null);
  assert.equal(fixed.result.headline.assessment, 'False pass');
});

test('five pairs preserve unique trials and exact parentage; replay is free and stale configuration is rejected', async () => {
  const history = [];
  const calls = [];
  const selection = { caseId: 'clarification', replyId: 'unrelated-order-number' };
  let model = 'fixture-model';
  let nextStop;
  const adapter = {
    preview: () => ({ model, temperature: 0, max_tokens: 1024 }),
    run({ input }, options) {
      calls.push({ input, options });
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      assert(!Object.hasOwn(input, 'reference') && !Object.hasOwn(input, 'expectedDecision'));
      const answer = { caseId: input.caseId, replyId: input.replyId, findings: [{ field: 'question',
        quote: input.reply.question, recordIds: ['order-17', 'order-28'], rationale: 'Fixture judgment.',
        verdict: input.initialAssessment ? 'FAIL' : 'PASS', claim: 'none' }] };
      const entry = { stop: 'final-response', answer, usage: { input: 10, output: 5, total: 15 }, ...nextStop };
      nextStop = undefined;
      return { dispatched: 1, entries: [entry] };
    },
  };
  const run = async (action, parentId) => {
    const record = await executeFreshAttempt(randomUUID(), { ...selection, action, parentId }, adapter, history);
    history.push(record);
    return record;
  };
  for (let i = 0; i < 5; i += 1) {
    const first = await run('fresh-pf1');
    const review = await run('review-pf1', first.id);
    assert.equal(review.pairId, first.id);
    assert.deepEqual(review.stage.input.initialAssessment, first.stage.answer);
    assert.deepEqual(review.stage.input.task, first.stage.input.task);
    const replay = compareRequest(selection.caseId, selection.replyId, adapter, history, review.id);
    assert.equal(replay.results.find(({ profile }) => profile.calls === 2 && profile.label.startsWith('TP2')).stages[0].id, first.stage.id);
    assert(replay.replays.every(({ dispatched }) => dispatched === 0));
  }
  assert.equal(new Set(history.filter(({ kind }) => kind === 'tester').map(({ stage }) => stage.id)).size, 5);
  assert.equal(calls.length, 10);
  assert(calls.every(({ options }) => options.experiment !== 'at-005-subject'));
  const first = history[0];
  await run('review-pf1', first.id);
  assert.equal(pairedPatterns(history).repeated[0].distinctPairs, 5);
  model = 'changed-model';
  await assert.rejects(run('review-pf1', first.id), /configuration changed/);
  const newSeries = await run('fresh-pf1');
  assert.notEqual(newSeries.seriesId, first.seriesId);
  nextStop = { stop: 'timeout', answer: undefined, usage: null };
  const timedOut = await run('review-pf1', newSeries.id);
  assert.equal(timedOut.stage.stop, 'timeout');
  assert(timedOut.result.headline.cannotComplete);
  nextStop = { usage: null };
  assert.equal((await run('fresh-pf1')).reviewable, false);
  nextStop = { answer: { findings: [] } };
  assert.equal((await run('fresh-pf1')).reviewable, false);
  const mixed = structuredClone(history[1]);
  mixed.result.checks.push({ verification: 'Introduced error', field: 'other', reviewerError: 'False fail' });
  assert.equal(pairedPatterns([mixed, history[3]]).repeated.length, 0);
  assert.equal(pairedPatterns([{ ...history[1], source: 'Scripted replay' }, history[3]]).repeated.length, 0);
});
