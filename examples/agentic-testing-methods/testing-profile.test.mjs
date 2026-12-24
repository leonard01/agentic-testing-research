import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTestingRequest, evaluateSavedReply } from './testing-profile.mjs';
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
  assert.equal(valid.checks[0].methods.withChecks.source, 'deterministic');
});

test('testing input excludes reference answers and the matched weekday oracle', () => {
  const { fixture } = example('distinct-weekday');
  const request = makeTestingRequest(fixture);
  assert.deepEqual(Object.keys(request), ['instructions', 'caseId', 'replyId', 'task', 'reply', 'requirements']);
  assert.doesNotMatch(JSON.stringify(request.requirements), /Tuesday|PASS|FAIL/);
  assert.doesNotMatch(JSON.stringify(request), /distinct-weekday|distinct-delivery-days/);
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

test('an age assertion with unsupported wording stays unassessable', () => {
  const { fixture, response } = example('linked-evidence');
  const answer = { ...fixture.answer, reply: 'Order 42 might have arrived 20 days ago.' };
  response.findings[0].quote = answer.reply;
  const check = evaluateSavedReply({ ...fixture, answer }, response).checks[0];
  assert.equal(check.methods.withChecks.status, 'UNASSESSABLE');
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
  assert.deepEqual(challenge.checks.map(({ methods }) => methods.withChecks.source), ['deterministic', 'deterministic', 'testing-agent']);
});

test('known blind spots link to saved replies and preserve the false pass outside the baseline', () => {
  const report = replayTestingProfile();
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
