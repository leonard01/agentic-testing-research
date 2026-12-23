import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classificationCases } from './classification-fixtures.mjs';
import { runClassificationCase } from './classification.mjs';

const getCase = (id) => {
  const scenario = classificationCases.find((entry) => entry.id === id);
  assert.ok(scenario, `Missing fixture ${id}`);
  return scenario;
};

test('the hand-written fixtures contain exactly the eight AT-002 pairings', () => {
  assert.equal(new Set(classificationCases.map(({ id }) => id)).size, classificationCases.length);
  assert.deepEqual(new Set(classificationCases.map(({ instructionLevel, dataLevel }) =>
    `${instructionLevel}/${dataLevel}`)), new Set(['1/1', '2/1', '3/1', '4/1', '1/2', '1/3', '1/4', '4/4']));
});

for (const scenario of classificationCases) {
  test(`AT-002 I${scenario.instructionLevel}/D${scenario.dataLevel} ${scenario.id}`, async () => {
    const result = await runClassificationCase(scenario);
    assert.equal(result.answer.decision, scenario.expected);
    assert.equal(result.verdict.status, 'PASS');
  });
}

test('matched instruction comparisons keep request and records fixed', async () => {
  for (const [earlier, later] of [
    ['older-premium-one-window', 'older-premium-membership-window'],
    ['partial-before-review-rule', 'partial-with-review-rule'],
    ['fault-before-extension', 'fault-with-extension'],
  ]) {
    const before = await runClassificationCase(getCase(earlier));
    const after = await runClassificationCase(getCase(later));
    assert.deepEqual(before.input.request, after.input.request);
    assert.deepEqual(before.input.records, after.input.records);
    assert.notDeepEqual(before.input.policy, after.input.policy);
    assert.notEqual(before.expected, after.expected);
  }
});

test('data comparisons keep the request and policy fixed and preserve the label with irrelevant orders', async () => {
  const baseline = await runClassificationCase(getCase('clean-control'));
  for (const id of ['irrelevant-orders', 'missing-house-number', 'shipment-corrects-order', 'confirmed-shipments-disagree']) {
    const result = await runClassificationCase(getCase(id));
    assert.deepEqual(result.input.request, baseline.input.request);
    assert.deepEqual(result.input.policy, baseline.input.policy);
    assert.notDeepEqual(result.input.records, baseline.input.records);
    if (id === 'irrelevant-orders') assert.deepEqual(result.answer, baseline.answer);
  }
});

test('a replacement subject receives only permitted input and an incorrect label fails', async () => {
  const result = await runClassificationCase(getCase('shipment-corrects-order'), async (input) => {
    assert.deepEqual(Object.keys(input).sort(), ['allowedDecisions', 'instructions', 'policy', 'records', 'request']);
    assert.equal(input.records.orders[0].deliveryAddress.number, '21');
    input.records.orders[0].deliveryAddress.number = '99';
    return { decision: 'INELIGIBLE' };
  });
  assert.equal(result.input.records.orders[0].deliveryAddress.number, '21');
  assert.deepEqual(result.verdict, { status: 'FAIL', reason: 'WRONG_DECISION' });
});
