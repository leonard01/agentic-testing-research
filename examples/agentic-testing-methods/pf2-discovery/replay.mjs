import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { discoveryCases, discoveryFixtures } from './fixtures.mjs';
import captures from './observations.json' with { type: 'json' };
import { evaluatorV3, evaluateSavedReply, makeTestingRequest } from '../testing-profile.mjs';
import { assessTesterReview, makeReviewerRequest } from '../tester-reviewer.mjs';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fixtures = new Map(discoveryFixtures.map(f => [f.id, f]));
const decided = value => ['PASS', 'FAIL'].includes(value);

export function replayTrial(record) {
  const { trial, replyId, transportTimeoutMs, referenceRevision, stages } = record;
  const fixture = fixtures.get(replyId);
  assert(fixture, 'Unknown reply ' + replyId);
  assert.equal(referenceRevision, digest(fixture.reference), 'Reference changed for ' + replyId);
  const [tester, reviewer] = stages;
  assert.deepEqual(stages.map(s => s.role), reviewer ? ['tester', 'reviewer'] : ['tester']);
  assert.equal(tester.inputHash, digest(makeTestingRequest(fixture)), 'Tester input changed for ' + replyId);
  if (reviewer) {
    assert(tester.usable && tester.answer);
    const request = makeReviewerRequest(fixture, tester.answer);
    assert.equal(reviewer.inputHash, digest(request), 'Reviewer input or parent changed for ' + replyId);
  }

  // A stopped tester or reviewer is an execution gap, even if a headline says Fail.
  const first = evaluateSavedReply(fixture, tester.usable ? tester.answer : null, {}, evaluatorV3);
  assert.equal(first.baseline.decision.status, 'PASS');
  assert.equal(first.checks.length, 1);
  const [check] = first.checks;
  const final = reviewer && assessTesterReview(fixture, tester, reviewer, evaluatorV3).checks[0];
  const expected = check.reference.status;
  const pf1 = check.methods.withChecks.status;
  const pf2 = final?.methods.withChecks.status ?? 'SKIPPED';
  const complete = Boolean(tester.usable && reviewer?.usable && decided(pf1) && decided(pf2));
  const result = !complete ? 'Incomplete' : pf2 === expected ? 'Match'
    : expected === 'PASS' ? 'False fail' : 'False pass';
  return {
    trial, replyId, transportTimeoutMs, field: check.field, expected, complete, result,
    tester: check.finding?.verdict ?? null, pf1, pf1Source: check.methods.withChecks.source,
    reviewer: final?.finding?.verdict ?? null, pf2, pf2Source: final?.methods.withChecks.source ?? null,
    verification: final?.verification ?? 'Unresolved',
  };
}

function summarize(rows, stages) {
  const completed = rows.filter(row => row.complete);
  const totals = stages.map(s => s.usage?.total).filter(Number.isSafeInteger);
  const count = predicate => completed.filter(predicate).length;
  return {
    attempts: rows.length, completed: completed.length, incomplete: rows.length - completed.length,
    distinctCompletedReplies: new Set(completed.map(row => row.replyId)).size,
    valid: count(r => r.expected === 'PASS'), invalid: count(r => r.expected === 'FAIL'),
    pf1ErrorsOnCompletedPairs: count(r => r.pf1 !== r.expected),
    pf2FalseFails: count(r => r.result === 'False fail'), pf2FalsePasses: count(r => r.result === 'False pass'),
    rawReviewerErrors: count(r => r.reviewer !== r.expected),
    originalCalls: stages.length, missingUsage: stages.length - totals.length,
    reportedTokens: totals.length ? totals.reduce((sum, n) => sum + n, 0) : null,
    largestReportedCall: totals.length ? Math.max(...totals) : null,
  };
}

export function discoveryReport() {
  assert.equal(captures.evaluator, evaluatorV3);
  const { trials } = captures;
  assert.equal(new Set(trials.map(t => t.trial)).size, trials.length, 'Duplicate trial number');
  const rows = trials.map(replayTrial);
  const complete = new Set(rows.filter(r => r.complete).map(r => r.replyId));
  const stages = trials.flatMap(t => t.stages);
  const groups = [...new Set(trials.map(t => t.transportTimeoutMs))];
  return {
    sourceRevision: captures.sourceRevision, evaluator: captures.evaluator, replayCalls: 0,
    cases: discoveryCases.length, replies: discoveryFixtures.length,
    catalogueFamilies: new Set(discoveryCases.map(c => c.family[0])).size,
    bothSidesComplete: discoveryCases.filter(c => c.variants.every(v => complete.has(v.id))).length,
    unresolvedReplies: discoveryFixtures.map(f => f.id).filter(id => !complete.has(id)),
    byTimeout: groups.map(transportTimeoutMs => {
      const matches = t => t.transportTimeoutMs === transportTimeoutMs;
      return { transportTimeoutMs, ...summarize(rows.filter(matches), trials.filter(matches).flatMap(t => t.stages)) };
    }),
    total: summarize(rows, stages), rows,
  };
}

if (import.meta.main) {
  const report = discoveryReport();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    const { rows, ...summary } = report;
    console.log(JSON.stringify(summary, null, 2));
    console.table(rows.filter(r => r.result !== 'Match'), ['trial', 'replyId', 'tester', 'reviewer', 'result']);
  }
}
