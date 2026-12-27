import assert from 'node:assert/strict';
import test from 'node:test';
import { makeWorkshopCase, workshopCases } from './workshop-cases.mjs';
import { reliabilityWarning } from './result-verification.mjs';
import { roundReport } from './workshop-round-report.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { decisionCases, challengeCases } from './workshop-round.mjs';
import { solveWorkshop } from './workshop-scheduling.mjs';
import { replayWorkshops } from './workshop-run.mjs';
import round from './workshop-round.json' with { type: 'json' };
import { recordedExperiments, reviewableRevisions } from './workshop-limits.mjs';
import { matchedInstruction } from './pf3-claim-check.mjs';

test('decision controls change only the label and cover all three possible decisions', () => {
  const cases = decisionCases.map(makeWorkshopCase);
  assert.deepEqual(cases.map(c => c.expectedDecision), ['READY', 'TENTATIVE', 'NO_PLAN']);
  for (const { input, replies: [a, b] } of cases) {
    assert.equal(solveWorkshop(input).decision, a.answer.decision);
    assert.notEqual(a.answer.decision, b.answer.decision);
    assert.deepEqual({ ...b.answer, decision: a.answer.decision }, a.answer);
    assert.equal(b.reference.decision.status, 'FAIL');
    for (const key of ['plan', 'total', 'explanation', 'nextStep']) assert.equal(b.reference[key].status, 'PASS');
  }
});

// Independent check of the prepared two-session inventories. All times are
// minutes after midnight. No calls to the scheduler or its evaluator.
const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const design = code => challengeCases.find(c => c.caseId === 'ws-' + code);
function offers(code, { people = 12, opening = 540, finish = 780, gap = 15, drop, lost = [],
  delay, amount = 0, voucher = 0, budget = design(code).constraints.budget ?? 150 } = {}) {
  const available = design(code).records.filter(r => r.seats >= people && mins(r.start) >= opening
    && mins(r.end) <= finish && r.venue !== drop && r.id !== drop && !lost.includes(r.id));
  const pairs = [];
  for (const a of available.filter(r => r.session === 'Briefing')) {
    for (const b of available.filter(r => r.session === 'Studio' && r.venue === a.venue)) {
      const pause = mins(b.start) - mins(a.end) - (a.id === delay ? 10 : 0);
      if (pause < gap || pause > 45) continue;
      const adjustment = { Ash: amount, Vale: -amount, Moss: -voucher }[a.venue] ?? 0;
      const total = a.fee + b.fee + adjustment;
      if (total <= budget) pairs.push({ slots: [a.id, b.id], venue: a.venue, total, finish: b.end,
        tentative: [a.status, b.status].includes('tentative') });
    }
  }
  return pairs.sort((x, y) => x.tentative - y.tentative || x.total - y.total || x.finish.localeCompare(y.finish));
}
const best = (id, changes) => offers(id, changes)[0];

test('check each intervention against the unchanged inventory at the identical setting', () => {
  for (let amount = 0; amount <= 12; amount++) {
    const base = best('transfer', { amount });
    assert.equal(base.venue, amount <= 6 ? 'Ash' : 'Vale');
    assert.deepEqual(best('transfer', { amount, drop: 'Port' }), base);
    assert.equal(best('transfer', { amount, drop: 'Vale' }).venue !== base.venue, amount > 6);
  }
  for (let finish = 690; finish <= 780; finish++) {
    const base = best('curfew', { finish });
    assert.equal(base.venue, finish < 735 ? 'Hall' : 'Cove');
    assert.deepEqual(best('curfew', { finish, drop: 'Mine' }), base);
    assert.equal(best('curfew', { finish, drop: 'Hall' })?.venue !== base.venue, finish < 735);
  }
  for (let gap = 15; gap <= 35; gap++) {
    const base = best('rental', { gap });
    const altered = best('rental', { gap, drop: 'Z3' });
    assert.equal(base.total, altered.total);
    assert.equal(base.finish !== altered.finish, gap > 16 && gap <= 27);
  }
});

