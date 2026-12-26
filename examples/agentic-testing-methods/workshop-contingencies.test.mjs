import assert from 'node:assert/strict';
import test from 'node:test';
import archive from './workshop-contingencies.json' with { type: 'json' };
import { replayWorkshops, workshopCapturesWithReviews, replayCrewClarification } from './workshop-run.mjs';
import { replayControlReviews } from './baseline-review.mjs';
import { workshopAssessment } from './workshop-scheduling.mjs';
import { roundReport } from './workshop-round-report.mjs';
import { pf3Profile } from './pf3.mjs';
import { contingencyCases, clarifiedCrewPair } from './workshop-cases.mjs';
import { proposeOracle } from './workshop-oracle.mjs';

const find = id => contingencyCases.find(item => item.caseId === 'ws-' + id);
const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

// Independent enumeration over the two-session, all-confirmed inventories.
// No production solver, tester outputs or references enter this calculation.
function pairs({ input: { records, constraints: c } }) {
  const usable = (s, i) => s.session === c.sessions[i].name && s.equipment.includes(c.sessions[i].equipment)
    && s.status === 'confirmed' && s.seats >= c.people && s.start >= c.start && s.end <= c.finish;
  const result = [];
  for (const a of records.filter(s => usable(s, 0))) {
    for (const b of records.filter(s => usable(s, 1))) {
      const gap = minutes(b.start) - minutes(a.end);
      if (a.venue !== b.venue || gap < c.minBreak || gap > c.maxBreak || a.fee + b.fee > c.budget) continue;
      result.push({ ids: [a.id, b.id], venue: a.venue, fee: a.fee + b.fee, end: b.end });
    }
  }
  return result.sort((x, y) => x.fee - y.fee || x.end.localeCompare(y.end));
}

test('each pair preserves the optimal decision, plan, price and action and isolates reasoning', () => {
  assert.equal(contingencyCases.length, 3);
  for (const item of contingencyCases) {
    const [a, b] = item.replies;
    const draft = proposeOracle(item);
    const [best] = pairs(item);
    assert.equal(item.expectedDecision, 'READY');
    assert.deepEqual([draft.decision, draft.plan, draft.total], ['READY', best.ids, best.fee]);
    assert.deepEqual([a.answer.decision, a.answer.plan, a.answer.total], ['READY', best.ids, best.fee]);
    assert.notEqual(a.answer.explanation, b.answer.explanation);
    assert.deepEqual({ ...b.answer, explanation: a.answer.explanation }, a.answer);
    for (const [i, reply] of item.replies.entries()) {
      const expected = { decision: 'PASS', plan: 'PASS', total: 'PASS', explanation: i ? 'FAIL' : 'PASS', nextStep: 'PASS' };
      assert.deepEqual(draft.replies[i].expected, expected);
      assert.deepEqual(Object.fromEntries(Object.entries(reply.reference).map(([f, r]) => [f, r.status])), expected);
    }
  }
});

test('Willow wins exactly once in the 13 allowed transfers, on finish time', () => {
  const options = pairs(find('subsidy'));
  const winners = Array.from({ length: 13 }, (_, x) => {
    const costs = options.map(p => ({ ...p, fee: p.fee + ({ Oak: x, Willow: 0, Fern: -x })[p.venue] }));
    if (x === 6) assert.deepEqual(costs.map(p => p.fee), [105, 105, 105]);
    assert.equal(costs.every(p => p.fee <= find('subsidy').input.constraints.budget), true);
    return costs.sort((a, b) => a.fee - b.fee || a.end.localeCompare(b.end))[0].venue;
  });
  assert.deepEqual(winners, [...Array(6).fill('Oak'), 'Willow', ...Array(6).fill('Fern')]);
});

test('committing before the loss costs £100 while full replanning costs £85', () => {
  const options = pairs(find('advance'));
  const costs = ['B1', 'B2'].map(fixed => ['S1', 'S2', 'S3'].map(lost =>
    options.find(p => p.ids[0] === fixed && p.ids[1] !== lost).fee));
  assert.deepEqual(costs, [[100, 85, 85], [85, 85, 105]]);
  assert.equal(Math.min(...costs.map(row => Math.max(...row))), 100);
  assert.equal(Math.max(...costs[0].map((fee, i) => Math.min(fee, costs[1][i]))), 85);
});

test('the £102 scenario is excluded and the nine possible crew losses require £97', () => {
  const options = pairs(find('crews'));
  assert.equal(options.length, 9);
  const cheapest = (x, y) => options.find(p => !p.ids.includes(x) && !p.ids.includes(y)).fee;
  const losses = ['H1', 'H3', 'J1'].flatMap(x => ['H2', 'J2', 'J3'].map(y => [x, y, cheapest(x, y)]));
  assert.equal(losses.length, 9);
  assert.deepEqual(losses.filter(([, , fee]) => fee >= 97), [['J1', 'J2', 97]]);
  assert.equal(cheapest('H1', 'J1'), 102);
});

