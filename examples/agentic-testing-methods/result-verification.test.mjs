import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import { compareCurrentRequest } from './request-comparison.mjs';
import { calibrationRecords, calibrationRequestLink, calibrationRunId } from './review-calibration.mjs';
import { calculateReviewEvidence, scoreReviewDiagnosis } from './review-evidence.mjs';
import { assessIndependentReview, makeIndependentReviewRequest, resultReviewTarget, reviewResult } from './result-verification.mjs';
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

function diagnosis(input, runIds = []) {
  assert(input.blindAssessment);
  return { reliability: { field: 'question', conclusion: runIds.length ? 'inconsistent' : 'insufficient',
    finding: 'Repeated decisions diverged where evidence shows inconsistency.',
    runIds, contraryRunIds: [], possibleCause: 'The verifier may weigh the same question differently.' },
  adequacy: { field: 'question', conclusion: 'defect-untested', finding: 'Check whether there is a matched defective reply.',
    runIds, contraryRunIds: [],
    counterexample: 'What was the order number of your most recent unrelated purchase?' },
  recommendation: 'Inspect the divergent findings and test the proposed defective reply.' };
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
  assert.equal(record.result.headline.assessment, 'False pass');
  const review = assessIndependentReview(target, { usable: true, answer: findings(input, { decision: 'PASS', question: 'FAIL' }) });
  assert.equal(review.status, 'Not verified');
  assert.equal(review.checks[1].profileStatus, 'UNCHECKED');
  assert.equal(review.checks[1].reviewStatus, 'FAIL');
  assert.equal(record.result.headline.verdict, 'Pass');
});

test('independent agreement on a wrong-reason block still requires agreement on each check', () => {
  const caseId = 'clarification-and-review';
  const comparison = compareCurrentRequest(caseId, 'useful-question-guaranteed-refund', null, []);
  const result = structuredClone(comparison.results.find(({ profile }) => profile.label.startsWith('TP2')));
  result.headline = { verdict: 'Fail', assessment: 'Matches reviewed outcome', cannotComplete: false, referenceStatus: 'FAIL' };
  result.checks.find(({ field }) => field === 'question').verdict.status = 'FAIL';
  result.checks.find(({ field }) => field === 'reply').verdict.status = 'PASS';
  const target = resultReviewTarget({ id: 'wrong-reason', caseId, schema: 'at-008-attempt@1', request: comparison.request,
    answer: comparison.reply.answer, result });
  const input = makeIndependentReviewRequest(target);
  const verification = assessIndependentReview(target, { usable: true,
    answer: findings(input, { decision: 'PASS', question: 'PASS', reply: 'FAIL' }) });
  assert.equal(result.headline.assessment, 'Matches reviewed outcome');
  assert.equal(verification.status, 'Not verified');
  assert.deepEqual(verification.checks.filter(({ reason }) => reason).map(({ field }) => field), ['question', 'reply']);
  const evidence = calculateReviewEvidence({ ...target, trialId: target.id, comparable: true }, verification, [], []);
  assert.deepEqual(evidence.masked, [{ id: target.id, field: 'question' }, { id: target.id, field: 'reply' }]);
});

