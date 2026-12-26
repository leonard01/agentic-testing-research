import assert from 'node:assert/strict';
import test from 'node:test';
import { verificationBaseline } from './verification-baseline.mjs';
import { replayControlReviews, reviewControls } from './baseline-review.mjs';
import contingencies from './workshop-contingencies.json' with { type: 'json' };
import transfers from './workshop-transfers.json' with { type: 'json' };
import round from './workshop-round.json' with { type: 'json' };
import reviews from './baseline-reviews.json' with { type: 'json' };
import { workshopCases } from './workshop-cases.mjs';
import { workshopAssessment } from './workshop-scheduling.mjs';
import { replayWorkshops, workshopCapturesWithReviews } from './workshop-run.mjs';
import { executionCosts } from './profile-usage.mjs';
import { classificationCases, classificationCaptures } from './classification-profile-run.mjs';
import { bundledComparisons } from './request-comparison.mjs';

const depot = workshopCases.find(c => c.caseId === 'ws-depot');
const pair = async () => (await replayWorkshops()).filter(r => r.caseId === depot.caseId);

test('saved baselines count distinct replies, preserve false verdicts and separate RP1 from TP costs', async () => {
  const runs = await workshopCapturesWithReviews();
  const report = verificationBaseline(workshopCases, runs);
  const earlier = verificationBaseline(workshopCases, runs.filter(r =>
    !['contingency', 'transfer', 'identify'].includes(r.trial)));
  const newPairs = new Set(round.trials.map(r => r.caseId)).size;
  assert.equal(report.trials.length, earlier.trials.length + contingencies.trials.length + transfers.trials.length);
  assert.deepEqual([earlier.covered, earlier.trials.length, earlier.paired, earlier.reviewed],
    [20 + newPairs * 2, 21 + round.trials.length, 10 + newPairs, 1 + round.reviews.length]);
  const [a, b] = report.trials.filter(t => t.caseId === depot.caseId);
  assert.equal(a.outcomes[1].assessment, 'False fail');
  assert.equal(b.outcomes[0].assessment, 'False pass');
  for (const row of [a, b]) {
    assert.ok(row.outcomes.slice(0, 3).every(o => o.review === null));
    const { review } = row.outcomes[3];
    assert.equal(review.status, 'Verified');
    assert.equal(review.reliability, 'insufficient');
    assert.equal(review.adequacy, 'defect-detected');
    assert.equal(review.calls.length, 2);
    const run = runs.find(r => r.id === row.runId);
    const v = run.results[3].baselineReview;
    assert.equal(v.stage.input.reference, undefined);
    assert.equal(v.stage.input.initialAssessment, undefined);
    assert.equal(v.stage.dispatched, 0);
    assert.equal(run.perCallLimit, 10000);
    assert.deepEqual(executionCosts(run), run.usage);
    assert.equal(run.usage.review.calls, 0);
  }
  const classification = verificationBaseline(classificationCases(), await classificationCaptures(bundledComparisons()));
  assert.deepEqual([classification.covered, classification.paired, classification.reviewed], [9, 4, 0]);
});

test('one-sided, stale, scripted, incomplete and unpaired evidence cannot establish a baseline', async () => {
  const [a, b] = await pair();
  const summarize = (...runs) => verificationBaseline([depot], runs);
  assert.equal(summarize(a, a, a).trials.length, 1);
  assert.equal(summarize(a, { ...b, mode: 'offline' }, { ...b, subject: {} }, { ...b, status: 'incomplete' },
    { ...b, reference: {} }, { ...b, answer: a.answer }, { ...b, results: b.results.slice(1) }).covered, 1);
  const other = structuredClone(b);
  other.request.fixtureVersion = 'another-version';
  assert.equal(summarize(a, other).paired, 0);
  b.results[3].stages[0] = a.results[3].stages[0];
  assert.equal(summarize(a, b).paired, 0);
  await assert.rejects(reviewControls([a], { ...reviews[0], assessment: workshopAssessment },
    () => assert.fail('unpaired control was sent')), /matching valid and defective/);
});

test('a mismatched review cannot be attributed to another result or prompt', async () => {
  const runs = await pair();
  for (const change of [
    g => { g.controls[0].key = g.controls[1].key; },
    g => { g.controls[0].stages[1].inputKey = 'changed'; },
    g => { g.controls[0].stages[0].usage.response++; },
    g => { g.settings.outputLimit++; },
  ]) {
    const archive = structuredClone(reviews);
    change(archive[0]);
    await assert.rejects(replayControlReviews(runs, archive, workshopAssessment), /Unverified/);
    assert.equal(runs[0].results[3].baselineReview, undefined);
  }
  await replayControlReviews(runs, reviews, workshopAssessment);
  const review = runs[0].results[3].baselineReview;
  review.checks[0].referenceConflict = true;
  const stats = verificationBaseline([depot], runs);
  assert.equal(stats.reviewed, 0);
  assert.equal(stats.paired, 0);
  assert.equal(stats.trials[0].outcomes[3].review.disputed, true);
});
