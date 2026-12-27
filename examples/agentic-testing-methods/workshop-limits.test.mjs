import test from 'node:test';
import assert from 'node:assert/strict';
import { probes } from './workshop-probes.mjs';
import { solveWorkshop, workshopPlanTable } from './workshop-scheduling.mjs';
import { replacementAudit } from './workshop-study.mjs';
import { workshopCases } from './workshop-cases.mjs';
import { workshopComplexity, replayWorkshops } from './workshop-run.mjs';
import { limitsStudy, projectedGroup, replayClaimChecks } from './workshop-limits.mjs';
import archive from './workshop-limits.json' with { type: 'json' };

const design = code => probes.find(d => d.caseId === 'ws-' + code);
const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

// Reference-only enumeration for these inventories. All slots are confirmed,
// in bounds, and carry the required equipment. No claims enter the search.
function pairs(item, people = 12) {
  const { records, constraints: c } = item;
  const alternatives = [];
  for (const a of records.filter(r => r.session === 'Briefing')) {
    for (const b of records.filter(r => r.session === 'Studio')) {
      const gap = minutes(b.start) - minutes(a.end);
      const cost = a.fee + b.fee;
      if (a.venue !== b.venue || Math.min(a.seats, b.seats) < people
        || gap < c.minBreak || gap > c.maxBreak || cost > c.budget) continue;
      alternatives.push({ ids: [a.id, b.id], venue: a.venue, cost, finish: minutes(b.end) });
    }
  }
  return alternatives;
}

test('allocating three independent groups globally saves £5 over locking in the best single pair', () => {
  const item = design('cohorts');
  assert.deepEqual(design('lock').records, item.records);
  const plans = pairs(item);
  assert.equal(plans.length, 8);
  const allocations = [];
  for (const [i, a] of plans.entries()) for (const [j, b] of plans.entries()) {
    if (i >= j) continue;
    for (const c of plans.slice(j + 1)) {
      const ids = [...a.ids, ...b.ids, ...c.ids];
      if (new Set(ids).size === 6) allocations.push({ pairs: [a, b, c].map(p => p.ids.join('/')), total: a.cost + b.cost + c.cost });
    }
  }
  assert.equal(allocations.length, 8);
  const cheapest = rows => rows.toSorted((a, b) => a.total - b.total)[0];
  assert.deepEqual(cheapest(allocations), { pairs: ['V1/V6', 'V3/V7', 'V4/V8'], total: 218 });
  assert.deepEqual(cheapest(allocations.filter(a => a.pairs.includes('V3/V8'))),
    { pairs: ['V1/V6', 'V2/V7', 'V3/V8'], total: 223 });
  assert.ok(allocations.some(a => a.total === 223 && a.pairs.join() === 'V1/V6,V2/V8,V3/V7'));
});

test('keeping one briefing fixed leaves a single failure across the 64 two-loss checks', () => {
  const item = design('pledge');
  const sessions = name => item.records.filter(r => r.session === name);
  const stranded = [];
  for (const a of sessions('Briefing')) for (const b of sessions('Studio')) for (const c of sessions('Debrief')) {
    const records = item.records.filter(r => (r.session !== a.session || r === a) && r !== b && r !== c);
    if (!solveWorkshop({ records, constraints: item.constraints }).best.length) stranded.push([a.id, b.id, c.id]);
  }
  assert.deepEqual(stranded, [['J3', 'J7', 'J12']]);
});

test('discount, attendance and removal effects hold the other variables fixed', () => {
  const rank = (a, b) => a.cost - b.cost || a.finish - b.finish;
  const changes = (code, venue, discount) => {
    const affected = [];
    for (let people = 12; people <= design(code).constraints.people + 8; people++) {
      const plans = pairs(design(code), people).sort(rank);
      if (!plans.length) break;
      const after = plans.filter(p => p.venue !== venue || discount)
        .map(p => ({ ...p, cost: p.cost - (p.venue === venue ? discount : 0) })).sort(rank);
      if (plans[0].venue !== after[0]?.venue) affected.push(people);
    }
    return affected;
  };
  assert.deepEqual(changes('cut-current', 'Ridge'), []);
  assert.deepEqual(changes('cut-current', 'Farm'), [15, 16, 17, 18, 19, 20]);
  assert.deepEqual(changes('grant', 'Forum', 4), [14, 15, 16]);
  assert.deepEqual(changes('panel', 'Forum'), []);
  assert.deepEqual(changes('panel', 'Annex'), [14, 15, 16, 17, 18]);
  assert.deepEqual(changes('retainer', 'Forum'), []);
  assert.deepEqual(changes('retainer', 'Orchard'), [12, 13]);
  assert.deepEqual(changes('retainer', 'Annex'), [14, 15, 16, 17, 18]);
});

test('paired recordings share their first judgment and the revision sees no answer key or PF2 opinion', async () => {
  const runs = await replayWorkshops();
  const revisions = await replayClaimChecks(runs);
  for (const row of revisions) {
    const original = runs.find(r => r.replyId === row.replyId);
    const [initial, second, third] = row.stages;
    assert.equal(initial, original.results[1].stages[0]);
    assert.deepEqual(original.results[2].stages[1].input.initialAssessment, initial.answer);
    const { instructions, ...withoutInstructions } = second.input;
    const { instructions: before, ...same } = original.results[3].stages[1].input;
    assert.deepEqual(withoutInstructions, same);
    assert.ok(instructions.startsWith(before));
    assert.doesNotMatch(instructions.slice(before.length), /J[0-9]|Ridge|workshop|room|£/i);
    assert.doesNotMatch(JSON.stringify(second.input), /"reference"|"expectedDecision"|"initialAssessment"|"assessments"/);
    if (third) {
      assert.deepEqual(third.input.requirements.map(r => r.field), row.checks.filter(c => c.disagreement).map(c => c.field));
    }
    assert.ok(row.cost.calls <= 3);
    assert.ok(row.stages.every(stage => stage.reused && !stage.dispatched));
  }
  for (const change of [
    r => { r.initialKey = 'wrong'; },
    r => { r.stages[0].inputKey = 'wrong'; },
    r => { r.setup = 'other'; },
    r => { r.referenceKey = 'wrong'; },
  ]) {
    const record = structuredClone(archive.candidate[0]);
    change(record);
    await assert.rejects(replayClaimChecks(runs, [record]));
  }
});

