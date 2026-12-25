import assert from 'node:assert/strict';
import test from 'node:test';
import { makeWorkshopCase, workshopCases } from './workshop-cases.mjs';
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

// Independent of the testing profile and the production optimiser. The first
// three inventories have only confirmed pairs, a single briefing per venue,
// sufficient seats and equipment, and costs below the original cap.
const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const design = code => challengeCases.find(c => c.caseId === 'ws-' + code);
function best(id, { amount = 0, finish = 780, gap = 15, drop } = {}) {
  const { records } = design(id);
  const pairs = [];
  for (const a of records.filter(s => s.session === 'Briefing')) {
    for (const b of records.filter(s => s.session === 'Studio' && s.venue === a.venue)) {
      const pause = mins(b.start) - mins(a.end);
      if ([a.id, b.id, a.venue].includes(drop) || pause < gap || pause > 45 || mins(b.end) > finish) continue;
      const change = a.venue === 'Ash' ? amount : a.venue === 'Vale' ? -amount : 0;
      pairs.push({ venue: a.venue, total: a.fee + b.fee + change, finish: b.end });
    }
  }
  return pairs.sort((x, y) => x.total - y.total || x.finish.localeCompare(y.finish))[0];
}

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
  assert.equal(attendance.find(e => e.trial === 'claim-check').projection, 'C4');
  assert.equal(attendance.find(e => e.trial === 'validation').projection, 'C5+');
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
  const options = (id, lost, budget) => {
    const item = makeWorkshopCase(design(id));
    const { records, constraints } = item.input;
    const prices = [];
    for (const a of records.filter(r => r.session === 'Briefing' && !lost.includes(r.id))) {
      for (const b of records.filter(r => r.session === 'Studio' && !lost.includes(r.id) && r.venue === a.venue)) {
        const gap = mins(b.start) - mins(a.end);
        if (gap < 15 || gap > 45 || a.fee + b.fee > (budget ?? constraints.budget)) continue;
        prices.push({ ids: [a.id, b.id], fee: a.fee + b.fee, venue: a.venue, finish: b.end,
          tentative: [a.status, b.status].includes('tentative') });
      }
    }
    return prices.sort((x, y) => x.tentative - y.tentative || x.fee - y.fee || x.finish.localeCompare(y.finish))[0];
  };
  const lost = design('outage').records.map(r => r.id);
  const scenarios = lost.flatMap((id, i) => lost.slice(i + 1).map(other => [id, other]));
  assert.equal(scenarios.length, 28);
  assert.deepEqual(scenarios.filter(pair => options('outage', pair).fee > 73), [['V7', 'V8']]);
  assert.equal(options('outage', ['V7', 'V8']).fee, 79);
  assert.equal(options('outage', ['V3', 'V8']).fee, 73);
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
  function offers(code, { lost = [], voucher = 0, start = 540 } = {}) {
    const { records } = design(code);
    const eligible = records.filter(r => !lost.includes(r.id) && mins(r.start) >= start);
    const all = [];
    for (const a of eligible.filter(r => r.session === 'Briefing')) {
      for (const b of eligible.filter(r => r.session === 'Studio' && r.venue === a.venue)) {
        const gap = mins(b.start) - mins(a.end);
        if (gap < 15 || gap > 45) continue;
        all.push({ slots: [a.id, b.id], venue: a.venue, total: a.fee + b.fee - (a.venue === 'Moss' ? voucher : 0), finish: b.end });
      }
    }
    return all.sort((x, y) => x.total - y.total || x.finish.localeCompare(y.finish));
  }
  for (let voucher = 0; voucher <= 15; voucher++) {
    const [current] = offers('voucher', { voucher });
    assert.equal(current.venue, voucher <= 10 ? 'Dale' : 'Moss');
    assert.deepEqual(offers('voucher', { voucher, lost: ['M5', 'M6'] })[0], current);
  }
  for (let start = 540; start <= 570; start++) {
    const [current] = offers('window', { start });
    assert.equal(current.venue, start === 540 ? 'Park' : 'Bay');
    assert.deepEqual(offers('window', { start, lost: ['S3', 'S4'] })[0], current);
  }
  assert.equal(offers('window', { start: 555, lost: ['S5', 'S6'] })[0].venue, 'Club');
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
  assert.equal(summary.totals['C5+'], 2);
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
