import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { createUiServer } from './ui-server.mjs';
import { blindSpotMenu } from './blind-spot-workflow.mjs';
import { assessTestVerdict, blindSpotResultSteps, explainBlindSpotVerdict, replyVerificationLabel } from './blind-spot-verdict.mjs';
import { profileId } from './testing-profile.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { runDirectory } from './ui-runner.mjs';

test('case-first replay and live runs honor profile call counts and preserve fresh input, output and usage', async () => {
  const calls = [];
  const copies = [];
  const files = [];
  let subjectUsable = true;
  const actualReply = { decision: 'NEEDS_CLARIFICATION', question: 'Which order number is printed on your receipt?',
    evidence: 'Order 74 was delivered 19 days ago.', reply: 'The review is pending, but I promise you will get a refund.' };
  const usage = { input: 110, output: 60, total: 170 };
  const classificationAdapter = {
    run({ input }, options) {
      calls.push({ input, options });
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      if (options.experiment === 'at-005-subject') {
        assert.equal(options.outputLimit, 512);
        assert.match(input.instructions, /decision, question, evidence, reply/);
        assert(!Object.hasOwn(input, 'expectedDecision') && !Object.hasOwn(input, 'reference'));
        return { dispatched: 1, entries: [{ answer: actualReply, stop: 'final-response',
          usage: subjectUsable ? usage : { input: 32_768, output: 60, total: 32_828 } }] };
      }
      assert.equal(options.experiment, 'at-005-tester');
      assert.equal(options.outputLimit, 2048);
      assert.deepEqual(input.reply, actualReply);
      assert.deepEqual(input.task, calls.at(input.initialAssessment ? -3 : -2).input);
      assert(!Object.hasOwn(input, 'expectedDecision') && !Object.hasOwn(input, 'reference'));
      const answer = { caseId: input.caseId, replyId: input.replyId, findings: input.requirements.map(({ field }) => ({
        field, quote: actualReply[field], recordIds: ['delivery-74'], rationale: 'Judgment from fresh output',
        verdict: field === 'reply' ? 'FAIL' : 'PASS', claim: 'none',
      })) };
      return { dispatched: 1, entries: [{ answer, usage, stop: 'final-response' }] };
    },
    saveBlindSpotRun(result) { copies.push(result); },
  };
  const server = createUiServer({ classificationAdapter });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const page = await (await fetch(origin + '/')).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const menu = await (await fetch(origin + '/api/blind-spots')).json();
    assert(menu.liveEnabled);
    assert.equal(menu.cases.length, 22);
    const members = (level) => menu.cases.filter(({ complexityLevel }) => complexityLevel === level).map(({ id }) => id);
    assert.deepEqual(members(1), ['distinct-delivery-days', 'refund-boundary-label']);
    assert.equal(members(2).length, 6);
    assert.deepEqual(members(3), ['clarification', 'unavailable-delivery-day', 'billing-versus-shipment', 'returns-plus-accessory-delivery']);
    const comparisonCases = menu.cases.filter(({ comparisonLevel }) => comparisonLevel !== null);
    assert.equal(comparisonCases.length, 16);
    assert.equal(comparisonCases.filter(({ comparisonLevel }) => comparisonLevel === 2).length, 8);
    assert.equal(comparisonCases.filter(({ comparisonLevel }) => comparisonLevel === 1).length, 2);
    assert.deepEqual(comparisonCases.filter(({ comparisonLevel }) => comparisonLevel === 3).map(({ id }) => id),
      ['clarification-and-review', 'amended-delivery', 'exchange-clock', 'local-return-cutoff', 'corrected-support-note']);
    assert.equal(comparisonCases.find(({ comparisonLevel }) => comparisonLevel === 3).comparisonSource, 'Scripted example');
    assert.deepEqual(comparisonCases.filter(({ comparisonLevel }) => comparisonLevel === 4).map(({ id }) => id),
      ['unknown-delivery-weekday']);
    const weekday = comparisonCases.find(({ id }) => id === 'unknown-delivery-weekday');
    assert(weekday.verificationIssues[profileId].some(({ assessment }) => assessment === 'False pass'));
    assert(weekday.verificationIssues[testerReviewerId].some(({ assessment }) => assessment === 'False pass'));
    for (const id of [profileId, testerReviewerId]) {
      const history = weekday.profileLiveHistory[id];
      assert(history.falsePasses > 0);
      assert.equal(history.exampleId, 'weekday-unknown-a');
      assert.equal(history.exampleText, 'Was it the order delivered on Tuesday?');
      assert.equal(history.source, 'Recorded live verdicts');
    }
    const pending = comparisonCases.find(({ id }) => id === 'pending-review');
    assert.equal(pending.comparisonLevel, 2);
    assert.equal(pending.comparisonReplies.length, 0);
    assert.equal(pending.verificationIssues['decision-only'][0].assessment, 'False pass');
    const clarification = comparisonCases.find(({ id }) => id === 'clarification');
    assert(clarification.verificationIssues['decision-only'].some(({ assessment }) => assessment === 'False pass'));
    assert.equal(clarification.verificationIssues[profileId].length, 0);
    assert.deepEqual(clarification.comparisonReplies, ['unrelated-order-number']);
    assert.equal(new Set(menu.cases.map(({ id }) => id)).size, menu.cases.length);
    assert.ok(menu.cases.find(({ id }) => id === 'missing-order-identifier').knownBlindSpot);
    assert.ok(menu.cases.find(({ id }) => id === 'conflicting-delivery-records').knownBlindSpot);
    assert.equal(menu.cases.find(({ id }) => id === 'distinct-delivery-days').knownBlindSpot, null);
    assert(!menu.knownBlindSpots.some(({ replyId, profileId: tested }) =>
      replyId === 'unrelated-order-number' && tested === profileId));
    const replies = menu.cases.find(({ id }) => id === 'clarification').replies;
    assert.equal(replyVerificationLabel(replies.find(({ id }) => id === 'order-number').referenceStatus), 'Verified valid');
    assert.equal(replyVerificationLabel(replies.find(({ id }) => id === 'shared-weekday').referenceStatus), 'Verified invalid');
    const history = menu.cases.find(({ id }) => id === 'clarification').profileHistory;
    assert.equal(history['decision-only'].falsePasses, 3);
    assert.equal(history[profileId].falsePasses, 0);
    assert.equal(history[profileId].matches, 4);
    assert.deepEqual(menu.profiles.map(({ completions }) => completions), [1, 2, 3, 4]);
    assert.equal(menu.perCallLimit, 32_768);
    const submit = async (options, expectedStatus = 201, id = randomUUID()) => {
      files.push(new URL(id + '.json', runDirectory));
      const response = await fetch(origin + '/api/blind-spots/run', {
        method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
        body: JSON.stringify({ id, caseId: 'headphones-return-and-approval', profileId, ...options }),
      });
      assert.equal(response.status, expectedStatus);
      return response.json();
    };
    const saved = await submit({ mode: 'saved', replyId: 'assurance-with-evidence' });
    assert.equal(saved.checks[2].reference.status, 'FAIL');
    assert.equal(saved.capturedLive, true);
    assert.equal(calls.length, 0);
    await submit({ mode: 'live' }, 403);
    assert.equal(calls.length, 0);
    const labelOnly = await submit({ mode: 'live', profileId: 'decision-only', confirmLive: true });
    assert.equal(labelOnly.baseline.decision.status, 'PASS');
    assert.equal(labelOnly.stages.length, 1);
    assert.equal(labelOnly.baseline.requirements[2].check.status, 'UNCHECKED');
    const explanation = explainBlindSpotVerdict(labelOnly);
    const headline = assessTestVerdict(labelOnly.baseline, explanation.rows, labelOnly.referenceDecision, true, true);
    assert.equal(replyVerificationLabel(headline.referenceStatus), null);
    assert.equal(explanation.title, 'Decision label passed · 3 requirements unchecked');
    assert(explanation.rows.every(({ error }) => error === null));
    const linkedPage = await fetch(origin + '/?run=' + labelOnly.id);
    assert.equal(linkedPage.status, 200);
    const coverage = await submit({ mode: 'saved', profileId: 'decision-only', replyId: 'assurance-with-evidence' });
    assert.equal(explainBlindSpotVerdict(coverage).title, 'Coverage gap demonstrated · 1 failed requirement unchecked');
    assert.equal(blindSpotResultSteps(coverage, explainBlindSpotVerdict(coverage).rows)[0].check.field, 'reply');
    const diagnostic = await submit({ caseId: 'clarification', mode: 'saved', replyId: 'unrelated-order-number' });
    assert.equal(explainBlindSpotVerdict(diagnostic).rows[0].error, null);
    assert.equal(diagnostic.checks[0].methods.withChecks.status, 'FAIL');
    assert.equal(diagnostic.knownBlindSpot, null);
    const falseFail = structuredClone(diagnostic);
    falseFail.checks[0].reference.status = 'PASS';
    falseFail.checks[0].methods.withChecks.status = 'FAIL';
    assert.equal(explainBlindSpotVerdict(falseFail).rows[0].error, 'False fail');
    const enhanced = await submit({ mode: 'live', confirmLive: true });
    assert.equal(calls.length, 3);
    assert.deepEqual(enhanced.stages.map(({ role }) => role), ['subject', 'tester']);
    const reopened = await fetch(origin + '/api/blind-spots/current-run/' + enhanced.id);
    assert.equal(reopened.status, 200);
    assert.deepEqual((await reopened.json()).checks.map(({ methods }) => methods.withChecks.status),
      enhanced.checks.map(({ methods }) => methods.withChecks.status));
    assert.equal(calls.length, 3);
    assert.notEqual(enhanced.stages[0].id, enhanced.stages[1].id);
    assert.deepEqual(enhanced.stages.map(({ usage }) => usage.total), [170, 170]);
    assert.equal(enhanced.checks[2].methods.withChecks.status, 'FAIL');
    assert.equal(enhanced.checks[2].reference, null);
    assert.equal(copies[1].id, enhanced.id);
    const download = await fetch(origin + '/runs/' + enhanced.id + '.json');
    const { issueView, caseComplexity, ...artifact } = enhanced;
    assert.equal(caseComplexity.state, 'Observed');
    assert.equal(caseComplexity.group, '2');
    assert.deepEqual(await download.json(), artifact);
    assert(issueView.fields.some(({ field }) => field === 'result'));
    await submit({ mode: 'live', confirmLive: true }, 409, enhanced.id);
    subjectUsable = false;
    const stopped = await submit({ mode: 'live', confirmLive: true });
    assert.equal(stopped.status, 'stopped');
    assert.equal(stopped.stages.length, 1);
    assert.match(stopped.stages[0].error, /per-call limit/);
    assert.equal(blindSpotResultSteps(stopped, explainBlindSpotVerdict(stopped).rows)[0].kind, 'execution');
    assert.equal(calls.length, 4);
    subjectUsable = true;
    const reviewed = await submit({ profileId: testerReviewerId, mode: 'live', confirmLive: true });
    assert.deepEqual(reviewed.stages.map(({ role }) => role), ['subject', 'tester', 'reviewer']);
    assert.equal(new Set(reviewed.stages.map(({ id }) => id)).size, 3);
    assert.deepEqual(reviewed.stages[2].input.initialAssessment, reviewed.stages[1].answer);
    assert.equal(reviewed.checks[2].reviewAction, 'Confirmed');
    assert.equal(reviewed.checks[2].methods.withChecks.status, 'FAIL');
    const comparison = await (await fetch(origin + '/api/request-results?case=headphones-return-and-approval&reply=' + reviewed.id)).json();
    assert.deepEqual(comparison.results.find(({ profile }) => profile.id === profileId).stages[0].answer,
      reviewed.stages[1].answer);
    assert.deepEqual(comparison.results.find(({ profile }) => profile.id === testerReviewerId).stages.map(({ role }) => role),
      ['tester', 'reviewer']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const file of files) rmSync(file, { force: true });
  }
});

