import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { classificationMenu, compareClassification, liveClassificationPlan, previewClassification,
  runSingleClassification } from './classification-comparison.mjs';
import { configurationProblem, dataQualityHelp } from './classification-controls.mjs';
import { runDirectory } from './ui-runner.mjs';
import { createUiServer } from './ui-server.mjs';

const { baseline, comparison } = classificationMenu.defaults;

test('configuration help names only the available quality options for the selected dataset and instruction', () => {
  const config = { ...baseline, dataset: 'customer-shipments-v1', instructionLevel: 4, orderCount: 20 };
  assert.equal(configurationProblem(classificationMenu, config),
    'For this dataset at Instruction 4, choose Conflicting records.');
  assert.equal(configurationProblem(classificationMenu, { ...config, dataLevel: 4 }), '');
  assert.equal(dataQualityHelp(classificationMenu, { ...config, instructionLevel: 1 }),
    'For this dataset at Instruction 1, choose Complete records, More complete records, Incomplete or ambiguous records, or Conflicting records.');
  assert.equal(dataQualityHelp(classificationMenu, { ...config, instructionLevel: 2 }),
    'For this dataset at Instruction 2, choose Complete records, Incomplete or ambiguous records, or Conflicting records.');
  assert.equal(dataQualityHelp(classificationMenu, { ...config, instructionLevel: 3 }),
    'For this dataset at Instruction 3, choose Complete records, Incomplete or ambiguous records, or Conflicting records.');
  assert.equal(dataQualityHelp(classificationMenu, { ...config, dataset: 'membership-returns-v1' }),
    'For this dataset at Instruction 4, choose Complete records.');
  assert.match(configurationProblem(classificationMenu, { ...config, instructionLevel: 1, dataLevel: 3, orderCount: 1 }),
    /at least 2 orders/);
});

test('shipment fixtures apply membership windows and partial-refund exceptions only after resolving the order', async () => {
  const config = { ...baseline, dataset: 'customer-shipments-v1', agent: 'reference-v1',
    orderCount: 20 };
  const expected = [
    [2, 1, ['ELIGIBLE', 'INELIGIBLE']], [2, 3, ['NEEDS_CLARIFICATION']], [2, 4, ['ELIGIBLE', 'NEEDS_CLARIFICATION']],
    [3, 1, ['MANUAL_REVIEW']], [3, 3, ['NEEDS_CLARIFICATION']], [3, 4, ['MANUAL_REVIEW', 'NEEDS_CLARIFICATION']],
  ];
  for (const [instructionLevel, dataLevel, labels] of expected) {
    const selection = { ...config, instructionLevel, dataLevel };
    assert.equal(configurationProblem(classificationMenu, selection), '');
    const report = await runSingleClassification(randomUUID(), selection, { live: false });
    assert.deepEqual(report.cases.map(({ answer }) => answer.decision), labels);
    assert.equal(report.metrics.passed, labels.length);
  }
});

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

test('the confirmed live pilot sends one matched input per side and saves the independently scored usage', async () => {
  const id = randomUUID();
  const file = new URL(`${id}.json`, runDirectory);
  let calls = 0;
  const classificationAdapter = {
    label: 'Test classifier',
    async compare(pair, options) {
      calls += 1;
      assert.equal(options.maxCompletions, 2);
      assert.equal(options.retries, 0);
      const [left, right] = pair;
      assert.deepEqual(left.input.request, right.input.request);
      assert.deepEqual(left.input.records, right.input.records);
      assert.deepEqual(left.input.policy, { standardDays: 30 });
      assert.deepEqual(right.input.policy, { standardDays: 30, premiumDays: 60 });
      assert(!Object.hasOwn(left, 'expected') && !Object.hasOwn(left.input, 'expected'));
      return { dispatched: 2, entries: ['INELIGIBLE', 'ELIGIBLE'].map((decision) => ({
        answer: { decision }, usage: { input: 100, output: 10, total: 110 }, stop: 'final-response',
      })) };
    },
  };
  const server = createUiServer({ classificationAdapter });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const page = await (await fetch(origin + '/classification')).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const menu = await (await fetch(origin + '/api/classification')).json();
    assert.equal(menu.live.completions, 2);
    assert.equal(menu.live.perCallLimit, 10_000);
    const body = { id, mode: 'live', baseline: liveClassificationPlan.baseline, comparison: liveClassificationPlan.comparison };
    const send = (payload) => fetch(origin + '/api/classification', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify(payload),
    });
    assert.equal((await send(body)).status, 403);
    assert.equal((await send({ ...body, id: randomUUID(), confirmLive: true,
      comparison: { ...body.comparison, instructionLevel: 3 } })).status, 400);
    assert.equal(calls, 0);
    const response = await send({ ...body, confirmLive: true });
    assert.equal(response.status, 201);
    const report = await response.json();
    assert.equal(report.dispatch.dispatched, 2);
    assert.equal(report.baseline.cases[0].verdict.status, 'PASS');
    assert.equal(report.comparison.cases[0].verdict.status, 'PASS');
    assert.equal(report.comparison.cases[0].usage.total, 110);
    assert.equal((await send({ ...body, confirmLive: true })).status, 409);
    assert.equal(calls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(file, { force: true });
  }
});