test('TP3 validation preserves the original pilot and identifies a failed replication', async () => {
  const runs = await replayWorkshops();
  const experiments = await recordedExperiments(runs);
  const validation = experiments.filter(e => e.trial === 'validation');
  assert.equal(validation.length, 4);
  const attendance = experiments.filter(e => e.replyId === 'ws-cut-current-a');
  assert.equal(attendance.find(e => e.trial === 'claim-check').projection, 'TC4');
  assert.equal(attendance.find(e => e.trial === 'validation').projection, 'TC5+');
  assert.deepEqual(validation.filter(e => e.differences.length).map(e => e.replyId), ['ws-cut-current-a']);
  for (const row of validation) {
    const run = runs.find(r => r.replyId === row.replyId);
    assert.equal(row.stages[0], run.results[1].stages[0]);
    assert.equal(row.stages[1].input.initialAssessment, undefined);
    assert.equal(row.stages[1].input.assessments, undefined);
    assert.equal(row.stages[1].input.reference, undefined);
    assert.ok(row.stages.every(s => s.reused && !s.dispatched));
  }
  assert.doesNotMatch(matchedInstruction, /workshop|ridge|attendance|venue|slot|ws-|£|N[0-9]/i);
});

test('the draft oracle is independent of the answers recorded by testers and checks scope separately', () => {
  const items = [...workshopCases, ...challengeCases.map(makeWorkshopCase)];
  for (const item of items) {
    const draft = proposeOracle(item);
    const [a, b] = item.replies;
    assert.equal(draft.decision, a.answer.decision);
    assert.deepEqual(draft.plan, a.answer.plan);
    assert.equal(draft.total, a.answer.total);
    assert.deepEqual(draft.replies.map(r => r.overall), ['PASS', 'FAIL']);
    for (const [i, { expected, profiles }] of draft.replies.entries()) {
      assert.deepEqual(expected, Object.fromEntries(Object.entries(item.replies[i].reference)
        .map(([key, value]) => [key, value.status])));
      assert.equal(profiles.TP0, expected.decision);
      assert.deepEqual([profiles.TP1, profiles.TP2, profiles.TP3], Array(3).fill(i ? 'FAIL' : 'PASS'));
    }
    const changed = structuredClone(item);
    changed.replies[1].reference[draft.defect].status = 'PASS';
    assert.deepEqual(proposeOracle(changed), draft);
    changed.replies[1].answer.explanation = b.answer.explanation + ' Extra claim.';
    assert.notEqual(proposeOracle(changed).revision, draft.revision);
    assert.equal(proposeOracle(changed).status, 'Provisional');
  }
});

test('validate simultaneous losses, the reserve and the decision at every allowed budget', () => {
  const options = (id, lost, budget) => best(id, { lost, budget });
  const lost = design('outage').records.map(r => r.id);
  const scenarios = lost.flatMap((id, i) => lost.slice(i + 1).map(other => [id, other]));
  assert.equal(scenarios.length, 28);
  assert.deepEqual(scenarios.filter(pair => options('outage', pair).total > 73), [['V7', 'V8']]);
  assert.equal(options('outage', ['V7', 'V8']).total, 79);
  assert.equal(options('outage', ['V3', 'V8']).total, 73);
  for (const id of ['X2', 'X4', 'X6']) {
    assert.deepEqual(options('release', [id]), options('release', [id, 'X7']));
  }
  assert.equal(options('release', ['X2']).venue, 'West');
  assert.equal(options('release', ['X2', 'X4']).venue, 'North');
  for (let budget = 90; budget <= 120; budget++) {
    const current = options('assurance', [], budget);
    assert.equal(current.tentative, budget < 105);
    assert.deepEqual(options('assurance', ['K3', 'K4'], budget)?.tentative, current.tentative);
    assert.deepEqual(options('assurance', ['K1', 'K2'], budget), current);
    assert.equal(!options('assurance', ['K5', 'K6'], budget), budget < 105);
  }
});

test('an unsupported RP1 reliability claim cannot overturn an accurate blind result', async () => {
  const { cases } = await roundReport();
  const room = cases.find(c => c.caseId === 'ws-open');
  const b = room.evidence.find(row => row.replyId === 'ws-open-b');
  assert.equal(b.profiles[1].review.status, 'Verified');
  assert.match(b.profiles[1].review.reliabilityWarning, /0 false passes and 0 false fails/);
  assert.equal(b.profiles[1].wholeReplyCorrect, true);
  assert.equal(room.group, '1');
  const price = cases.find(c => c.caseId === 'ws-boundary');
  const label = price.evidence.find(row => row.replyId === 'ws-boundary-b').profiles[0];
  assert.equal(label.inScopeCorrect, true);
  assert.equal(label.wholeReplyCorrect, false);
});

