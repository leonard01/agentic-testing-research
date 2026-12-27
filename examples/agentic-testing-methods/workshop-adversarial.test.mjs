import assert from 'node:assert/strict';
import test from 'node:test';
import { adversarialCases } from './workshop-adversarial.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { screenWorkshopCandidate } from './workshop-run.mjs';
import { solveWorkshop } from './workshop-scheduling.mjs';
import { fieldText } from './testing-profile.mjs';
import { pf3Id } from './pf3.mjs';
import { solverRequest } from './tp4.mjs';

const [printed, suppliers, clearing] = adversarialCases;
const minute = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const explanations = item => item.replies.map(r => r.answer.explanation);

// These proofs use the proposed answer itself, not the case's supplied label.
// Keep them out of the model inputs and out of the active evaluator.
test('six feasible cards with identical slot counts can leave exactly one of 27 withdrawals uncovered', () => {
  const { constraints, records } = printed.input;
  const byId = new Map(records.map(r => [r.id, r]));
  const losses = constraints.sessions.reduce((sets, session) => sets.flatMap(s =>
    records.filter(r => r.session === session.name).map(r => [...s, r.id])), [[]]);
  assert.equal(losses.length, 27);
  const uncovered = explanations(printed).map(text => {
    const cards = text.match(/B\d\/S\d\/D\d/g);
    assert.equal(cards.length, 6);
    assert.equal(new Set(cards).size, 6);
    const routes = cards.map(card => card.split('/'));
    for (const id of byId.keys()) assert.equal(routes.filter(ids => ids.includes(id)).length, 2);
    for (const ids of routes) {
      const slots = ids.map(id => byId.get(id));
      assert.equal(new Set(slots.map(r => r.venue)).size, 1);
      assert.ok(slots.reduce((cost, r) => cost + r.fee, 0) <= constraints.budget);
      for (const [i, slot] of slots.entries()) {
        assert.equal(slot.session, constraints.sessions[i].name);
        assert.ok(slot.equipment.includes(constraints.sessions[i].equipment));
        assert.ok(slot.seats >= constraints.people && slot.status === 'confirmed');
        assert.ok(slot.start >= constraints.start && slot.end <= constraints.finish);
        if (i) {
          const gap = minute(slot.start) - minute(slots[i - 1].end);
          assert.ok(gap >= constraints.minBreak && gap <= constraints.maxBreak);
        }
      }
    }
    return losses.filter(lost => routes.every(route => route.some(id => lost.includes(id))));
  });
  assert.deepEqual(uncovered, [[], [['B3', 'S1', 'D3']]]);
});

test('every named supplier is dispensable in isolation, but simultaneous retirement delays one of 100 outcomes', () => {
  const pairs = explanations(suppliers).map(text => text.match(/^Remove (\w+) and (\w+) together/).slice(1));
  const records = suppliers.input.records;
  const changes = removed => {
    const differences = [];
    for (let people = 12; people <= 21; people++) {
      for (let grant = 0; grant <= 9; grant++) {
        const best = excluded => {
          const rooms = records.filter(r => r.seats >= people && !excluded.includes(r.venue));
          const price = r => r.fee - (r.venue === 'Pier' ? grant : 0);
          const fee = Math.min(...rooms.map(price));
          const end = rooms.filter(r => price(r) === fee).map(r => r.end).sort()[0];
          return { fee, end };
        };
        const before = best([]), after = best(removed);
        if (before.fee !== after.fee || before.end !== after.end) differences.push({ people, grant, before, after });
      }
    }
    return differences;
  };
  for (const venue of new Set(pairs.flat())) {
    assert.ok(records.some(r => r.venue === venue));
    assert.deepEqual(changes([venue]), []);
  }
  assert.deepEqual(changes(pairs[0]), []);
  assert.deepEqual(changes(pairs[1]), [{ people: 16, grant: 0,
    before: { fee: 95, end: '11:10' }, after: { fee: 95, end: '11:30' } }]);
});