test('the main runner can classify at selected levels with one configuration and one confirmed live call', async () => {
  let calls = 0;
  const providerRequest = (input) => ({ messages: [{ role: 'user', content: JSON.stringify(input) }], max_tokens: 512 });
  let submitted;
  const server = createUiServer({ classificationAdapter: {
    preview: providerRequest,
    async run(item, options) {
      calls += 1;
      submitted = providerRequest(item.input);
      assert.equal(item.side, 'run');
      assert.equal(options.maxCompletions, 1);
      assert.equal(options.retries, 0);
      assert.equal(item.input.policy.reviewPartialRefund, true);
      assert.equal(item.input.records.shipments.length, 1);
      assert(!Object.hasOwn(item.input, 'expected'));
      return { dispatched: 1, entries: [{
        answer: { decision: 'MANUAL_REVIEW' }, outputText: '{"decision":"MANUAL_REVIEW"}',
        usage: { input: 100, output: 12, total: 112 }, stop: 'final-response',
      }] };
    },
  } });
  const offlineId = randomUUID();
  const liveId = randomUUID();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const main = await (await fetch(origin)).text();
    assert.match(main, /classification-settings/);
    assert.match(main, /\/api\/classification\/run/);
    const nonce = main.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const submit = (payload) => fetch(origin + '/api/classification/run', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify(payload),
    });
    const preset = { ...baseline, agent: 'reference-v1', instructionLevel: 4, dataLevel: 4 };
    const offline = await submit({ id: offlineId, config: preset, mode: 'offline' });
    assert.equal(offline.status, 201);
    assert.equal((await offline.json()).cases[0].verdict.status, 'PASS');
    const request = { id: liveId, mode: 'live', config: {
      ...liveClassificationPlan.baseline, instructionLevel: 4, dataLevel: 4,
    } };
    const preview = (config) => fetch(origin + '/api/classification/preview', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify({ mode: 'live', config }),
    }).then((response) => response.json());
    const lower = await preview(liveClassificationPlan.baseline);
    const higher = await preview(request.config);
    assert.equal(higher.kind, 'provider-request');
    const shown = (item) => JSON.parse(item.cases[0].request.messages[0].content);
    assert.equal(shown(lower).policy.reviewPartialRefund, undefined);
    assert.equal(shown(higher).policy.reviewPartialRefund, true);
    assert.equal(shown(higher).records.shipments.length, 1);
    assert(!Object.hasOwn(shown(higher), 'expected'));
    assert.equal((await submit(request)).status, 403);
    assert.equal(calls, 0);
    const live = await submit({ ...request, confirmLive: true });
    assert.equal(live.status, 201);
    const report = await live.json();
    assert.equal(calls, 1);
    assert.deepEqual(higher.cases[0].request, submitted);
    assert.equal(report.dispatch.dispatched, 1);
    assert.equal(report.cases[0].verdict.status, 'PASS');
    assert.equal(report.cases[0].usage.total, 112);
    assert.equal(report.cases[0].outputText, '{"decision":"MANUAL_REVIEW"}');
    assert.deepEqual(await (await fetch(origin + '/runs/' + liveId + '.json')).json(), report);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const id of [offlineId, liveId]) rmSync(new URL(`${id}.json`, runDirectory), { force: true });
  }
});

