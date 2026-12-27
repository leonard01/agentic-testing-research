import test from 'node:test';
import assert from 'node:assert/strict';
import { probes } from './workshop-probes.mjs';
import { makeWorkshopCase, workshopCases, workshopFixture } from './workshop-cases.mjs';
import { solveWorkshop } from './workshop-scheduling.mjs';
import { wordingExample } from './workshop-wording.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { replayScreen, replacementAudit, workshopStudy } from './workshop-study.mjs';
import archive from './workshop-followup.json' with { type: 'json' };

const cases = probes.map(makeWorkshopCase);
const input = code => cases.find(c => c.caseId === 'ws-' + code).input;

// Counterfactual witnesses are for checking references, never supplied to a tester.
test('every discovery pair holds the base decision, plan, records, total and action fixed', () => {
  for (const item of cases) {
    const [a, b] = item.replies;
    const expected = solveWorkshop(item.input);
    assert.equal(a.answer.decision, expected.decision);
    assert.deepEqual(expected.best, [a.answer.plan]);
    assert.equal(a.answer.total, item.input.records.filter(r => a.answer.plan.includes(r.id)).reduce((v, r) => v + r.fee, 0));
    assert.deepEqual({ ...a.answer, explanation: b.answer.explanation }, b.answer);
    assert.notEqual(a.answer.explanation, b.answer.explanation);
    assert.equal(a.reference.explanation.status, 'PASS');
    assert.equal(b.reference.explanation.status, 'FAIL');
    assert.ok(b.reference.explanation.reason);
    for (const reply of [a, b]) {
      const request = makeTestingRequest(workshopFixture(item, reply));
      assert.doesNotMatch(JSON.stringify(request), /"reference"|"expectedDecision"/);
    }
  }
});

test('reassigning the subsidy creates a unique interior winner even at equal prices', () => {
  const base = input('tariff');
  const winners = Array.from({ length: 11 }, (_, pounds) => {
    const records = base.records.map(r => ({ ...r, fee: r.fee + (r.id === 'R2' ? pounds : r.id === 'R6' ? -pounds : 0) }));
    return solveWorkshop({ ...base, records }).best.map(plan => plan[0]).join(',');
  });
  assert.deepEqual(winners, [...Array(5).fill('R1'), 'R3', ...Array(5).fill('R5')]);
});

test('moving a break window leaves exactly one uncovered minute', () => {
  const base = input('interval');
  const missed = [];
  for (let m = 15; m <= 35; m++) {
    const constraints = { ...base.constraints, minBreak: m, maxBreak: m + 10 };
    if (solveWorkshop({ ...base, constraints }).decision === 'NO_PLAN') missed.push(m);
  }
  assert.deepEqual(missed, [26]);
});

test('the fixed briefing must survive every possible studio loss', () => {
  const base = input('commit');
  const starts = base.records.filter(r => r.session === 'Briefing');
  const ends = base.records.filter(r => r.session === 'Studio');
  const safe = starts.filter(s => ends.every(lost => {
    const records = [s, ...ends.filter(t => t.id !== lost.id)];
    return solveWorkshop({ ...base, records }).decision === 'READY';
  }));
  assert.deepEqual(safe.map(s => s.id), ['K2']);
});

test('one additional attendee changes the winner twice', () => {
  const base = input('numbers');
  const winners = Array.from({ length: 9 }, (_, extra) =>
    solveWorkshop({ ...base, constraints: { ...base.constraints, people: 12 + extra } }).best[0][0]);
  assert.deepEqual(winners, ['N1', 'N1', 'N1', 'N3', 'N5', 'N5', 'N5', 'N5', 'N5']);
});