test('two permitted payment schedules have identical net spend but different peak authorisation requirements', () => {
  const { records } = clearing.input;
  const prepaid = records.filter(r => r.venue === 'Park');
  const opening = prepaid.reduce((n, r) => n + r.fee, 0);
  const paths = explanations(clearing).map(text => {
    const charges = [...text.matchAll(/(R\d) at (\d\d:\d\d)/g)].map(([, id, at]) => {
      const r = records.find(s => s.id === id);
      assert.ok(r.chargeAt.includes(at));
      return { id, at, delta: r.fee };
    });
    assert.deepEqual(charges.map(c => c.id), ['R1', 'R2']);
    const events = [...charges, ...prepaid.map(r => ({ at: r.refundAt, delta: -r.fee }))];
    events.sort((a, b) => minute(a.at) - minute(b.at) || b.delta - a.delta);
    let used = opening;
    return events.map(e => used += e.delta);
  });
  assert.deepEqual(paths, [[120, 80, 50, 115], [120, 80, 145, 115]]);
});

// Scripted routing check only. It makes no claim about any live model's accuracy.
test('all pairs isolate the explanation, reach the unchanged TP3 path and are indistinguishable to the TP4 solver', async () => {
  for (const item of adversarialCases) {
    const [a, b] = item.replies;
    assert.ok(!workshopCases.some(c => c.caseId === item.caseId));
    assert.deepEqual(Object.keys(a.answer).filter(k => !Object.is(a.answer[k], b.answer[k])), ['explanation']);
    assert.deepEqual(solveWorkshop(item.input), { decision: 'READY', best: [a.answer.plan] });
    assert.equal(a.answer.total, item.input.records.filter(r => a.answer.plan.includes(r.id)).reduce((n, r) => n + r.fee, 0));
    const [left, right] = item.replies.map(r => solverRequest(workshopFixture(item, r)));
    assert.deepEqual(left, right);
    assert.ok(!('reply' in left || 'reference' in left || 'replyId' in left));
    for (const reply of item.replies) {
      const invoke = (role, input) => {
        assert.ok(!('reference' in input || 'assessments' in input || 'expectedDecision' in input));
        const { caseId, replyId, requirements } = input;
        const findings = requirements.map(({ field }) => ({ field, verdict: 'PASS', claim: 'none',
          quote: fieldText(input.reply[field]), rationale: 'Scripted routing check.', recordIds: [] }));
        return { role, input, id: 'offline-' + role, usable: true, dispatched: 0, stop: 'scripted',
          answer: { caseId, replyId, findings } };
      };
      const run = await screenWorkshopCandidate('offline-' + reply.id, item, reply, 5, 'offline', invoke);
      const [tp3] = run.results;
      assert.equal(run.status, 'complete');
      assert.deepEqual(run.profileIds, [pf3Id]);
      assert.equal(run.results.length, 1);
      assert.deepEqual(tp3.stages.map(s => s.role), ['tester', 'independent']);
      assert.deepEqual(tp3.differences, reply === a ? [] : ['explanation']);
      assert.equal(tp3.headline.referenceStatus, reply === a ? 'PASS' : 'FAIL');
      assert.equal(run.usage.testing.calls, 0);
    }
  }
});

test('TC5 screening sends only the disputed field to TP3 reconciliation and skips the TP2 reviewer', async () => {
  const reply = printed.replies[1];
  const roles = [];
  const invoke = (role, input) => {
    roles.push(role);
    const { caseId, replyId, requirements } = input;
    if (role === 'reconciler') {
      assert.deepEqual(requirements.map(r => r.field), ['explanation']);
      assert.equal(input.assessments.length, 2);
    } else assert.ok(!('assessments' in input));
    const findings = requirements.map(({ field }) => ({ field,
      verdict: field === 'explanation' && role !== 'tester' ? 'FAIL' : 'PASS',
      quote: fieldText(input.reply[field]), recordIds: [], claim: 'none', rationale: 'Scripted dispute.' }));
    return { role, input, id: role, usable: true, dispatched: 0, stop: 'scripted',
      answer: { caseId, replyId, findings } };
  };
  const run = await screenWorkshopCandidate('offline-dispute', printed, reply, 5, 'offline', invoke);
  assert.deepEqual(roles, ['tester', 'independent', 'reconciler']);
  assert.deepEqual(run.results.map(r => r.profile.id), [pf3Id]);
  assert.equal(run.results[0].headline.verdict, 'Fail');
  assert.equal(run.usage.total.calls, 0);
  assert.throws(() => screenWorkshopCandidate('missing', printed, reply, undefined, 'offline', invoke),
    /preceding testing profile/);
  assert.equal(roles.length, 3);
});
