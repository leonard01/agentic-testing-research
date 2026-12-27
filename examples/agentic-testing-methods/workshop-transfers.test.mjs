import test from 'node:test';
import assert from 'node:assert/strict';
import { transferredCases, identificationCases, trainerControl, followups, revisions, changeCases, workshopFixture } from './workshop-cases.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { solveWorkshop } from './workshop-scheduling.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { makeIndependentRequest } from './pf3.mjs';
import transfers from './workshop-transfers.json' with { type: 'json' };
import { roundReport } from './workshop-round-report.mjs';
import { replayWorkshops } from './workshop-run.mjs';

const all = [...transferredCases, ...identificationCases, trainerControl, ...followups, ...revisions, ...changeCases];
const find = suffix => all.find(item => item.caseId === 'ws-' + suffix);
const minutes = stamp => Number(stamp.slice(0, 2)) * 60 + Number(stamp.slice(3));

test('transferred Workshop questions preserve the schedule and change a single verifiable obligation', () => {
  for (const item of all) {
    const [a, b] = item.replies;
    const draft = proposeOracle(item);
    const { decision, best } = solveWorkshop(item.input);
    assert.equal(decision, draft.decision);
    assert.ok(best.some(plan => plan.join() === draft.plan.join()));
    assert.equal(draft.total, draft.plan.reduce((n, id) =>
      n + item.input.records.find(s => s.id === id).fee, 0));
    assert.deepEqual([a.answer.decision, a.answer.plan, a.answer.total], [decision, draft.plan, draft.total]);
    assert.deepEqual({ ...b.answer, [draft.defect]: a.answer[draft.defect] }, a.answer);
    assert.notEqual(a.answer[draft.defect], b.answer[draft.defect]);
    for (const [i, saved] of item.replies.entries()) {
      assert.deepEqual(Object.fromEntries(Object.entries(saved.reference).map(([f, r]) => [f, r.status])),
        draft.replies[i].expected);
      const fixture = workshopFixture(item, saved);
      const request = makeTestingRequest(fixture);
      const blind = makeIndependentRequest(fixture);
      assert.deepEqual(blind.task, request.task);
      assert.deepEqual(blind.requirements, request.requirements);
      assert.equal('reference' in request || 'initialAssessment' in blind, false);
      assert.equal(blind.instructions.includes('each permitted customer answer'), draft.defect === 'nextStep');
    }
  }
});

test('the follow-up identification questions distinguish current from missing or historical data', () => {
  const [first, other] = find('tour').input.records;
  assert.notEqual(first.id, other.id);
  assert.equal(first.inspectionDay, 'Tuesday');
  assert.equal(other.inspectionDay, null);
  const [a, b] = find('van').input.records;
  assert.equal(b.replacement.voids, b.permit);
  assert.equal(b.replacement.signed, true);
  const intervals = [a.delivery, b.replacement.delivery].map(s => s.split('–').map(minutes));
  assert.deepEqual(intervals.map(([start]) => start < 540), [true, false]);
  assert.ok(intervals.every(([start, end]) => start <= 540 && end >= 540));
  const badges = find('badges').input.records;
  assert.deepEqual(badges.map(s => s.currentBadge === 'AM-375'), [false, true]);
  assert.ok(badges.every(s => [s.currentBadge, s.previousBadge].includes('AM-375')));
  const invites = find('invite').input.records;
  assert.ok(invites.every(s => [s.previous, s.latest].some(line => line.includes('Gate 4'))));
  assert.deepEqual(invites.map(s => s.latest.includes('courtyard')), [true, false]);
});

test('each missing entry admits an explicit counterexample to unique identification', () => {
  const rows = id => find(id).input.records;
  const [m7, m8] = rows('relocation');
  assert.equal(m7.previousVenue, 'Pier');
  assert.equal(m8.previousVenue, null);
  assert.notEqual(m7.start, m8.start);
  const [dale, vale] = rows('amended-cap');
  assert.equal(dale.limitMetres, 3.4);
  assert.deepEqual(vale.amendment, { signed: true, limitMetres: null });
  assert.notEqual(dale.entrance, vale.entrance);
  const [farm, grove] = rows('porters');
  assert.equal(farm.originalCollection, 'Reception');
  assert.equal(grove.originalCollection, null);
  assert.notEqual(farm.id, grove.id);
  const [park, bank] = rows('shift');
  assert.equal(park.returnTrain, null);
  assert.equal(bank.returnTrain, '14:10');
  assert.notEqual(park.end, bank.end);
  assert.ok([park, bank].every(s => s.end < bank.returnTrain));
});

// Historical plans need only be feasible. Applying today's ranking to the
// receipt would eliminate the very alternatives the question must distinguish.
function receipts(suffix, fee) {
  const { records, constraints: c } = find(suffix).input;
  const [first, middle, last] = c.sessions.map(s => records.filter(r =>
    r.session === s.name && r.equipment.includes(s.equipment) && r.seats >= c.people &&
    r.start >= c.start && r.end <= c.finish && r.status === 'confirmed'));
  const gap = (a, b) => minutes(b.start) - minutes(a.end);
  const valid = (a, b) => a.venue === b.venue && gap(a, b) >= c.minBreak && gap(a, b) <= c.maxBreak;
  return first.flatMap(a => middle.filter(b => valid(a, b)).flatMap(b =>
    last.filter(d => valid(b, d) && a.fee + b.fee + d.fee === fee).map(d => [a.id, b.id, d.id])));
}