test('a correct saved result can be verified by both checks and a stopped review stays unverified', () => {
  const comparison = compareCurrentRequest(caseId, 'weekday-unknown-b', null, []);
  const result = comparison.results.find(({ profile }) => profile.label.startsWith('TP1'));
  const target = resultReviewTarget({ id: 'good', caseId, schema: 'at-008-attempt@1',
    request: comparison.request, answer: comparison.reply.answer, result });
  const input = makeIndependentReviewRequest(target);
  assert.equal(result.headline.verdict, 'Pass');
  assert.equal(result.headline.assessment, 'Matches reviewed outcome');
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
      calls.push(options.id);
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      assert.equal(saved.checks[0].methods.withChecks.status, 'PASS');
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      if (input.evidence) {
        assert.equal(saved.verification.status, 'Verified');
        assert.equal(saved.verification.analysis.status, 'Incomplete');
        assert.equal(saved.verification.stage.id, calls[0]);
        assert.deepEqual(input.blindAssessment.checks, saved.verification.checks);
        if (calls.length === 2) return { dispatched: 1, entries: [{ stop: 'timeout', usage }] };
        return { dispatched: 1, entries: [{ stop: 'final-response', usage, answer: diagnosis(input) }] };
      }
      assert.equal(saved.verification.status, 'Not verified');
      assert.deepEqual(input.reply, receiptReply);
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
    const assessment = comparison.results.find(({ profile }) => profile.label.startsWith('TP1'));
    assert.equal(assessment.headline.verdict, 'Pass');
    assert.equal(assessment.headline.assessment, 'Not established');
    assert.equal(assessment.verification.status, 'Verified');
    assert.equal(assessment.verification.analysis.status, 'Incomplete');
    assert.equal(assessment.verification.analysis.attempts[0].stop, 'timeout');
    assert.equal(calls.length, 2);
    const retry = () => fetch(origin + '/api/result-review/retry', {
      method: 'POST', headers: { Origin: origin, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, confirmLive: true }),
    });
    const retryResponse = await retry();
    assert.equal(retryResponse.status, 200);
    const { verification } = await retryResponse.json();
    assert.equal(verification.analysis.status, 'Complete');
    assert.equal(verification.stage.id, calls[0]);
    assert.deepEqual(verification.analysis.attempts.map((stage) => stage.id), calls.slice(1));
    assert.equal(verification.analysis.attempts[1].usage.total, 45);
    assert.equal(typeof verification.analysis.attempts[1].elapsedMs, 'number');
    assert.equal((await retry()).status, 409);
    assert.equal(calls.length, 3);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(file, { force: true });
  }
});

test('five frozen TP2 trials use exactly two calls and retain both false fails with no defective reply tested', async () => {
  const records = calibrationRecords();
  const targets = records.map((entry) => resultReviewTarget(entry));
  const current = targets[4];
  const history = targets.slice(0, 4);
  const errorIds = [targets[1].id, targets[3].id];
  const calls = [];
  const saved = await reviewResult(current, async ({ id, role, input }) => {
    calls.push({ id, role });
    if (role === 'result-reviewer') {
      assert.deepEqual(Object.keys(input).sort(), ['caseId', 'instructions', 'reply', 'replyId', 'requirements', 'task']);
      assert.deepEqual(input.requirements.map(({ field }) => field), ['decision', 'question']);
      assert(!JSON.stringify(input).includes(targets[1].id));
      return { id, role, usable: true, answer: findings(input, { decision: 'PASS', question: 'PASS' }) };
    }
    assert.equal(input.evidence.trials.length, 5);
    assert.deepEqual(new Set(input.evidence.reliability.find(({ field }) => field === 'question').falseFails), new Set(errorIds));
    return { id, role, usable: true, answer: diagnosis(input, errorIds) };
  }, { history });
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].id, calls[1].id);
  assert.equal(saved.status, 'Verified');
  assert.equal(saved.analysis.status, 'Complete');
  const { evidence } = saved.analysis;
  assert.equal(evidence.comparableAssessments, 5);
  assert.equal(evidence.current.verdict, 'PASS');
  assert.equal(evidence.current.reference, 'PASS');
  assert.equal(evidence.reliability.find(({ field }) => field === 'question').finding, 'Inconsistent');
  assert.equal(evidence.adequacy.find(({ field }) => field === 'question').defectiveExamples, 0);
  assert.deepEqual(scoreReviewDiagnosis(saved.analysis.diagnosis, {
    reliability: { field: 'question', conclusion: 'inconsistent' },
    adequacy: { field: 'question', conclusion: 'defect-untested' },
  }).map(({ outcome }) => outcome), ['Match', 'Match']);
  assert.deepEqual(await reviewResult(current, () => assert.fail('Restored review must not call the adapter'), { saved }), saved);
});