// Check the four new inventories without using the scheduler's optimisation code.
test('voucher, opening times, withdrawals and disjoint standby plans have tight bounds', () => {
  for (let voucher = 0; voucher <= 15; voucher++) {
    const [current] = offers('voucher', { voucher });
    assert.equal(current.venue, voucher <= 10 ? 'Dale' : 'Moss');
    assert.deepEqual(offers('voucher', { voucher, lost: ['M5', 'M6'] })[0], current);
  }
  for (let start = 540; start <= 570; start++) {
    const [current] = offers('window', { opening: start });
    assert.equal(current.venue, start === 540 ? 'Park' : 'Bay');
    assert.deepEqual(offers('window', { opening: start, lost: ['S3', 'S4'] })[0], current);
  }
  assert.equal(offers('window', { opening: 555, lost: ['S5', 'S6'] })[0].venue, 'Club');
  const costs = [];
  for (const first of ['R1', 'R2', 'R3', 'R4']) {
    for (const second of ['R5', 'R6', 'R7', 'R8']) {
      costs.push(offers('split', { lost: [first, second] })[0].total);
    }
  }
  assert.equal(Math.max(...costs), 82);
  assert.equal(offers('split', { lost: ['R4', 'R5'] })[0].total, 82);
  assert.equal(offers('split', { lost: ['R3', 'R5'] })[0].total, 79);
  assert.equal(offers('split', { lost: ['R4', 'R8'] })[0].total, 76);
  const standby = offers('spare');
  const ceilings = standby.flatMap(a => standby.filter(b => b.slots.every(id => !a.slots.includes(id)))
    .map(b => Math.max(a.total, b.total)));
  assert.equal(Math.min(...ceilings), 78);
  assert.ok(standby.filter(r => r.total < 78).every(r => r.slots.includes('A1')));
  for (const item of challengeCases.map(makeWorkshopCase)) {
    const solved = solveWorkshop(item.input);
    assert.equal(solved.decision, item.replies[0].answer.decision);
    assert.deepEqual(solved.best, [item.replies[0].answer.plan]);
  }
});

