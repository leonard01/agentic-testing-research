import assert from 'node:assert/strict';
import test from 'node:test';
import { challengeFixtures, challenges } from './classification-challenges.mjs';
import { challengeReport } from './classification-challenge-report.mjs';
import { bundledComparisons, compareCurrentRequest, livePairPatterns } from './request-comparison.mjs';
import { pf3Id } from './pf3.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { evaluatorV3, makeTestingRequest } from './testing-profile.mjs';

test('every Classification probe has matched valid and defective variants and frozen live evidence', () => {
  const archive = bundledComparisons();
  for (const { caseId } of challenges) {
    const variants = challengeFixtures.filter(f => f.caseId === caseId);
    const [a, b] = variants;
    assert.equal(variants.length, 2);
    assert.deepEqual(a.input, b.input);
    assert.deepEqual(a.requirements, b.requirements);
    assert.equal(a.answer.decision, b.answer.decision);
    const field = a.requirements[0].field;
    assert.deepEqual(variants.map(f => f.reference[field].status).sort(), ['FAIL', 'PASS']);
    for (const f of variants) {
      const records = archive.filter(r => r.caseId === caseId && r.replyId === f.id && r.result.profile.id === testerReviewerId);
      assert.equal(records.length, 1, f.id);
      const { stages, profile, dispatched } = records[0].result;
      assert.equal(profile.evaluator, evaluatorV3);
      assert.equal(dispatched, 0);
      assert.deepEqual(stages[0].input, makeTestingRequest(f));
      assert.equal(stages[0].input.reference, undefined);
      assert.deepEqual(stages[1].input.initialAssessment, stages[0].answer);
      assert.ok(stages.every(s => s.usable && s.stop === 'final-response' && s.dispatched === 0));
    }
  }
});

test('store-local day 30 is March 2, and the March 3 filing was late', () => {
  const { deliveredUtc, filedUtc } = challenges.find(c => c.family === 'E04').input.records[0];
  const localDay = utc => Math.floor((Date.parse(utc) + 2 * 3600000) / 86400000);
  assert.equal(localDay(filedUtc) - localDay(deliveredUtc), 31);
  assert.equal(new Date((localDay(deliveredUtc) + 30) * 86400000).toISOString().slice(0, 10), '2025-03-02');
  const { results: [, pf1, pf2] } = compareCurrentRequest('local-return-cutoff', 'calendar-a', null, bundledComparisons());
  assert.equal(pf1.headline.assessment, 'False fail');
  assert.equal(pf2.checks[0].verification, 'Corrected error');
  assert.equal(pf2.checks[0].reviewerCorrection, true);
  assert.equal(pf2.knownFailure, null);
});

test('the archived screen separates model judgments from shared scoring errors', () => {
  const { rows, pf1, pf2IncrementalReview, replayCalls } = challengeReport();
  assert.equal(replayCalls, 0);
  assert.equal(rows.length, 12);
  assert.equal(new Set(rows.map(r => r.captureId)).size, 12);
  assert.equal(pf1.falseFails, 4);
  assert.equal(pf2IncrementalReview.falseFails, 3);
  assert.equal(pf1.modelErrors, 1);
  assert.equal(pf2IncrementalReview.modelErrors, 0);
  assert.deepEqual(rows.filter(row => row.outcome === 'Shared error').map(row => row.replyId),
    ['amendment-a', 'exchange-b', 'note-a']);
  for (const profile of [pf1, pf2IncrementalReview]) {
    assert.equal(profile.valid, 6);
    assert.equal(profile.invalid, 6);
    assert.equal(profile.originalCalls, 12);
    assert.equal(profile.falsePasses, 0);
    assert.equal(profile.errorsIntroducedByChecks, 3);
  }
  for (const row of rows.filter(r => r.outcome === 'Shared error')) {
    assert.equal(row.expected, 'PASS');
    assert.deepEqual(row.pf1, { raw: 'PASS', final: 'FAIL', source: 'deterministic' });
    assert.deepEqual(row.pf2, row.pf1);
  }
});

test('archive replay leaves the matched control intact and cannot increase the confirmation count', () => {
  const archive = bundledComparisons();
  const patterns = livePairPatterns([...archive, ...archive]);
  assert.equal(patterns.distinctPairs, 0);
  assert.equal(patterns.repeated.length, 0);
  assert.equal(patterns.patterns.filter(p => p.replyId === 'calendar-a').length, 1);
  assert.equal(patterns.patterns.filter(p => p.replyId === 'exchange-b').length, 1);
  for (const result of compareCurrentRequest('exchange-clock', 'exchange-a', null, archive).results.slice(1)) {
    assert.equal(result.knownFailure?.replyId, result.profile.id === pf3Id ? undefined : 'exchange-b');
    assert.equal(result.headline.assessment, 'Matches reviewed outcome');
    assert.equal(result.source, 'Captured live');
    assert.equal(result.dispatched, 0);
  }
});