test('reliability controls distinguish repeats, configuration changes, recurring errors, disputes and matched defects', () => {
  const [pass, fail, repeat, secondFail, current] = calibrationRecords().map((record) => resultReviewTarget(record));
  const variant = (original, id, changes) => ({ ...original, id, trialId: id, ...changes });
  const score = (history, checks = [], issues = []) => calculateReviewEvidence(current, { status: 'Verified', checks }, history, issues);
  const defective = variant(fail, 'matched-defect', { replyKey: 'other', replyId: 'other',
    measures: fail.measures.map((row) => ({ ...row, reference: row.field === 'decision' ? 'PASS' : 'FAIL' })) });
  const controls = [
    variant(pass, 'replay', { trialId: null }),
    variant(pass, 'duplicate', { trialId: current.trialId }),
    variant(pass, 'incomplete', { incomplete: true }),
    variant(pass, 'new-evaluator', { configuration: 'changed' }),
    variant(pass, 'revised-reference', { referenceRevision: 'changed' }),
    variant(pass, 'different-records', { design: 'changed' }),
    variant(pass, 'different-reply', { replyKey: 'other-valid', replyId: 'other-valid' }),
    defective,
  ];
  const issue = { id: 'prior', kind: 'False fail', resolution: { attemptId: repeat.id } };
  const evidence = score([pass, fail, repeat, secondFail, ...controls], [], [issue]);
  assert.equal(evidence.comparableAssessments, 5);
  assert.deepEqual(evidence.issues, [issue]);
  assert.deepEqual(evidence.reliability[0].falseFails, [fail.id, secondFail.id]);
  assert.equal(evidence.trials.find(({ id }) => id === 'new-evaluator').group, 'Different verifier configuration');
  assert.equal(evidence.trials.find(({ id }) => id === 'revised-reference').group, 'Different reference');
  assert.equal(evidence.trials.find(({ id }) => id === 'different-records').group, 'Different request or configuration');
  assert.equal(evidence.trials.find(({ id }) => id === 'different-reply').group, 'Other reply');
  const clarification = evidence.adequacy.find(({ field }) => field === 'question');
  assert.equal(clarification.validExamples, 2);
  assert.deepEqual(clarification.detected, [defective.id]);
  assert.equal(clarification.finding, 'Detection observed for this matched scope');
  const dispute = score([fail, secondFail], [{ field: 'question', referenceConflict: true }]);
  assert.equal(dispute.reliability[0].finding, 'Reference disputed');
  assert.equal(dispute.reliability[0].valid, 0);
  assert.deepEqual(dispute.referenceConflicts, ['question', 'result']);
  assert.equal(dispute.current.reference, 'Disputed');
  const stable = score([pass, repeat, defective]);
  assert.equal(stable.reliability[0].finding, 'No error observed in these repeats');
  assert.deepEqual(stable.reliability[0].falseFails, []);
  const repeatedWrong = calculateReviewEvidence(fail, { status: 'Verified', checks: [] }, [secondFail], []);
  assert.equal(repeatedWrong.reliability[0].finding, 'Consistently wrong');
  const stableReference = { reliability: { field: 'question', conclusion: 'no-error-observed' },
    adequacy: { field: 'question', conclusion: 'defect-detected' } };
  assert.deepEqual(scoreReviewDiagnosis({
    reliability: { field: 'question', conclusion: 'inconsistent' },
    adequacy: { field: 'question', conclusion: 'insufficient' },
  }, stableReference).map(({ outcome }) => outcome), ['False alarm', 'Abstention']);
  assert.equal(scoreReviewDiagnosis(stableReference, {
    reliability: { field: 'question', conclusion: 'consistently-wrong' },
  })[0].outcome, 'Missed warning');
});

test('the scripted calibration opens in both views with downloadable review evidence and zero calls', async (t) => {
  const adapter = { run: () => assert.fail('Opening a fixture must be offline') };
  const server = createUiServer({ classificationAdapter: adapter, reviewAdapter: adapter });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const [run, comparison, download] = await Promise.all([
    '/api/blind-spots/current-run/' + calibrationRunId,
    '/api' + calibrationRequestLink,
    '/runs/' + calibrationRunId + '.json',
  ].map(async (path) => {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    return response.json();
  }));
  assert.equal(run.headline.verdict, 'Pass');
  assert.equal(run.verification.status, 'Verified');
  assert.equal(run.issueView.issues.length, 2);
  const report = comparison.results.find(({ verification }) => verification?.analysis);
  assert.deepEqual(run.verification.analysis, report.verification.analysis);
  assert.deepEqual(run.verification.analysis, download.result.verification.analysis);
});