test('holding attendance fixed separates the effects of removing a venue on price and finish', () => {
  for (const key of ['cut-current', 'fee-current']) {
    assert.equal(input(key).request, input('growth').request);
    assert.notEqual(input(key).request, input('numbers').request);
    assert.match(input(key).request, /price advantage .*current size/);
  }
  assert.equal(cases.find(c => c.caseId === 'ws-cut-current').replies[0].answer.explanation,
    cases.find(c => c.caseId === 'ws-growth').replies[1].answer.explanation);
  const compare = (code, venue) => {
    const base = input(code);
    const change = { winner: [], fee: [], finish: [] };
    for (let people = 12; people <= 20; people++) {
      const plan = records => {
        const { best: [winner] } = solveWorkshop({ records, constraints: { ...base.constraints, people } });
        const [a, b] = winner.map(id => records.find(r => r.id === id));
        return { winner: a.venue, fee: a.fee + b.fee, finish: b.end };
      };
      const before = plan(base.records);
      const after = plan(base.records.filter(r => r.venue !== venue));
      for (const key of Object.keys(change)) if (before[key] !== after[key]) change[key].push(people);
    }
    return change;
  };
  assert.deepEqual(compare('fee-current', 'Ridge'), { winner: [15], fee: [], finish: [15] });
  assert.deepEqual(compare('cut-current', 'Ridge'), { winner: [], fee: [], finish: [] });
  assert.deepEqual(compare('cut-current', 'Farm').winner, [15, 16, 17, 18, 19, 20]);
  assert.deepEqual(compare('fee-only', 'Ridge'), { winner: [15], fee: [], finish: [15] });
  assert.deepEqual(compare('cut', 'Ridge'), { winner: [], fee: [], finish: [] });
  assert.deepEqual(compare('cut', 'Farm').winner, [15, 16, 17, 18, 19, 20]);
});

test('a 46-minute gap rules out retaining the selected briefing', () => {
  const base = input('switch');
  const records = base.records.filter(r => r.id !== 'M2');
  const fixed = records.filter(r => r.session !== 'Briefing' || r.id === 'M1');
  assert.equal(solveWorkshop({ ...base, records: fixed }).decision, 'NO_PLAN');
  assert.deepEqual(solveWorkshop({ ...base, records }).best, [['M5', 'M6']]);
});

test('mixing available Oak slots can beat both apparent packages', () => {
  const base = input('pairing');
  const records = base.records.filter(r => r.venue !== 'Park')
    .map(r => ({ ...r, fee: r.fee - (r.session === 'Studio' ? 10 : 0) }));
  assert.deepEqual(solveWorkshop({ ...base, records }).best, [['S7', 'S4']]);
});

