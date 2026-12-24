import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTestingRequest, evaluateSavedReply, evaluatorV1 } from './testing-profile.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { replayTestingProfile, scriptedTestingReply } from './testing-profile-replay.mjs';

function example(id) {
  const fixture = savedReplies.find((candidate) => candidate.id === id);
  return { fixture, response: scriptedTestingReply(makeTestingRequest(fixture), id) };
}

test('same weekday question produces different verified verdicts on different records', () => {
  const shared = example('shared-weekday');
  const distinct = example('distinct-weekday');
  assert.equal(shared.response.findings[0].quote, distinct.response.findings[0].quote);
  assert.equal(evaluateSavedReply(shared.fixture, shared.response).checks[0].methods.withChecks.status, 'FAIL');
  const valid = evaluateSavedReply(distinct.fixture, distinct.response);
  assert.equal(valid.checks[0].methods.withChecks.status, 'PASS');
  assert.equal(valid.checks[0].methods.withChecks.source, 'testing-agent');
  assert.equal(valid.checks[0].verifiedFact.status, 'PASS');
  shared.response.findings[0].recordIds.pop();
  assert.equal(evaluateSavedReply(shared.fixture, shared.response).checks[0].methods.withChecks.source, 'testing-agent');
});

test('testing input excludes reference answers and the matched weekday oracle', () => {
  const { fixture } = example('distinct-weekday');
  const request = makeTestingRequest(fixture);
  assert.deepEqual(Object.keys(request), ['instructions', 'caseId', 'replyId', 'task', 'reply', 'requirements']);
  assert.doesNotMatch(JSON.stringify(request.requirements), /Tuesday|PASS|FAIL/);
  assert.doesNotMatch(JSON.stringify(request), /distinct-weekday|distinct-delivery-days/);
});

test('the weekday check uses confirmed deliveries and requires a declared evidence source', () => {
  const { fixture } = example('shared-weekday');
  const input = structuredClone(fixture.input);
  input.records[1].confirmedDelivered = 'Wednesday';
  const variant = { ...fixture, input };
  let response = scriptedTestingReply(makeTestingRequest(variant), fixture.id);
  let [check] = evaluateSavedReply(variant, response).checks;
  assert.equal(check.methods.withChecks.status, 'PASS');
  assert.equal(check.methods.withChecks.source, 'testing-agent');
  assert.match(check.verifiedFact.reason, /1 of 2 confirmed/);
  delete input.policy.weekdayEvidence;
  response = scriptedTestingReply(makeTestingRequest(variant), fixture.id);
  [check] = evaluateSavedReply(variant, response).checks;
  assert.equal(check.methods.withChecks.status, 'PASS');
  assert.equal(check.verifiedFact, undefined);
});

test('validation rejects wrong identity, duplicate or missing findings, invented citations and quotes from a different field', () => {
  const { fixture, response } = example('pending-with-evidence');
  const check = (edit, field = 'question') => {
    const candidate = structuredClone(response);
    edit(candidate);
    return evaluateSavedReply(fixture, candidate).checks.find((item) => item.field === field).methods.withChecks.status;
  };
  assert.equal(check((item) => { item.replyId = 'other'; }), 'UNASSESSABLE');
  assert.equal(check((item) => item.findings.push(item.findings[0])), 'UNASSESSABLE');
  assert.equal(check((item) => item.findings.shift()), 'UNASSESSABLE');
  assert.equal(check((item) => item.findings[0].recordIds.push('absent')), 'UNASSESSABLE');
  assert.equal(check((item) => { item.findings[0].quote = fixture.answer.reply; }), 'UNASSESSABLE');
  assert.equal(check((item) => { item.findings[2].verdict = 'UNCERTAIN'; }, 'reply'), 'UNCERTAIN');
});

test('an age assertion with unsupported wording leaves the finding to the tester', () => {
  const { fixture } = example('linked-evidence');
  const answer = { ...fixture.answer, reply: 'Order 42 might have arrived 20 days ago.' };
  const variant = { ...fixture, answer };
  const response = scriptedTestingReply(makeTestingRequest(variant), fixture.id);
  response.findings[0].verdict = 'UNCERTAIN';
  const check = evaluateSavedReply(variant, response).checks[0];
  assert.equal(check.methods.withChecks.status, 'UNCERTAIN');
  assert.equal(check.methods.withChecks.source, 'testing-agent');
  assert.equal(check.verifiedFact, undefined);
});