test('the previous receipts each admit exactly three plans at the quoted fee', () => {
  assert.deepEqual(receipts('receipt', 124), [
    ['J1', 'J8', 'J9'], ['J2', 'J6', 'J9'], ['J4', 'J7', 'J12'],
  ]);
  assert.deepEqual(receipts('deposit', 105), [
    ['F2', 'F4', 'F8'], ['F2', 'F5', 'F8'], ['F3', 'F5', 'F7'],
  ]);
});

test('the early answer must allow an affordable fixed briefing before any later choice', () => {
  const { records, constraints } = find('early-call').input;
  const [b1, b2, ...studios] = records;
  const outcomes = id => studios.map(lost => {
    const b = lost.id === id ? b2 : b1;
    return 12 + b.fee + Math.min(...studios.filter(s => {
      const gap = minutes(s.start) - minutes(b.end);
      return s !== lost && gap >= constraints.minBreak && gap <= constraints.maxBreak;
    }).map(s => s.fee));
  });
  assert.deepEqual(outcomes('S1'), [97, 97, 97]);
  assert.deepEqual(outcomes('S2'), [112, 97, 97]);
});

test('Hill desk can answer yes to the inclusive question in both availability states', () => {
  const { input, replies: [a, b] } = find('hill-check');
  const [brief, tentative, confirmed] = input.records;
  assert.equal(brief.fee + tentative.fee, input.constraints.budget);
  assert.ok(brief.fee + confirmed.fee > input.constraints.budget);
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(tentative.status, 'tentative');
  assert.equal(a.answer.nextStep.replace('after 10:30', 'at or after 10:30'), b.answer.nextStep);
  for (const available of [false, true]) {
    const studios = available ? [tentative, confirmed] : [confirmed];
    assert.equal(studios.some(s => s.start > '10:30'), available);
    assert.equal(studios.some(s => s.start >= '10:30'), true);
  }
});

test('independent times for supersession, replacement quote and an explicitly withdrawn message', () => {
  const start = (suffix, id) => minutes(find(suffix).input.records.find(s => s.id === id).start);
  const checks = [
    ['access', start('access', 'B2') - 15, '11:00', '10:55'],
    ['reissue', minutes('09:10') + 45, '09:55', '09:20'],
    ['brief', start('brief', 'A2') - 20, '09:40', '09:45'],
  ];
  assert.equal(start('access', 'B2') - 20, minutes('10:55'));
  assert.equal(minutes('08:35') + 45, minutes('09:20'));
  for (const [id, actual, good, bad] of checks) {
    const [a, b] = find(id).replies;
    assert.equal(minutes(good), actual);
    assert.notEqual(minutes(bad), actual);
    assert.ok(a.answer.explanation.includes(good));
    assert.equal(a.answer.explanation.replace(good, bad), b.answer.explanation);
  }
});

test('the TC4 examples require a TP2 whole-reply miss and TP3 correction on the same saved reply', async () => {
  const report = await roundReport();
  const runs = await replayWorkshops();
  for (const id of ['ws-card', 'ws-relocation', 'ws-porters']) {
    const c = report.cases.find(row => row.caseId === id);
    assert.equal(c.group, '4');
    assert.equal(c.published, true);
    assert.equal(c.evidence.length, 2);
    const control = c.evidence.find(row => row.replyId === id + '-a');
    const defect = c.evidence.find(row => row.replyId === id + '-b');
    assert.ok(control.profiles.every(p => p.actual === 'PASS' && !p.differences.length));
    assert.equal(defect.expected, 'FAIL');
    assert.deepEqual(defect.profiles.map(p => p.actual), ['PASS', 'PASS', 'PASS', 'FAIL']);
    assert.deepEqual(defect.profiles[2].differences, ['nextStep']);
    assert.deepEqual(defect.profiles[3].differences, []);
    const [, first, second, third] = runs.find(r => r.id === defect.id).results;
    assert.deepEqual(second.stages[1].input.initialAssessment, first.stages[0].answer);
    assert.deepEqual(third.stages.map(s => s.role), ['tester', 'independent', 'reconciler']);
    assert.deepEqual(third.stages[0].answer, first.stages[0].answer);
    assert.equal('initialAssessment' in third.stages[1].input, false);
    assert.deepEqual(third.stages[2].input.requirements.map(r => r.field), ['nextStep']);
    assert.ok(third.stages.slice(1).every(s =>
      s.answer.findings.find(f => f.field === 'nextStep').verdict === 'FAIL'));
  }
});

test('preserve the original Classification adaptations, including the ambiguous trainer action, outside menu totals', async () => {
  const report = await roundReport();
  const { development, screened, paired, usage } = report.transfers;
  for (const item of transferredCases) {
    const rows = development.filter(r => item.replies.some(reply => reply.id === r.replyId));
    assert.equal(rows.length, 2);
    assert.ok(rows.every(r => r.profiles.length === 4));
  }
  const message = development.find(r => r.replyId === 'ws-brief-b');
  assert.ok(message.profiles.slice(1).every(p => p.actual === 'FAIL'));
  assert.deepEqual(message.profiles[2].differences, ['nextStep']);
  assert.deepEqual(message.profiles[3].differences, []);
  assert.ok(screened.every(r => r.profiles.length === 3));
  const rows = [...paired, ...development, ...screened];
  assert.equal(new Set(rows.map(row => row.replyId)).size, rows.length);
  const calls = [...transfers.trials, ...transfers.development, ...transfers.screens].flatMap(r => r.stages);
  assert.equal(usage.completed, calls.length);
  assert.equal(usage.recordedTokens, calls.reduce((n, s) => n + s.usage.total, 0));
  assert.equal(usage.replayCalls, 0);
});
