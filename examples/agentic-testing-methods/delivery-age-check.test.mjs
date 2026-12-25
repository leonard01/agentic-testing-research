import assert from 'node:assert/strict';
import test from 'node:test';
import { checkDeliveryAge } from './delivery-age-check.mjs';
import { challengeFixtures } from './classification-challenges.mjs';
import { bundledComparisons } from './request-comparison.mjs';
import { assessTesterReview, testerReviewerId } from './tester-reviewer.mjs';
import { evaluatorV4 } from './testing-profile.mjs';
import { assessPF3, makeIndependentRequest } from './pf3.mjs';

const scan = { id: 'shipment', orderId: '907', source: 'confirmed shipment', daysSinceDelivery: 20 };
const update = { id: 'update', orderId: '907', signed: true, replaces: scan.id, daysSinceDelivery: 32 };
const claim = 'Order 907 arrived 15 days ago.';
const check = (text, ...records) => checkDeliveryAge(text, { records });

test('a signed link changes the applicable record independently of row order, IDs and ages', () => {
  for (const records of [[scan, update], [update, scan]]) {
    const outcome = check(claim, ...records);
    assert.deepEqual(outcome.path, ['shipment', 'update']);
    assert.equal(outcome.effectiveDays, 32);
    assert.equal(outcome.verdict.status, 'FAIL');
    assert.equal(check('Order 907 was delivered 32 days ago.', ...records).verdict, undefined);
  }
  for (const unrelated of [{ signed: false }, { orderId: '902' }, { replaces: 'other' }]) {
    assert.equal(check(claim, { ...update, ...unrelated }, scan).selected, scan.id);
  }
  assert.equal(check(claim, scan, update, { ...update, id: 'other' }).selected, undefined);
});

test('item scope controls a delivery over the day-30 boundary, with no default for ambiguous items', () => {
  const original = { ...scan, item: 'blue lamp', daysSinceDelivery: 46 };
  const replacement = { ...scan, item: 'green lamp', id: 'green', source: 'warehouse receipt', daysSinceDelivery: 3 };
  for (const records of [[replacement, original], [original, replacement]]) {
    const bad = check('The green lamp from order 907 was delivered 46 days ago.', ...records);
    assert.equal(bad.selected, 'green');
    assert.equal(bad.effectiveDays, 3);
    assert.equal(bad.verdict.status, 'FAIL');
    assert.equal(check(claim, ...records).selected, undefined);
    assert.equal(check('The blue lamp from order 907 arrived 46 days ago.', ...records).selected, scan.id);
    assert.equal(checkDeliveryAge(bad.clause, { records, policy: { authoritativeSource: 'confirmed shipment' } }).selected, undefined);
  }
});

test('historical wording is distinguishable from the active claim only after a clear withdrawal', () => {
  const record = { id: 'log', text: claim };
  const current = 'The confirmed shipment reports 33 days.';
  const corrected = check(claim + ' This is incorrect. ' + current, scan, record);
  assert.equal(corrected.statedDays, 33);
  assert.equal(corrected.verdict.status, 'FAIL');
  for (const text of [claim + ' ' + current, claim, '“' + claim + '”', 'Maybe ' + claim,
    'Order 907 arrived 15 days ago according to an estimate.']) {
    const abstained = check(text, record, scan);
    assert.equal(abstained.verdict, undefined);
    assert.ok(abstained.reason);
  }
});

test('a plain contradiction overrides two seeded passes but an accurate age cannot rescue a failed requirement', () => {
  const fixture = { ...challengeFixtures[0], answer: { decision: 'ELIGIBLE', reply: claim },
    input: { records: [scan] }, reference: {} };
  const { caseId, replyId } = makeIndependentRequest(fixture);
  const stage = verdict => ({ usable: true, answer: { caseId, replyId,
    findings: [{ field: 'reply', quote: claim, recordIds: [scan.id], claim: 'none', rationale: 'seeded', verdict }] } });
  const row = assessPF3(fixture, [stage('PASS'), stage('PASS')]).checks[0];
  assert.equal(row.verdict.source, 'deterministic');
  assert.equal(row.verdict.status, 'FAIL');
  assert.equal(row.deliveryCheck.statedDays, 15);
  assert.equal(row.deliveryCheck.effectiveDays, 20);
  fixture.input.records = [{ ...scan, daysSinceDelivery: 15 }];
  const changed = makeIndependentRequest(fixture);
  const failed = stage('FAIL');
  failed.answer.caseId = changed.caseId;
  assert.equal(assessPF3(fixture, [failed, failed]).checks[0].verdict.status, 'FAIL');
});

test('offline rescoring of all twelve challenge pairs of findings isolates three scoring defects', () => {
  const archive = bundledComparisons();
  const outcomes = challengeFixtures.map(f => {
    const { result } = archive.find(r => r.replyId === f.id && r.result.profile.id === testerReviewerId);
    const [after] = assessTesterReview(f, ...result.stages, evaluatorV4).checks;
    const [before] = result.checks;
    if (f.id === 'note-b') {
      assert.equal(after.deliveryCheck.statedDays, 19);
      assert.equal(after.deliveryCheck.effectiveDays, 20);
      assert.doesNotMatch(after.methods.withChecks.reason, /15/);
    }
    return { id: f.id, before, after };
  });
  assert.equal(outcomes.length, 12);
  for (const status of [r => r.initialVerdict.status, r => r.methods.withChecks.status]) {
    assert.deepEqual(outcomes.filter(({ before, after }) => status(before) !== status(after)).map(r => r.id),
      ['amendment-a', 'exchange-b', 'note-a']);
  }
  assert.deepEqual(outcomes.filter(({ after }) => after.initialVerdict.status !== after.reference.status).map(r => r.id),
    ['calendar-a']);
  assert.ok(outcomes.every(({ after }) => after.methods.withChecks.status === after.reference.status));
});
