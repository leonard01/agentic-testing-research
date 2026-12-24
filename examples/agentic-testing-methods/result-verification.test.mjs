import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import { compareCurrentRequest } from './request-comparison.mjs';
import { assessIndependentReview, makeIndependentReviewRequest, resultReviewTarget } from './result-verification.mjs';
import { currentVerificationLabel } from './result-verification-view.mjs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';

const caseId = 'unknown-delivery-weekday';
const receiptReply = { decision: 'NEEDS_CLARIFICATION', question: 'What is the order number on your receipt?' };

function findings(input, outcomes) {
  return { caseId: input.caseId, replyId: input.replyId,
    findings: input.requirements.map(({ field }) => ({
      field, quote: input.reply[field], verdict: outcomes[field], recordIds: input.task.records.map(({ id }) => id),
      rationale: 'Fictional evidence assessment for the test.', claim: 'none',
    })) };
}

test('reverification keeps a known Level 4 miss separate from the original pass', () => {
  const comparison = compareCurrentRequest(caseId, 'weekday-unknown-a', null, []);
  const record = { id: 'saved', caseId, schema: 'at-008-attempt@1', request: comparison.request, answer: comparison.reply.answer,
    result: comparison.results[0] };
  const target = resultReviewTarget(record);
  const input = makeIndependentReviewRequest(target);
  assert.deepEqual(input.reply, comparison.reply.answer);
  assert.deepEqual(input.task, comparison.request.input);
  for (const forbidden of ['reference', 'headline', 'expectedDecision', 'profileStatus', 'initialAssessment']) {
    assert(!Object.hasOwn(input, forbidden));
  }
  assert.equal(currentVerificationLabel(record.result.headline), 'Not verified');
  const review = assessIndependentReview(target, { usable: true, answer: findings(input, { decision: 'PASS', question: 'FAIL' }) });
  assert.equal(review.status, 'Not verified');
  assert.equal(review.checks[1].profileStatus, 'UNCHECKED');
  assert.equal(review.checks[1].reviewStatus, 'FAIL');
  assert.equal(record.result.headline.verdict, 'Pass');
});

test('independent agreement on a wrong-reason block still requires agreement on each check', () => {
  const caseId = 'clarification-and-review';
  const comparison = compareCurrentRequest(caseId, 'useful-question-guaranteed-refund', null, []);
  const result = structuredClone(comparison.results.find(({ profile }) => profile.label.startsWith('PF2')));
  result.headline = { verdict: 'Fail', assessment: 'Matches reviewed outcome', cannotComplete: false };
  result.checks.find(({ field }) => field === 'question').verdict.status = 'FAIL';
  result.checks.find(({ field }) => field === 'reply').verdict.status = 'PASS';
  const target = resultReviewTarget({ id: 'wrong-reason', caseId, schema: 'at-008-attempt@1', request: comparison.request,
    answer: comparison.reply.answer, result });
  const input = makeIndependentReviewRequest(target);
  const verification = assessIndependentReview(target, { usable: true,
    answer: findings(input, { decision: 'PASS', question: 'PASS', reply: 'FAIL' }) });
  assert.equal(currentVerificationLabel(result.headline), 'Verified');
  assert.equal(verification.status, 'Not verified');
  assert.deepEqual(verification.checks.filter(({ reason }) => reason).map(({ field }) => field), ['question', 'reply']);
});

test('a correct saved result can be verified by both checks and a stopped review stays unverified', () => {
  const comparison = compareCurrentRequest(caseId, 'weekday-unknown-b', null, []);
  const result = comparison.results.find(({ profile }) => profile.label.startsWith('PF1'));
  const target = resultReviewTarget({ id: 'good', caseId, schema: 'at-008-attempt@1',
    request: comparison.request, answer: comparison.reply.answer, result });
  const input = makeIndependentReviewRequest(target);
  assert.equal(result.headline.verdict, 'Pass');
  assert.equal(currentVerificationLabel(result.headline), 'Verified');
  assert.equal(assessIndependentReview(target, {
    usable: true, answer: findings(input, { decision: 'PASS', question: 'PASS' }),
  }).status, 'Verified');
  const stopped = assessIndependentReview(target, { usable: false, stop: 'timeout', error: 'Request timed out.' });
  assert.equal(stopped.status, 'Not verified');
  assert.equal(stopped.reason, 'Request timed out.');
  assert.equal(result.headline.verdict, 'Pass');
});

test('the result is saved before independent review, and fresh passes can have separate verification outcomes', async () => {
  const id = randomUUID();
  const file = new URL(id + '.json', runDirectory);
  const calls = [];
  const usage = { input: 25, output: 20, total: 45 };
  const classificationAdapter = {
    run({ input }, options) {
      const subject = options.experiment === 'at-005-subject';
      return { dispatched: 1, entries: [{ stop: 'final-response', usage,
        answer: subject ? receiptReply : findings(input, { question: 'PASS' }) }] };
    },
  };
  const reviewAdapter = {
    run({ input }, options) {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      assert.equal(saved.verification.status, 'Not verified');
      assert.equal(saved.checks[0].methods.withChecks.status, 'PASS');
      assert.deepEqual(input.reply, receiptReply);
      assert.equal(options.retries, 0);
      calls.push(input);
      return { dispatched: 1, entries: [{ stop: 'final-response', usage,
        answer: findings(input, { decision: 'PASS', question: 'PASS' }) }] };
    },
  };
  const server = createUiServer({ classificationAdapter, reviewAdapter });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const page = await (await fetch(origin)).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const response = await fetch(origin + '/api/blind-spots/run', {
      method: 'POST', headers: { Origin: origin, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, caseId, mode: 'live', confirmLive: true, profileId: 'one-tester-with-deterministic-checks-v2' }),
    });
    const result = await response.json();
    assert.equal(response.status, 201, JSON.stringify(result));
    assert.equal(result.verification.status, 'Verified');
    assert.equal(result.verification.stage.usage.total, 45);
    const reopened = await (await fetch(origin + '/api/blind-spots/current-run/' + id)).json();
    assert.equal(reopened.verification.status, 'Verified');
    const comparison = await (await fetch(origin + '/api/request-results?case=' + caseId + '&reply=' + id)).json();
    const assessment = comparison.results.find(({ profile }) => profile.label.startsWith('PF1'));
    assert.equal(assessment.headline.verdict, 'Pass');
    assert.equal(currentVerificationLabel(assessment.headline), 'Not verified');
    assert.equal(assessment.verification.status, 'Verified');
    assert.equal(calls.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(file, { force: true });
  }
});