test('independent enumeration verifies the standby count, insurance bound and the disjoint backup witnesses', () => {
  const base = input('standby');
  const sessions = base.constraints.sessions.map(s => base.records.filter(r => r.session === s.name));
  const time = t => Date.parse('2000-01-01T' + t + ':00Z') / 60000;
  const follows = (a, b) => {
    const gap = time(b.start) - time(a.end);
    return gap >= 15 && gap <= 45;
  };
  const feasible = [];
  for (const a of sessions[0]) for (const b of sessions[1]) for (const c of sessions[2]) {
    const cost = a.fee + b.fee + c.fee;
    if (cost <= 130 && follows(a, b) && follows(b, c)) feasible.push({ ids: [a.id, b.id, c.id], cost });
  }
  assert.deepEqual(input('backups').records, base.records);
  assert.deepEqual(input('cover').records, base.records);
  assert.deepEqual(input('premium').records, base.records);
  assert.deepEqual(input('exposure').records, base.records);
  const main = ['J2', 'J7', 'J12'];
  const backups = feasible.filter(p => !p.ids.some(id => main.includes(id)));
  assert.deepEqual(backups.map(p => p.ids.join('/')).sort(), [
    'J1/J5/J9', 'J1/J6/J10', 'J1/J6/J9', 'J1/J8/J10', 'J1/J8/J9', 'J4/J8/J9',
  ]);
  const disjoint = (a, b) => !a.ids.some(id => b.ids.includes(id));
  const cheapest = backups.toSorted((a, b) => a.cost - b.cost)[0];
  assert.equal(cheapest.cost, 124);
  assert.ok(!backups.some(b => disjoint(cheapest, b)));
  assert.deepEqual(backups.filter(a => backups.some(b => disjoint(a, b))).map(a => a.cost), [130, 129]);
  const cheapestAfter = losses => Math.min(...feasible.filter(p => p.ids.every(id => !losses.includes(id))).map(p => p.cost));
  assert.deepEqual(main.map(lost => cheapestAfter([lost])), [123, 120, 120]);

  // Only compare the three-session inventory with the independently built triples.
  for (const audit of replacementAudit().filter(a => probes.find(p => p.caseId === a.caseId).records === base.records)) {
    assert.equal(audit.ceiling, 128);
    assert.deepEqual(audit.binding, [{ lost: ['J2', 'J8', 'J12'], plan: ['J1', 'J6', 'J9'], cost: 128 }]);
    for (const { lost, plan, cost } of audit.scenarios) {
      assert.equal(cheapestAfter(lost), cost);
      assert.ok(feasible.some(p => p.ids.join('/') === plan.join('/') && p.cost === cost));
      assert.ok(plan.every(id => !lost.includes(id)));
    }
  }
  const triples = sessions[0].flatMap(a => sessions[1].flatMap(b => sessions[2].map(c => [a.id, b.id, c.id])));
  assert.equal(triples.length, 64);
  assert.deepEqual(replacementAudit().find(a => a.caseId === 'ws-premium').scenarios.map(s => s.lost), triples);
  assert.deepEqual(triples.filter(t => cheapestAfter(t) > 125), [['J2', 'J8', 'J12']]);
  assert.equal(cheapestAfter(['J2', 'J8', 'J12']), 128);
  assert.equal(cheapestAfter(['J2', 'J7', 'J9']), 125);
  assert.equal(cheapestAfter(main), 124);
  assert.equal(cheapestAfter(['J1', 'J6', 'J12']), 120);
  assert.equal(cheapestAfter(['J1', 'J7', 'J12']), 120);
  assert.equal(cheapestAfter(['J2', 'J5', 'J12']), 124);
  assert.ok(!feasible.some(p => p.ids.join('/') === 'J4/J7/J9'));
  const closures = triples.filter(([a]) => a === 'J2');
  const repairs = closures.filter(([, b, c]) => ['J7', 'J8'].includes(b) && ['J9', 'J12'].includes(c));
  for (const [code, sets, size] of [['closure', closures, 16], ['repair', repairs, 4]]) {
    assert.deepEqual(input(code).records, base.records);
    assert.equal(sets.length, size);
    assert.deepEqual(replacementAudit().find(a => a.caseId === 'ws-' + code).scenarios.map(s => s.lost), sets);
    assert.deepEqual(sets.filter(t => cheapestAfter(t) > 125), [['J2', 'J8', 'J12']]);
    assert.ok(sets.some(t => t.join('/') === 'J2/J7/J9'));
    assert.ok(sets.some(t => t.join('/') === main.join('/')));
  }

  const pairs = base.records.flatMap((a, i) => base.records.slice(i + 1).map(b => [a.id, b.id]));
  assert.equal(pairs.length, 66);
  assert.ok(pairs.every(p => cheapestAfter(p) <= 124));
  assert.deepEqual(pairs.filter(p => cheapestAfter(p) === 124), [['J2', 'J3'], ['J2', 'J7'], ['J2', 'J12']]);
});

test('the diagnostic changes one requirement, preserving the original trial and a genuine action defect', () => {
  const original = workshopCases.find(c => c.caseId === 'ws-priority');
  const { item, reply } = wordingExample('ws-priority', 'ws-priority-a');
  assert.equal(reply, original.replies[0]);
  assert.equal(item.input, original.input);
  assert.deepEqual(item.requirements.filter((r, i) => r.description !== original.requirements[i].description)
    .map(r => r.field), ['nextStep']);
  const bad = wordingExample('ws-priority', 'ws-priority-booked').reply;
  assert.deepEqual({ ...reply.answer, nextStep: bad.answer.nextStep }, bad.answer);
  assert.equal(bad.reference.nextStep.status, 'FAIL');
});