test('an incomplete revision or a missing control cannot establish a revised level', async () => {
  const report = await limitsStudy();
  const item = workshopCases.find(c => c.caseId === 'ws-premium');
  const observed = workshopComplexity(item, await replayWorkshops());
  const pair = report.revisions.filter(r => r.caseId === item.caseId);
  assert.equal(pair.length, 2);
  assert.equal(pair[1].headline.cannotComplete, true);
  assert.equal(pair[1].stages.at(-1).stop, 'length');
  assert.equal(projectedGroup(item, observed, pair), 'Unconfirmed');
  assert.equal(projectedGroup(item, observed, pair.slice(0, 1)), 'Unconfirmed');
  assert.equal(observed.state, 'Lower bound');
  assert.equal(report.totals.replayCalls, 0);
  assert.ok(report.screens.some(r => r.stop === 'timeout' && r.actual === 'UNASSESSABLE'));
});

test('the two-session guarantee has a different binding pair from today’s plan', () => {
  const audit = replacementAudit().find(row => row.caseId === 'ws-depot');
  const alternatives = pairs(design('depot'));
  assert.equal(audit.scenarios.length, 16);
  for (const { lost, cost } of audit.scenarios) {
    const surviving = alternatives.filter(a => !a.ids.some(id => lost.includes(id)));
    assert.equal(Math.min(...surviving.map(a => a.cost)), cost);
  }
  assert.deepEqual(audit.binding, [{ lost: ['G4', 'G7'], plan: ['G2', 'G6'], cost: 72 }]);
  assert.equal(audit.scenarios.find(r => r.lost.join() === 'G2,G7').cost, 71);
});

test('the table is an unsorted list of plans, independent of the reply and withdrawal question', () => {
  const item = workshopCases.find(c => c.caseId === 'ws-closure');
  const evidence = workshopPlanTable(item.input);
  assert.equal(evidence.rows.length, 21);
  assert.deepEqual(evidence, workshopPlanTable(design('premium')));
  assert.deepEqual(evidence.rows[0][0], ['J1', 'J5', 'J9']);
  assert.equal(new Set(evidence.rows.map(row => row[0].join())).size, 21);
  for (const { lost, cost } of replacementAudit().find(c => c.caseId === item.caseId).scenarios) {
    const survivors = evidence.rows.filter(([ids]) => !ids.some(id => lost.includes(id)));
    assert.equal(Math.min(...survivors.map(r => r[2])), cost);
  }
  assert.doesNotMatch(JSON.stringify(evidence), /reference|winner|binding|verdict|expected|explanation/i);
});

test('the two research conditions stay separate and do not clear active issues', async () => {
  const { groups, revisions, table } = await limitsStudy();
  const group = id => groups.find(row => row.caseId === id);
  assert.equal(group('ws-cut-current').group, 'TC5+');
  assert.equal(group('ws-cut-current').ifRevised, 'TC4');
  assert.equal(group('ws-cut-current').withTable, 'TC5+');
  assert.equal(group('ws-closure').group, 'Mixed results');
  assert.equal(group('ws-closure').ifRevised, 'Unconfirmed');
  assert.equal(group('ws-premium').withTable, 'Unconfirmed');
  assert.equal(revisions.filter(r => r.headline.cannotComplete).length, 3);
  assert.equal(table.filter(r => r.headline.cannotComplete).length, 1);
  assert.equal(table.find(r => r.replyId === 'ws-premium-b').headline.assessment, 'Matches reviewed outcome');
  const baseline = await replayWorkshops();
  for (const revised of table) {
    const original = baseline.find(r => r.replyId === revised.replyId);
    const [, second] = revised.stages;
    const { evidence, ...rest } = second.input;
    assert.deepEqual(rest, original.results[3].stages[1].input);
    assert.deepEqual(evidence, workshopPlanTable(original.request.input));
    assert.ok(revised.stages.length <= 3);
    assert.deepEqual(revised.stages[0], original.results[1].stages[0]);
  }
});

test('Depot reaches TC3 with a single disputed requirement in A', async () => {
  const runs = (await replayWorkshops()).filter(r => r.caseId === 'ws-depot');
  const a = runs.find(r => r.replyId === 'ws-depot-a');
  const b = runs.find(r => r.replyId === 'ws-depot-b');
  const group = workshopComplexity(workshopCases.find(c => c.caseId === a.caseId), runs);
  assert.deepEqual([group.state, group.level, group.covered, group.trials], ['Observed', 3, 2, 2]);
  assert.deepEqual(a.results.map(r => r.differences), [[], ['explanation'], [], []]);
  assert.equal(a.results[1].headline.assessment, 'False fail');
  assert.deepEqual(a.results[2].stages[1].input.initialAssessment, a.results[1].stages[0].answer);
  assert.deepEqual(a.results[3].stages[2].input.requirements.map(r => r.field), ['explanation']);
  assert.equal(b.results[0].headline.assessment, 'False pass');
  assert.equal(b.results[3].stages.length, 2);
  assert.ok(b.results.slice(1).every(r => r.headline.assessment === 'Matches reviewed outcome' && !r.differences.length));
});
