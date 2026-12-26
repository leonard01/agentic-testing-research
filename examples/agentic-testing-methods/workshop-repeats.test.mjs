import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { progression, repeatReport } from './workshop-repeats.mjs';

test('TP2 errors open a TP3 investigation independently of TP1 and the eventual TP3 verdict', () => {
  const correct = { differences: [], wholeReplyCorrect: true };
  const field = { differences: ['nextStep'], wholeReplyCorrect: true };
  const wrong = { differences: ['explanation'], wholeReplyCorrect: false };
  const row = (trial, one, two, three) => ({ replyId: 'B', trial, profiles: [wrong, one, two, three] });
  const signals = progression([
    row(1, correct, field, correct),
    row(2, correct, wrong, wrong),
    row(3, wrong, correct, wrong),
    row(4, wrong, correct, correct),
  ]);
  assert.deepEqual(signals.forTP3, ['B/1', 'B/2']);
  assert.deepEqual(signals.correctOnTP3, ['B/1']);
  assert.deepEqual(signals.reviewTP3, ['B/2', 'B/3']);
});

test('the repeat archive keeps five distinct rounds of each pair separate from earlier evidence', async () => {
  const batch = JSON.parse(readFileSync(new URL('./workshop-repeats.json', import.meta.url)));
  const report = await repeatReport(batch);
  assert.equal(report.replayCalls, 0);
  assert.equal(report.cases.length, 4);
  const complete = report.cases.flatMap(c => c.observations);
  assert.equal(complete.length + report.incomplete.length, 40);
  assert.deepEqual(report.incomplete.map(r => [r.replyId, r.trial, r.roles, r.unresolved.map(u => u.field)]),
    [['ws-spare-b', 'repeat-5', ['tester'], ['explanation']]]);
  assert.equal(new Set(complete.map(o => o.replyId)).size, 8);
  assert.ok(report.variation.every(s => s.calls <= 5));
  assert.ok(report.variation.filter(s => /\/(tester|independent)$/.test(s.stage)).every(s => s.inputs === 1));
  assert.equal(report.completed.calls, complete.length * 3 + complete.filter(o => o.reconciled).length);
  // The common first tester is present in all three standalone costs and paid for once.
  assert.equal(report.completed.tokens, complete.reduce((sum, { profiles: [, one, two, three] }) =>
    sum + two.standalone.tokens + three.standalone.tokens - one.standalone.tokens, 0));
  assert.ok(report.previous.comparisons > 0);
  await assert.rejects(repeatReport({ ...batch, trials: batch.trials.slice(1) }), /Missing Workshop repeat/);
  await assert.rejects(repeatReport({ ...batch, trials: [...batch.trials, batch.trials[0]] }), /Duplicate/);
  batch.trials[0].stages[0].inputKey = 'changed';
  await assert.rejects(repeatReport(batch), /assessment input changed/);
});
