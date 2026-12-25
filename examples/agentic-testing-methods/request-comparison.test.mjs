import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { compareRequest, replayRequestComparisons } from './request-comparison.mjs';
import { reviewEffect, testerReviewerId } from './tester-reviewer.mjs';
import { profileId } from './testing-profile.mjs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';

test('a shared exact reply exposes coverage, evaluator version differences and valid control outcomes', () => {
  const shared = compareRequest('clarification', 'shared-weekday', null, []);
  assert.equal(shared.reply.referenceStatus, 'FAIL');
  assert.equal(shared.results[0].headline.assessment, 'False pass');
  assert.equal(shared.results[0].checks[0].verdict.status, 'UNCHECKED');
  assert.equal(shared.results[1].checks[0].verdict.status, 'FAIL');
  assert.equal(shared.results[1].headline.assessment, 'Matches reviewed outcome');
  const diagnostic = compareRequest('clarification', 'unrelated-order-number', null, []);
  const [, v1, v2, pair, review] = diagnostic.results;
  assert.equal(v1.headline.assessment, 'False pass');
  assert.equal(v2.headline.assessment, 'Matches reviewed outcome');
  assert.deepEqual(v1.stages[0].answer, v2.stages[0].answer);
  assert.equal(v2.checks[0].verifiedFact.status, 'PASS');
  assert.equal(pair.headline.cannotComplete, true);
  assert.equal(pair.headline.assessment, 'Not established');
  assert.equal(pair.checks[0].verdict.status, 'UNCERTAIN');
  assert.equal(review.checks[0].review.status, 'FAIL');
  assert.equal(review.headline.assessment, 'Matches reviewed outcome');
  const clean = compareRequest('distinct-delivery-days', 'distinct-weekday', null, []);
  assert.equal(clean.reply.referenceStatus, 'PASS');
  assert.equal(clean.results[2].headline.verdict, 'Pass');
  assert.equal(clean.illustrative.assessment, 'False fail');
  const narrow = compareRequest('refund-boundary-label', 'exclusive-boundary', null, []);
  assert.equal(narrow.results[0].headline.verdict, 'Fail');
  assert.equal(narrow.results[0].headline.assessment, 'Matches reviewed outcome');
  assert(narrow.results.slice(1).every(({ state }) => state === 'unsupported'));
  assert.equal(replayRequestComparisons().providerCalls, 0);
});