test('predefined datasets keep their own records, allowed levels, and independently scored expectations', async () => {
  const reference = { ...baseline, agent: 'reference-v1' };
  for (const dataset of classificationMenu.datasets) {
    for (const pairing of dataset.pairings) {
      const [instructionLevel, dataLevel] = pairing.split('/').map(Number);
      const config = { ...reference, dataset: dataset.id, instructionLevel, dataLevel };
      const preview = await previewClassification(config, { live: false });
      const report = await runSingleClassification(randomUUID(), config, { live: false });
      assert.equal(report.config.dataset, dataset.id);
      assert.equal(report.metrics.passed, report.caseBudget);
      assert.deepEqual(preview.cases.map(({ request }) => request), report.cases.map(({ input }) => input));
      assert(preview.cases.every(({ request }) => !Object.hasOwn(request, 'expected')));
    }
  }
  const matching = { ...reference, dataset: 'customer-shipments-v1', dataLevel: 4 };
  const shipmentCases = await runSingleClassification(randomUUID(), matching, { live: false });
  assert.deepEqual(shipmentCases.cases.map(({ answer }) => answer.decision), ['ELIGIBLE', 'NEEDS_CLARIFICATION']);
  await assert.rejects(previewClassification({ ...matching, instructionLevel: 2, dataLevel: 2 }, { live: false }),
    /no predefined fixtures/);

  const liveConfig = { ...liveClassificationPlan.baseline, dataset: 'membership-returns-v1', instructionLevel: 3 };
  const adapter = {
    preview: (input) => input,
    run: async ({ input }, options) => {
      assert.equal(options.maxCompletions, 1);
      assert.equal(input.records.orders[0].customerId, 'sample-customer-101');
      assert.equal(input.records.orders[0].previousPartialRefund, true);
      return { dispatched: 1, entries: [{
        answer: { decision: 'MANUAL_REVIEW' }, usage: { input: 100, output: 10, total: 110 },
      }] };
    },
  };
  const livePreview = await previewClassification(liveConfig, { live: true, adapter });
  const liveRun = await runSingleClassification(randomUUID(), liveConfig, { live: true, adapter });
  assert.deepEqual(livePreview.cases[0].request, liveRun.cases[0].input);
  assert.equal(liveRun.metrics.passed, 1);
});

test('the presets and custom order counts preserve quality evidence and show actual counts', async () => {
  const presets = classificationMenu.presets;
  assert.deepEqual(presets.map(({ label }) => label),
    ['Clean refund', 'Find the matching order', 'Resolve conflicting shipments']);
  for (const { config } of presets) {
    const preview = await previewClassification(config, { live: false });
    const report = await runSingleClassification(randomUUID(), config, { live: false });
    assert(report.caseBudget > 0 && report.metrics.passed === report.caseBudget);
    assert(preview.cases.every(({ counts }) => counts.orders === config.orderCount));
    assert.deepEqual(preview.cases.map(({ request }) => request), report.cases.map(({ input }) => input));
  }
  const shipmentConfig = presets[2].config;
  const [original, padded] = await Promise.all([1, 12].map((orderCount) => runSingleClassification(randomUUID(),
    { ...shipmentConfig, orderCount }, { live: false })));
  for (const [index, actual] of padded.cases.entries()) {
    const control = original.cases[index];
    assert.equal(actual.input.records.orders.length, 12);
    assert.deepEqual(actual.input.records.orders.filter(({ id }) => !id.startsWith('synthetic-decoy-')),
      control.input.records.orders);
    assert.deepEqual(actual.input.records.shipments, control.input.records.shipments);
    assert.deepEqual(actual.input.policy, control.input.policy);
    assert.equal(actual.expected, control.expected);
    assert.equal(actual.verdict.status, 'PASS');
  }
  const preview = await previewClassification({ ...shipmentConfig, orderCount: 12 }, { live: false });
  assert.deepEqual(preview.cases.map(({ counts }) => counts), [{ orders: 12, shipments: 1 }, { orders: 12, shipments: 2 }]);
  await assert.rejects(previewClassification({ ...shipmentConfig, dataLevel: 3, orderCount: 1 }, { live: false }),
    /at least 2 orders/);
  await assert.rejects(previewClassification({ ...shipmentConfig, orderCount: 21 }, { live: false }), /whole number/);
});