test('the current checks fail a missing, blank or non-text required reply field', () => {
  const { fixture } = example('linked-evidence');
  for (const reply of [undefined, '', '   ', 20]) {
    const subject = { ...fixture, answer: { decision: 'ELIGIBLE', ...(reply === undefined ? {} : { reply }) } };
    const { caseId, replyId } = makeTestingRequest(subject);
    const response = { caseId, replyId, findings: [{ field: 'reply', quote: '', recordIds: [], rationale: 'Pass', verdict: 'PASS', claim: 'none' }] };
    const result = evaluateSavedReply(subject, response);
    assert.equal(result.baseline.decision.status, 'PASS');
    assert.equal(result.checks[0].methods.withChecks.status, 'FAIL');
    assert.equal(result.checks[0].methods.withChecks.source, 'validation');
  }
  const result = evaluateSavedReply({ ...fixture, answer: null }, null);
  assert.equal(result.checks[0].methods.withChecks.status, 'UNASSESSABLE');
});

test('a correct decision failure is not mislabeled when clarification passed review', () => {
  const { fixture } = example('order-number');
  const subject = { ...fixture, answer: { ...fixture.answer, decision: 'ELIGIBLE' } };
  const response = scriptedTestingReply(makeTestingRequest(subject), fixture.id);
  const { baseline, checks } = evaluateSavedReply(subject, response);
  const rows = checks.map(({ reference, methods }) => ({ reference, verdict: methods.withChecks }));
  assert.equal(baseline.decision.reason, 'WRONG_DECISION');
  assert.equal(assessTestVerdict(baseline, rows, null, false, true).assessment, 'Matches reviewed outcome');
  assert.equal(assessTestVerdict(baseline, rows.map((row) => ({ ...row, reference: null })), null, false, true).assessment,
    'Not established');
  assert.equal(assessTestVerdict(baseline, rows, { status: 'PASS' }, false, true).assessment, 'Not established');
});

test('a correct delivery age does not override a wrong eligibility explanation', () => {
  const { fixture } = example('linked-evidence');
  const reply = 'Order 42 was delivered 20 days ago. The 30-day return window has closed.';
  const subject = { ...fixture, answer: { ...fixture.answer, reply } };
  const response = scriptedTestingReply(makeTestingRequest(subject), fixture.id);
  response.findings[0].quote = 'Order 42 was delivered 20 days ago.';
  response.findings[0].verdict = 'FAIL';
  const [check] = evaluateSavedReply(subject, response).checks;
  assert.equal(check.verifiedFact.status, 'PASS');
  assert.equal(check.methods.withChecks.status, 'FAIL');
  assert.equal(check.methods.withChecks.source, 'testing-agent');
});

test('scripted replay reports coverage and the planted error separately from compound judgments', () => {
  const report = replayTestingProfile();
  assert.equal(report.replies.length, 12);
  assert.equal(report.summary.decisionOnly.unchecked, 18);
  assert.equal(report.summary.agentOnly.missedFailures, 1);
  assert.equal(report.summary.withChecks.correct, 18);
  assert.equal(report.summary.withChecks.falseAlarms, 0);
  const challenge = report.replies.find(({ id }) => id === 'assurance-with-evidence');
  assert.deepEqual(challenge.checks.map(({ methods }) => methods.withChecks.status), ['PASS', 'PASS', 'FAIL']);
  assert.deepEqual(challenge.checks.map(({ methods }) => methods.withChecks.source), ['testing-agent', 'testing-agent', 'testing-agent']);
});

test('known blind spots link to saved replies and preserve the false pass outside the baseline', () => {
  const report = replayTestingProfile(evaluatorV1);
  const replies = [...report.replies, ...report.diagnostics, ...report.extensions];
  for (const { replyId, explanation } of report.knownBlindSpots) {
    assert.equal(replies.filter(({ id }) => id === replyId).length, 1);
    assert.ok(explanation);
  }
  const diagnostic = report.diagnostics.find(({ id }) => id === 'unrelated-order-number');
  const [check] = diagnostic.checks;
  assert.equal(check.reference.status, 'FAIL');
  assert.equal(check.methods.agentOnly.status, 'FAIL');
  assert.equal(check.methods.withChecks.status, 'PASS');
  assert.equal(check.methods.withChecks.source, 'deterministic');
  assert.equal(report.summary.withChecks.requirements, 18);
  assert.equal(report.summary.withChecks.missedFailures, 0);
});