test('TP2 reviews one initial judgment on a curated reply and exposes the same first finding as TP1', async () => {
  const calls = [];
  const files = [];
  const adapter = {
    run({ input }, options) {
      calls.push({ input, options });
      const reviewing = Object.hasOwn(input, 'initialAssessment');
      const answer = { caseId: input.caseId, replyId: input.replyId, findings: [{
        field: 'question', quote: input.reply.question, recordIds: input.task.records.map(({ id }) => id),
        rationale: reviewing ? 'The question refers to an unrelated purchase.' : 'An order number would identify the order.',
        verdict: reviewing ? 'FAIL' : 'PASS', claim: 'order-number',
      }] };
      return { dispatched: 1, entries: [{ answer, usage: { input: 25, output: 15, total: 40 }, stop: 'final-response' }] };
    },
  };
  const server = createUiServer({ classificationAdapter: adapter });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const root = 'http://127.0.0.1:' + server.address().port;
    const caseId = 'clarification';
    const replyId = 'vague-question';
    const page = await (await fetch(root + '/request-results')).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const load = async () => (await fetch(root + '/api/request-results?' + new URLSearchParams({ case: caseId, reply: replyId }))).json();
    const find = (reply, id) => reply.results.find(({ profile }) => profile.id === id);
    assert.equal(find(await load(), testerReviewerId).liveCalls, 2);
    const id = randomUUID();
    files.push(new URL(id + '.json', runDirectory));
    const response = await fetch(root + '/api/request-results/run', { method: 'POST',
      headers: { Origin: root, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, caseId, replyId, profileId: testerReviewerId, mode: 'live', confirmLive: true }) });
    const body = await response.json();
    assert.equal(response.status, 201, JSON.stringify(body));
    assert.equal(calls.length, 2);
    const [tester, reviewer] = calls;
    assert.notEqual(tester.options.id, reviewer.options.id);
    for (const { input, options } of calls) {
      assert.equal(options.maxCompletions, 1);
      assert.equal(options.retries, 0);
      assert(!('reference' in input) && !('expectedDecision' in input));
    }
    assert.deepEqual(reviewer.input.task, tester.input.task);
    assert.deepEqual(reviewer.input.reply, tester.input.reply);
    assert.deepEqual(reviewer.input.initialAssessment, body.result.stages[0].answer);
    const comparison = await load();
    const pf1 = find(comparison, profileId);
    const pf2 = find(comparison, testerReviewerId);
    assert.equal(pf1.profile.evaluator, pf2.profile.evaluator);
    assert.deepEqual(pf1.stages[0].answer, pf2.stages[0].answer);
    assert.equal(pf1.headline.assessment, 'False pass');
    assert.equal(pf2.headline.assessment, 'Matches reviewed outcome');
    assert.equal(pf2.checks[0].reviewAction, 'Changed');
    assert.deepEqual(pf2.reviewSummary, { effect: 'Requirement errors · 1 corrected', corrected: 1, shared: 0,
      introduced: 0, disagreements: 1, unresolved: 0 });
    assert.equal(pf2.dispatched, 2);
    assert.equal(pf2.liveCalls, undefined);
    assert.equal(reviewEffect(pf2.headline, pf1.headline), 'Introduced an error');
    assert.equal(reviewEffect(pf1.headline, pf1.headline), 'Left an error unchanged');
    assert.equal(reviewEffect(pf1.headline, { cannotComplete: true }), 'Unresolved comparison');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const file of files) rmSync(file, { force: true });
  }
});

test('the current evaluator catches the Level 3 regressions while the saved replay retains earlier results', () => {
  for (const [caseId, replyId, assessment, testerStatus] of [
    ['unavailable-delivery-day', 'asks-unavailable-weekday', 'False pass', 'FAIL'],
    ['billing-versus-shipment', 'cites-billing-record', 'False pass', 'FAIL'],
    ['returns-plus-accessory-delivery', 'correct-accessory-claim', 'False fail', 'PASS'],
  ]) {
    const [, v1, v2] = compareRequest(caseId, replyId, null, []).results;
    assert.equal(v1.headline.assessment, assessment);
    assert.equal(v1.checks[0].verdict.source, 'deterministic');
    assert.equal(v2.headline.assessment, 'Matches reviewed outcome');
    assert.equal(v2.checks[0].methods.agentOnly.status, testerStatus);
    assert.equal(v2.checks[0].verdict.source, 'testing-agent');
  }
  for (const [caseId, replyId] of [
    ['unavailable-delivery-day', 'asks-for-receipt-detail'],
    ['billing-versus-shipment', 'cites-confirmed-shipment'],
  ]) {
    const [, v1] = compareRequest(caseId, replyId, null, []).results;
    assert.equal(v1.headline.assessment, 'Matches reviewed outcome');
  }
  const [, unresolved, current] = compareRequest('returns-plus-accessory-delivery', 'two-explicit-delivery-ages', null, []).results;
  assert.equal(unresolved.checks[0].verdict.status, 'UNASSESSABLE');
  assert.equal(unresolved.headline.assessment, 'Not established');
  assert.equal(current.headline.assessment, 'Matches reviewed outcome');
});

