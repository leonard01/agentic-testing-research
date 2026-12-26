import test from 'node:test';
import assert from 'node:assert/strict';
import { followups, makeWorkshopCase, workshopFixture } from './workshop-cases.mjs';
import { challengeCases } from './workshop-round.mjs';
import { replayWorkshops, workshopComplexity } from './workshop-run.mjs';
import { workshopLevel } from './workshop-levels.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { matchesAssessment } from './profile-policy.mjs';
import { fingerprint } from './review-evidence.mjs';
import { originalContract, pilotFixture, pilotSettings, extendedTimeoutMs } from './tp4-pilot.mjs';
import { runTP4, rejudgeTP4, scopedAdjudication, tp4Profile } from './tp4.mjs';
import { pf3Id } from './pf3.mjs';
import transfers from './workshop-transfers.json' with { type: 'json' };
import round from './workshop-round.json' with { type: 'json' };
import trials from './tp4-workshop-c5.json' with { type: 'json' };
import rechecks from './tp4-workshop-rechecks.json' with { type: 'json' };

// Recreate the actual TP3 miss from both replies of each development case.
// Only the two added TP4a stages have new recordings. No live adapter.
for (const row of trials) test('TP4a on the saved TP3 error for ' + row.replyId, async () => {
  const item = [...followups, ...challengeCases.map(makeWorkshopCase)].find(c => c.caseId === row.caseId);
  const oracle = proposeOracle(item);
  const get = id => item.replies.find(r => r.id === id);
  const pair = [...transfers.development, ...round.research].filter(t => t.caseId === item.caseId);
  const runs = await replayWorkshops(pair, (_, id) => ({ item, saved: get(id) }));
  assert.equal(runs.length, 2);
  const source = runs.find(r => r.replyId === row.replyId);
  const control = runs.find(r => r.replyId !== row.replyId);
  assert.equal(source.id, row.source);
  assert.equal(control.results.find(r => r.profile.id === pf3Id).headline.assessment, 'Matches reviewed outcome');
  const tp3 = source.results.find(r => r.profile.id === pf3Id);
  assert.ok(['False pass', 'False fail'].includes(tp3.headline.assessment));
  assert.equal(row.contract, originalContract);
  assert.equal(row.configuration, tp4Profile.configuration);
  assert.equal(row.activation, tp4Profile.activation);
  assert.deepEqual(row.settings, { ...pilotSettings, timeoutMs: extendedTimeoutMs });
  const fixture = pilotFixture(workshopFixture(item, get(row.replyId)), row.contract);
  const expected = oracle.replies.find(r => r.id === row.replyId);
  assert.equal(row.revision, oracle.revision);
  assert.equal(row.referenceKey, fingerprint(fixture.reference));
  for (const [field, status] of Object.entries(expected.expected)) assert.equal(fixture.reference[field].status, status);
  let index = 0;
  const tp4 = await runTP4(fixture, (role, input) => {
    const i = index++;
    if (i < 2) {
      const shared = tp3.stages[i];
      assert.equal(shared.role, role);
      assert.ok(shared.reused && matchesAssessment(shared, input));
      assert.deepEqual(row.shared[i], { role, inputKey: fingerprint(shared.input), answerKey: fingerprint(shared.answer) });
      return shared;
    }
    const call = row.calls[i - 2];
    assert.equal(call.role, role);
    assert.equal(call.inputKey, fingerprint(input));
    assert.equal(call.dispatched, 1);
    assert.equal(call.stop, 'final-response');
    assert.equal(call.usage.total, call.usage.input + call.usage.output);
    return { ...call, input, id: row.replyId + '-' + role };
  });
  assert.equal(index, 2 + row.calls.length);
  assert.equal(tp4.cost.incremental.calls, row.calls.length);
  const base = workshopComplexity(item, runs);
  const trial = result => ({ ...row, historicalTP3: tp3.headline, expected: expected.overall, results: [tp3, result] });
  const level = workshopLevel(base, oracle, [trial(tp4)]);
  const observed = { verdict: tp4.headline.verdict, errors: tp4.errors, group: level.group };
  assert.deepEqual(observed, row.observed);

  const rerun = rechecks.find(r => r.replyId === row.replyId);
  assert.equal(rerun.sourceKey, fingerprint(row));
  assert.equal(rerun.adjudication, scopedAdjudication);
  const updated = await rejudgeTP4(fixture, tp4, (role, input) => {
    const { call } = rerun;
    assert.equal(call.role, role);
    assert.equal(call.inputKey, fingerprint(input));
    assert.equal(call.dispatched, 1);
    assert.equal(call.temperature, row.calls[1].temperature);
    assert.equal(call.stop, 'final-response');
    assert.equal(call.usage.input + call.usage.output, call.usage.total);
    return { ...call, input, id: row.replyId + '-recheck' };
  });
  assert.equal(updated.cost.standalone.calls, 4);
  assert.equal(updated.cost.incremental.calls, 1);
  assert.equal(updated.cost.standalone.tokens, tp4.cost.standalone.tokens - row.calls[1].usage.total + rerun.call.usage.total);
  const current = workshopLevel(base, oracle, [trial(tp4), trial(updated)]);
  assert.equal(current.pilot.wrong, rerun.observed.group === '5' ? 1 : 2);
  assert.deepEqual({ verdict: updated.headline.verdict, errors: updated.errors, group: current.group }, rerun.observed);
  if (current.group === '5') {
    assert.deepEqual(current.pilot.qualified.map(v => [v.adjudication, v.corrections]), [[scopedAdjudication, 1]]);
  }
});