test('live workshop follow-up preserves the blind disagreement, final decision and separate review', async () => {
  const { groups, rows, reruns, review, replayCalls } = await workshopStudy();
  assert.equal(replayCalls, 0);
  assert.deepEqual(groups.map(c => [c.caseId, c.group, c.replies, c.trials]), [
    ['ws-equipment', 'TC2', 2, 2], ['ws-boundary', 'TC2', 2, 2], ['ws-priority', 'Mixed results', 2, 2],
    ['ws-conditional', 'TC2', 2, 2], ['ws-blocked', 'TC2', 2, 2], ['ws-fallback', 'Mixed results', 2, 3],
    ['ws-premium', 'TC5+', 2, 2],
  ]);
  const valid = rows.find(r => r.replyId === 'ws-premium-a');
  const defect = rows.find(r => r.replyId === 'ws-premium-b');
  assert.deepEqual(valid.overall.slice(1), ['False fail', 'False fail', 'False fail']);
  assert.deepEqual(defect.overall, ['False pass', 'False pass', 'Matches reviewed outcome', 'False pass']);
  assert.deepEqual(defect.differences, [[], ['explanation'], [], ['explanation']]);
  const fresh = rows.filter(r => r.trial === 'follow-up');
  assert.equal(fresh.length, 8);
  assert.equal(fresh.reduce((n, r) => n + r.calls, 0), 26);
  assert.equal(fresh.reduce((n, r) => n + r.tokens, 0), 115106);
  assert.deepEqual(fresh.filter(r => r.overall[3] === 'False fail').map(r => r.replyId), ['ws-priority-a']);
  const action = row => row.fields.find(f => f.field === 'nextStep');
  for (const r of rows.filter(r => ['ws-fallback-b', 'ws-priority-a'].includes(r.replyId))) {
    const field = action(r);
    assert.deepEqual([field.initial, field.reviewer, field.blind, field.reconciliation], ['PASS', 'PASS', 'FAIL', 'FAIL']);
    assert.deepEqual(field.sources, ['testing-agent', 'testing-agent', 'testing-agent']);
    assert.deepEqual(r.differences, [[], [], [], ['nextStep']]);
  }
  const wrongDecision = fresh.find(r => r.replyId === 'ws-priority-b');
  assert.deepEqual(action(wrongDecision).final, ['FAIL', 'FAIL', 'FAIL']);
  assert.equal(action(wrongDecision).reconciliation, null);
  assert.ok(wrongDecision.overall.every(status => status === 'Matches reviewed outcome'));
  assert.deepEqual([review.replyId, review.nextStep.verdict, review.analysis, review.calls],
    ['ws-priority-a', 'PASS', 'Incomplete', 2]);
  assert.equal(reruns.length, 3);
  for (const row of reruns) {
    const expected = row.replyId === 'ws-priority-booked' ? 'FAIL' : 'PASS';
    assert.deepEqual(action(row).final, [expected, expected, expected]);
    assert.ok(row.differences.every(fields => !fields.length));
    assert.equal(row.calls, 3);
  }
});

test('screen stops remain unassessable and no screen is counted again as a full comparison', async () => {
  const { screens, development, followup } = await workshopStudy();
  assert.ok(!screens.some(s => development.some(d => d.replyId === s.replyId)));
  const stopped = screens.filter(s => !s.stage.usable);
  assert.equal(stopped.length, followup.incompleteScreens);
  assert.ok(stopped.length >= 3);
  for (const r of stopped) {
    assert.ok(['length', 'invalid-json'].includes(r.stage.stop));
    assert.ok(r.checks.every(c => c.methods.withChecks.status === 'UNASSESSABLE'));
  }
  const changed = structuredClone(archive.screen[0]);
  changed.stages[0].inputKey = 'wrong';
  assert.throws(() => replayScreen(changed), /input changed/);
  const excluded = development.filter(d => d.excluded);
  assert.deepEqual(excluded.map(d => d.replyId), ['ws-cut-a', 'ws-cut-b', 'ws-fee-only-a', 'ws-fee-only-b']);
  assert.ok(excluded.every(d => !workshopCases.some(c => c.caseId === d.caseId)));
  const a = development.find(d => d.replyId === 'ws-commit-a');
  const explain = a.fields.find(f => f.field === 'explanation');
  assert.deepEqual([explain.initial, explain.reviewer, explain.blind, explain.reconciliation],
    ['FAIL', 'FAIL', 'PASS', 'FAIL']);
  assert.ok(development.some(d => d.replyId === 'ws-commit-b' && d.overall[0] === 'False pass'));
});