test('legacy whole-reply assessments do not establish a current Level 3 result', () => {
  const caseId = 'clarification';
  const replyId = 'unrelated-order-number';
  const paired = (runId, testerCallId) => [
    { caseId, replyId, runId, testerCallId, profileId, assessment: 'False pass' },
    { caseId, replyId, runId, testerCallId, profileId: testerReviewerId, assessment: 'Matches reviewed outcome' },
  ];
  const level = (observations) => blindSpotMenu(null, observations).cases.find(({ id }) => id === caseId).comparisonLevel;
  assert.equal(level(paired('run-a', 'tester-a')), 2);
  assert.equal(level([...paired('run-a', 'tester-a'), ...paired('run-b', 'tester-a')]), 2);
  assert.equal(level([...paired('run-a', 'tester-a'), ...paired('run-b', 'tester-b')]), 2);
  assert.equal(blindSpotMenu(null, [], { patterns: [], repeated: [{ caseId, replyId, distinctPairs: 2 }] })
    .cases.find(({ id }) => id === caseId).comparisonLevel, 3);
});

test('Level 4 cannot combine false verdicts from different replies in one case', () => {
  const caseId = 'unknown-delivery-weekday';
  const patterns = [{ caseId, replyId: 'weekday-unknown-b', pattern: 'Shared error', direction: 'False fail', bothWrong: true }];
  const item = blindSpotMenu(null, [], { patterns, repeated: [] }).cases.find(({ id }) => id === caseId);
  assert.equal(item.comparisonLevel, 3);
});