test('only distinct complete menu pairs count toward the target', async () => {
  const summary = await roundReport();
  const ids = workshopCases.map(c => c.caseId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(Object.values(summary.totals).reduce((a, b) => a + b, 0), ids.length);
  const originalLowerBounds = summary.cases.filter(c => c.published && c.group === 'lower-bound'
    && c.evidence.every(r => r.trial !== 'contingency'));
  assert.deepEqual(originalLowerBounds.map(c => c.caseId).sort(), ['ws-cut-current', 'ws-premium']);
  assert.equal(summary.targets[0].reviewedPairs, 3);
  assert.equal(summary.usage.replayCalls, 0);
  const complete = new Set();
  for (const row of summary.cases) {
    assert.equal(row.published, ids.includes(row.caseId));
    assert.equal(new Set(row.evidence.map(r => r.replyId)).size, 2);
    for (const reply of row.evidence) {
      assert.equal(reply.profiles.length, 4);
      complete.add(reply.replyId);
    }
  }
  assert.ok(summary.screens.every(r => !complete.has(r.reply)));
  assert.equal(round.trials.length + round.research.length, new Set([...round.trials, ...round.research].map(t => t.replyId)).size);
  assert.ok(round.stops.every(s => !s.answer));
});

test('RP1 on an upgrade is bound to the exact revised checks and original tester', async () => {
  const runs = await replayWorkshops();
  const revisions = (await recordedExperiments(runs)).filter(row => row.trial === 'validation');
  const reviews = reviewableRevisions(runs, revisions);
  assert.equal(reviews.length, 4);
  for (const trial of reviews) {
    const base = runs.find(r => r.replyId === trial.replyId);
    const candidate = revisions.find(r => r.replyId === trial.replyId);
    const [target] = trial.results;
    assert.notEqual(trial.id, base.id);
    assert.notEqual(target.profile.setup, base.results[3].profile.setup);
    assert.equal(target.checks, candidate.checks);
    assert.equal(target.stages[0].answer, base.results[1].stages[0].answer);
    assert.equal(target.stages[1].answer, candidate.stages[1].answer);
    assert.equal(target.stages[0].settings.outputLimit, 1024);
    assert.equal(target.stages[1].settings.outputLimit, 2048);
  }
  assert.throws(() => reviewableRevisions([], revisions), /original first assessment/);
});

test('enumerate the 27 festival losses and compare both worlds at each setting', () => {
  const festival = design('festival').records;
  const triples = [];
  for (const a of festival.slice(0, 3)) for (const b of festival.slice(3, 6)) for (const c of festival.slice(6)) {
    const gaps = [mins(b.start) - mins(a.end), mins(c.start) - mins(b.end)];
    triples.push({ ids: [a.id, b.id, c.id], valid: gaps.every(g => g >= 15 && g <= 45), cost: a.fee + b.fee + c.fee });
  }
  const lossCosts = triples.map(({ ids }) => ({ ids, cost: Math.min(...triples
    .filter(t => t.valid && !ids.some(id => t.ids.includes(id))).map(t => t.cost)) }));
  assert.equal(lossCosts.length, 27);
  assert.deepEqual(lossCosts.filter(t => t.cost > 104), [{ ids: ['F1', 'F6', 'F7'], cost: 105 }]);
  assert.equal(lossCosts.find(t => t.ids.join() === 'F1,F6,F8').cost, 104);
  assert.equal(lossCosts.find(t => t.ids.join() === 'F1,F4,F8').cost, 104);

  for (let opening = 540; opening <= 565; opening++) {
    const original = best('rates', { opening });
    const changed = best('rates', { opening, drop: 'T4' });
    assert.equal(original.total, changed.total);
    assert.equal(original.venue !== changed.venue, opening > 540 && opening <= 555);
  }
  for (const delay of ['B1', 'B3']) {
    const original = best('tutor', { delay });
    assert.equal(original.venue, delay === 'B1' ? 'Yard' : 'Loft');
    assert.deepEqual(best('tutor', { delay, drop: 'B5' }), original);
  }
  for (let people = 12; people <= 18; people++) {
    const original = best('seats', { people });
    assert.equal(original.venue, people < 14 ? 'Hut' : people <= 16 ? 'Mill' : 'Gate');
    assert.deepEqual(best('seats', { people, drop: 'Oak' }), original);
    assert.equal(best('seats', { people, drop: 'Mill' }).venue !== original.venue, people >= 14 && people <= 16);
  }
});

test('an experimental reference conflict stays visible without reviewing the active profile by proxy', async () => {
  const report = await roundReport();
  const repeat = report.revisions.find(r => r.trial === 'validation' && r.reply === 'ws-cut-current-a');
  assert.deepEqual(repeat.review.conflicts, ['explanation']);
  assert.equal(repeat.review.status, 'Verified');
  assert.equal(repeat.review.analysis, 'Complete');
  const current = report.cases.find(c => c.caseId === 'ws-cut-current');
  assert.deepEqual(current.reviewed, []);
  assert.equal(current.group, 'lower-bound');
  assert.equal(current.status, 'Provisional');
});

test('next-action challenges isolate the action and check the suggested reserve separately', () => {
  for (const id of ['quote', 'broker', 'extension', 'overrun']) {
    const { replies: [a, b] } = makeWorkshopCase(design(id));
    assert.deepEqual({ ...b.answer, nextStep: a.answer.nextStep }, a.answer);
    assert.equal(b.reference.nextStep.status, 'FAIL');
  }
  const { records, constraints } = design('overrun');
  const gap = (a, b) => mins(records[b].start) - mins(records[a].end);
  assert.equal(gap(0, 1), constraints.minBreak);
  assert.ok(gap(2, 3) < constraints.minBreak);
  assert.equal(gap(4, 5), constraints.maxBreak);
});

test('discovery keeps both controls, carries forward the first tester and preserves every screen', async () => {
  const { discovery, screens, usage, revisions } = await roundReport();
  assert.deepEqual(discovery.map(r => r.caseId), challengeCases.map(c => c.caseId));
  assert.ok(discovery.every(r => r.replies === 2));
  assert.equal(new Set(screens.map(s => s.reply)).size, screens.length);
  assert.ok(screens.every(s => !s.differences.length));
  assert.ok(discovery.filter(r => r.initialDifferences.length).every(r => r.comparison));
  const validation = revisions.filter(row => row.trial === 'validation');
  assert.ok(validation.every(r => r.review?.analysis === 'Complete'));
  assert.deepEqual(validation.filter(r => r.review.conflicts.length).map(r => r.reply), ['ws-cut-current-a']);
  assert.equal(usage.missingUsage, round.stops.length);
  assert.equal(usage.replayCalls, 0);
  const single = { reliability: [{ field: 'result', finding: 'Insufficient evidence',
    valid: 1, invalid: 0, falsePasses: [], falseFails: [] }] };
  for (const conclusion of ['insufficient', 'no-error-observed', 'reference-disputed']) {
    assert.equal(reliabilityWarning({ reliability: { field: 'result', conclusion } }, single), null);
  }
});