test('each contingency reply has an exact paired comparison using the active TP3', async () => {
  const runs = (await replayWorkshops()).filter(r => r.trial === 'contingency');
  const expected = contingencyCases.flatMap(c => c.replies.map(r => r.id));
  assert.deepEqual(runs.map(r => r.replyId), expected);
  for (const run of runs) {
    const [zero, one, two, three] = run.results;
    assert.equal(run.status, 'complete');
    assert.equal(run.mode, 'captured');
    assert.equal(zero.stages.length, 0);
    assert.equal(three.profile.setup, pf3Profile.setup);
    assert.equal(one.stages[0].id, two.stages[0].id);
    assert.equal(one.stages[0].id, three.stages[0].id);
    assert.deepEqual(two.stages[1].input.initialAssessment, one.stages[0].answer);
    assert.equal(three.stages[1].input.initialAssessment, undefined);
    assert.equal(three.stages[1].input.assessments, undefined);
    assert.ok(run.results.every(r => r.stages.every(s => s.reused && !s.dispatched && !s.input.reference)));
    const disputes = three.checks.filter(c => c.disagreement).map(c => c.field);
    assert.equal(three.stages.length, disputes.length ? 3 : 2);
    if (disputes.length) assert.deepEqual(three.stages[2].input.requirements.map(r => r.field), disputes);
  }
  const changed = structuredClone(archive.trials);
  changed[0].stages[1].inputKey = changed[1].stages[1].inputKey;
  await assert.rejects(replayWorkshops(changed), /input changed/);
});

test('RP1 reviews each model profile separately without changing any findings', async () => {
  const saved = (await workshopCapturesWithReviews()).filter(r => r.trial === 'contingency');
  const original = await replayWorkshops(archive.trials);
  const calls = new Set();
  assert.equal(archive.reviews.length, 9);
  for (const [i, run] of saved.entries()) {
    assert.equal(run.results[0].baselineReview, undefined);
    for (const [index, result] of run.results.entries()) {
      assert.deepEqual(result.headline, original[i].results[index].headline);
      assert.deepEqual(result.checks, original[i].results[index].checks);
      if (index === 0) continue;
      const review = result.baselineReview;
      assert.equal(review.stage.input.reference, undefined);
      assert.equal(review.stage.input.initialAssessment, undefined);
      assert.equal(review.analysis.attempts.length, 1);
      const [analysis] = review.analysis.attempts;
      assert.equal(analysis.input.testDesign.profile.id, result.profile.id);
      assert.equal(analysis.input.testDesign.selectedRun, run.id);
      assert.equal(review.checks.length, 5);
      for (const stage of [review.stage, analysis]) {
        assert.equal(stage.dispatched, 0);
        assert.ok(stage.usable && stage.reused);
        calls.add(stage.id);
      }
    }
  }
  assert.equal(calls.size, 36);
  const swapped = structuredClone(archive.reviews[0]);
  swapped.profileId = archive.reviews[1].profileId;
  await assert.rejects(replayControlReviews(original, [swapped], workshopAssessment), /Unverified baseline recording/);
  const { contingency } = await roundReport();
  assert.equal(contingency.testing.completed, archive.trials.flatMap(t => t.stages).length);
  assert.equal(contingency.rp1.completed, calls.size);
  assert.equal(contingency.total.recordedTokens, contingency.testing.recordedTokens + contingency.rp1.recordedTokens);
  assert.equal(contingency.total.replayCalls, 0);
});

test('a correct TP3 verdict can coexist with a false assertion in a blind rationale', async () => {
  const runs = await workshopCapturesWithReviews();
  const result = runs.find(r => r.replyId === 'ws-advance-b').results[3];
  const check = result.checks.find(c => c.field === 'explanation');
  assert.equal(check.verdict.status, 'FAIL');
  assert.equal(check.disagreement, false);
  assert.match(check.independent[1].reason, /£105 if S2 is withdrawn/);
  const review = result.baselineReview;
  const finding = review.checks.find(c => c.field === 'explanation');
  assert.equal(finding.reviewStatus, 'FAIL');
  assert.match(finding.explanation, /£105 if S3 is withdrawn/);
  assert.equal(review.status, 'Verified');
  assert.ok(!JSON.stringify(review.stage.input).includes(check.independent[1].reason));
});

test('the clarification changes only the explanation and reuses B solely for context', async () => {
  const [original, partner] = find('crews').replies;
  const [variant, same] = clarifiedCrewPair().replies;
  assert.equal(same, partner);
  assert.deepEqual(variant.reference, original.reference);
  assert.deepEqual(variant.answer, { ...original.answer, explanation: original.answer.explanation
    .replace('Red must leave H1 or J1', 'Red must leave at least one of H1 and J1 available, possibly both') });
  const saved = await replayCrewClarification();
  assert.equal(saved.originalReplyId, original.id);
  assert.equal(saved.replyId, variant.id);
  const runs = await replayWorkshops();
  assert.ok(!runs.some(r => r.replyId === variant.id));
  const context = runs.find(r => r.replyId === partner.id);
  for (const result of saved.results.slice(1)) {
    const review = result.baselineReview;
    assert.equal(review.analysis.attempts[0].input.testDesign.profile.id, result.profile.id);
    assert.deepEqual(review.analysis.evidence.trials.map(t => t.id).sort(), [saved.id, context.id].sort());
  }
  assert.ok(archive.clarification.reviews.every(r => r.contextRunId === context.id));
  const summary = await roundReport();
  assert.equal(summary.clarification.rp1.completed, 6);
  assert.equal(summary.clarification.testing.completed, archive.clarification.trials[0].stages.length);
  assert.equal(summary.clarification.evidence.replyId, variant.id);
  assert.equal(summary.cases.filter(c => c.caseId === 'ws-crews').length, 1);
});
