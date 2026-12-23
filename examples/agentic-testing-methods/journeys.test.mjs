import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectJourneys } from './journeys.mjs';
import { rescoreJourneys } from './evaluate-journeys.mjs';

test('scores the one-, two-, and three-message controls and the fresh-chat comparison', () => {
  const capture = collectJourneys();
  const report = rescoreJourneys(capture);
  const controls = report.records.filter(({ kind }) => kind === 'control');
  assert.deepEqual(controls.map(({ userMessages, verdict }) => [userMessages, verdict]),
    [[1, 'PASS'], [2, 'PASS'], [3, 'PASS'], [1, 'PASS']]);
  const [single, continued, corrected, fresh] = controls;
  assert.deepEqual(single.steps[0].observed, continued.steps[1].observed);
  assert.deepEqual(corrected.steps.map(({ observed }) => [observed.decision, observed.orderId]),
    [['clarify', null], ['eligible', 'order-001'], ['ineligible', 'order-011']]);
  assert.equal(fresh.steps[0].observed.decision, 'clarify');
  const continuedTrace = capture.records.find(({ id }) => id === 'two-message');
  const freshTrace = capture.records.find(({ id }) => id === 'fresh-follow-up');
  assert.deepEqual(continuedTrace.steps[1].message, freshTrace.steps[0].message);
  assert.notEqual(continuedTrace.conversationId, freshTrace.conversationId);
  assert.equal(fresh.toolExchanges, 0);
  const correctionTrace = capture.records.find(({ id }) => id === 'three-message');
  const firstRequests = correctionTrace.steps.map(({ completions }) => completions[0].request.messages);
  assert.deepEqual(firstRequests.map((messages) => messages.filter(({ role }) => role === 'user')),
    correctionTrace.steps.map((_, index) => correctionTrace.steps.slice(0, index + 1).map(({ message }) => message)));
  assert(firstRequests[2].some(({ role, result }) => role === 'tool' && result.orderId === 'order-001'));
  assert(firstRequests[2].some(({ role, answer }) => role === 'assistant' && answer?.decision === 'eligible'));
  assert.deepEqual(rescoreJourneys(JSON.parse(JSON.stringify(capture))), report);
});

test('detects dropped history, stale order use, and cross-conversation leakage at the affected turns', () => {
  const report = rescoreJourneys(collectJourneys());
  const faults = report.records.filter(({ kind }) => kind === 'seeded-fault');
  assert.deepEqual(faults.map(({ id, verdict, firstFailedUserTurn }) => [id, verdict, firstFailedUserTurn]),
    [['dropped-history', 'FAIL', 2], ['stale-order', 'FAIL', 3], ['leaked-history', 'FAIL', 1]]);
  const [dropped, stale, leaked] = faults;
  assert(dropped.steps[1].history.reasons.includes('CONVERSATION_HISTORY_MISMATCH'));
  assert.equal(stale.steps[2].history.status, 'PASS');
  assert.equal(stale.steps[2].grounding.reason, 'EXPECTED_ORDER_NOT_GROUNDED');
  assert(leaked.steps[0].history.reasons.includes('FRESH_CHAT_CONTEXT_MISMATCH'));
  assert.equal(leaked.steps[0].observed.orderId, 'order-001');
  assert.equal(report.summary.callsWithTokenUsage, 0);
});

test('checks linked evidence independently of a correct final decision', () => {
  const capture = collectJourneys();
  const [control] = capture.records;
  const [search, lookup, final] = control.steps[0].completions;
  search.exchanges[0].result.order.deliveredAt = '2025-01-03';
  lookup.request.messages.at(-1).result.order.deliveredAt = '2025-01-03';
  final.request.messages.find(({ result }) => result?.order).result.order.deliveredAt = '2025-01-03';
  const [replayed] = rescoreJourneys(capture).records;
  assert.equal(replayed.steps[0].decision.status, 'PASS');
  assert.deepEqual(replayed.steps[0].history.reasons, ['TOOL_RESULT_DOES_NOT_MATCH_FIXTURE']);
  assert.equal(replayed.verdict, 'FAIL');
});