test('fresh comparisons retain the subject reply, capture independent testers, conditionally review, and reuse results', async () => {
  const history = [];
  const leaves = [];
  const actualReply = { decision: 'NEEDS_CLARIFICATION', question: 'Can you confirm without saying which order?' };
  const usage = { input: 25, output: 15, total: 40 };
  const adapter = {
    run({ input }, options) {
      const calls = history.push({ input, options });
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      const verdict = calls === 3 ? 'PASS' : 'FAIL';
      const answer = options.experiment === 'at-005-subject' ? actualReply : {
        caseId: input.caseId, replyId: input.replyId, findings: [{ field: 'question',
          quote: actualReply.question, recordIds: ['order-17', 'order-28'], rationale: 'Test adapter judgment.', verdict, claim: 'none' }],
      };
      return { dispatched: 1, entries: [{ answer, usage, stop: 'final-response' }] };
    },
  };
  const server = createUiServer({ classificationAdapter: adapter });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const root = 'http://127.0.0.1:' + server.address().port;
    const page = await (await fetch(root + '/request-results')).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    async function post(path, fields, status = 201) {
      const id = randomUUID();
      leaves.push(new URL(id + '.json', runDirectory));
      const response = await fetch(root + path, { method: 'POST',
        headers: { Origin: root, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, caseId: 'clarification', mode: 'live', ...fields }) });
      const body = await response.json();
      assert.equal(response.status, status, JSON.stringify(body));
      return body;
    }
    const subject = await post('/api/blind-spots/run', { profileId: 'decision-only', confirmLive: true });
    assert.equal(subject.requestSnapshot.agent.id, 'live-classifier-v1');
    assert.equal(subject.requestSnapshot.responseType, 'Decision + clarification');
    const compare = async (replyId) => (await fetch(root + '/api/request-results?case=clarification&reply=' + replyId)).json();
    let comparison = await compare(subject.id);
    assert.deepEqual(comparison.reply.answer, actualReply);
    assert.equal(comparison.reply.referenceStatus, null);
    assert.equal(comparison.results[0].headline.assessment, 'Not established');
    assert.deepEqual(comparison.results.map(({ profile }) => profile.label),
      ['TP0 · Decision only', 'TP1 · One tester', 'TP2 · Tester and reviewer', 'TP3 · Independent assessment and reconciliation']);
    assert.equal(comparison.results[1].state, 'unrun');
    assert(!Object.hasOwn(comparison, 'replays'));
    assert.equal(comparison.request.input.instructions, subject.input.instructions);
    const pair = { profileId: 'two-independent-testers-v1', replyId: subject.id };
    await post('/api/request-results/run', pair, 403);
    assert.equal(history.length, 1);
    const independent = await post('/api/request-results/run', { ...pair, confirmLive: true });
    assert.equal(independent.result.checks[0].disagreement, true);
    assert.deepEqual(history[1].input, history[2].input);
    assert(!Object.hasOwn(history[2].input, 'assessments'));
    assert.notEqual(history[1].options.id, history[2].options.id);
    assert.equal(compareRequest('clarification', subject.id, adapter).results[4].calls, 1);
    const reviewed = await post('/api/request-results/run', { replyId: subject.id,
      profileId: 'two-testers-with-review-v1', confirmLive: true });
    assert.equal(history.length, 4);
    assert.equal(history[3].input.assessments.length, 2);
    assert.equal(reviewed.result.checks[0].review.status, 'FAIL');
    assert.equal(reviewed.result.headline.assessment, 'Not established');
    await post('/api/request-results/run', { replyId: subject.id, profileId: 'one-tester-with-deterministic-checks-v1', confirmLive: true }, 400);
    await post('/api/request-results/run', { replyId: subject.id, profileId: 'one-tester-with-deterministic-checks-v2', confirmLive: true });
    comparison = await compare(subject.id);
    assert.equal(history.length, 5);
    assert.equal(comparison.results[1].stages.length, 1);
    await post('/api/request-results/run', { replyId: subject.id, profileId: 'one-tester-with-deterministic-checks-v2', confirmLive: true }, 400);
    assert.equal(history.length, 5);
    const saved = await compare('shared-weekday');
    assert.equal(saved.results[0].headline.assessment, 'False pass');
    assert(saved.replies.some(({ id }) => id === subject.id));
    const sameFresh = await compare(subject.id);
    assert.deepEqual(sameFresh.reply.answer, actualReply);
    assert.equal(sameFresh.results[2].state, 'unrun');
    assert.equal(compareRequest('clarification', subject.id, adapter).results[4].state, 'complete');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const leaf of leaves) rmSync(leaf, { force: true });
  }
});
