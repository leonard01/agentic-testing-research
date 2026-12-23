import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { classificationMenu, compareClassification } from './classification-comparison.mjs';
import { runDirectory } from './ui-runner.mjs';
import { createUiServer } from './ui-server.mjs';

const { baseline, comparison } = classificationMenu.defaults;

test('matched case budgets expose the exclusive-cutoff error only in the boundary suite', async () => {
  const report = await compareClassification(randomUUID(), baseline, comparison);
  assert.deepEqual(report.changed, ['testing']);
  assert.equal(report.baseline.caseBudget, report.comparison.caseBudget);
  assert.deepEqual(report.baseline.metrics, { passed: 5, failed: 0, unassessable: 0, detected: 0, missed: 1, falsePositives: 0 });
  assert.deepEqual(report.comparison.metrics, { passed: 4, failed: 1, unassessable: 0, detected: 1, missed: 0, falsePositives: 0 });
  const cutoff = report.rows.find(({ key }) => key === 'day-30');
  assert.deepEqual(cutoff.baseline, { id: 'day-30', expected: 'ELIGIBLE', result: null });
  assert.equal(cutoff.comparison.result.answer.decision, 'INELIGIBLE');

  const reference = { ...baseline, agent: 'reference-v1' };
  const referenceReport = await compareClassification(randomUUID(), reference, { ...reference, testing: comparison.testing });
  assert.equal(referenceReport.baseline.metrics.passed, 5);
  assert.equal(referenceReport.comparison.metrics.passed, 5);
  assert.equal(referenceReport.comparison.metrics.detected, 0);
});

test('the agent can change independently, and every approved complexity pairing runs', async () => {
  const reference = { ...comparison, agent: 'reference-v1' };
  const report = await compareClassification(randomUUID(), reference, comparison);
  assert.deepEqual(report.changed, ['agent']);
  const context = (cases) => cases.map(({ id, input, expected }) => ({ id, input, expected }));
  assert.deepEqual(context(report.baseline.cases), context(report.comparison.cases));
  for (const pairing of classificationMenu.pairings) {
    const [instructionLevel, dataLevel] = pairing.split('/').map(Number);
    const config = { ...reference, instructionLevel, dataLevel };
    const result = await compareClassification(randomUUID(), config, config);
    assert.equal(result.baseline.cases.length, result.baseline.metrics.passed);
  }
  await assert.rejects(compareClassification(randomUUID(), reference, { ...reference, instructionLevel: 2, dataLevel: 2 }),
    /no predefined fixtures/);
  await assert.rejects(compareClassification(randomUUID(), reference, baseline), /Change one setting/);
});

test('the classification page saves offline evidence and rejects duplicate or foreign launches', async () => {
  const server = createUiServer({ adapter: {
    complete() { assert.fail('Classification must never invoke the live adapter'); },
  } });
  const id = randomUUID();
  const file = new URL(`${id}.json`, runDirectory);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(origin + '/classification');
    assert.equal(page.status, 200);
    const nonce = (await page.text()).match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const request = (source) => fetch(origin + '/api/classification', {
      method: 'POST', headers: { Origin: source, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify({ id, baseline, comparison }),
    });
    assert.equal((await request('https://example.invalid')).status, 403);
    const response = await request(origin);
    assert.equal(response.status, 201);
    const report = await response.json();
    assert.equal(report.mode, 'offline');
    const download = await fetch(origin + '/runs/' + id + '.json');
    assert.equal(download.status, 200);
    assert.deepEqual(await download.json(), report);
    assert.equal((await request(origin)).status, 409);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(file, { force: true });
  }
});
