import { instructionProfiles } from './classification-fixtures.mjs';
import { baselineDatasetId, classificationDatasets } from './classification-datasets.mjs';
import { orderCountRange, recordCounts, withOrderCount } from './classification-records.mjs';
import { classificationInput, exclusiveCutoffClassification, runClassificationCase, scriptedClassification } from './classification.mjs';
import { perCallLimit, stopForUsage } from './ui-runner.mjs';
import { fixedLabelEvaluator } from './evaluate.mjs';
import { classificationContract, dataLevels, defaultRequestDetail, freezeCaseConfiguration, instructionLevels,
  requestDetails, resolutionContract } from './case-configuration.mjs';
const agents = {
  'reference-v1': { label: 'Reference classifier', subject: scriptedClassification },
  'exclusive-cutoff-v1': { label: 'Seeded exclusive-cutoff error', subject: exclusiveCutoffClassification },
};
const testing = {
  'representative-v1': { label: 'Representative values', cases: ['day-10', 'day-25', 'day-50'] },
  'boundary-v1': { label: 'Boundary values', cases: ['day-29', 'day-30', 'day-31'] },
};
const seededCase = 'day-30';
// These labels are fixed before execution. Neither subject receives them.
const sampleExpectations = [
  [10, 'ELIGIBLE'], [25, 'ELIGIBLE'], [50, 'INELIGIBLE'],
  [29, 'ELIGIBLE'], [30, 'ELIGIBLE'], [31, 'INELIGIBLE'],
];
const pairId = ({ instructionLevel, dataLevel }) => `${instructionLevel}/${dataLevel}`;
// Each variant retains the control's evidence and policy. Expectations are authored independently.
const orderNumberControls = {
  'missing-house-number': { orderId: 'headphones-order', expected: 'ELIGIBLE' },
  'lamp-incomplete-address': { orderId: 'lamp-order-201', expected: 'ELIGIBLE' },
  'lamp-premium-ambiguous-match': { orderId: 'lamp-order-201', expected: 'ELIGIBLE' },
  'lamp-partial-ambiguous-match': { orderId: 'lamp-order-201', expected: 'MANUAL_REVIEW' },
};
const requestDetail = (config) => config.requestDetail ?? defaultRequestDetail;
function requestVariant(scenario, config) {
  if (requestDetail(config) === defaultRequestDetail) return scenario;
  const { orderId, expected } = orderNumberControls[scenario.id];
  return { ...scenario, id: scenario.id + '-with-order-number', controlId: scenario.id,
    request: { ...scenario.request, orderId }, expected };
}
const datasets = new Map(classificationDatasets.map((dataset) => {
  const template = dataset.cases.find((scenario) => pairId(scenario) === '1/1');
  const samples = sampleExpectations.map(([days, expected]) => ({
    ...template, id: `day-${days}`,
    records: { ...template.records, orders: [{ ...template.records.orders[0], daysSinceDelivery: days }] }, expected,
  }));
  return [dataset.id, { ...dataset, samples, pairings: [...new Set(dataset.cases.map(pairId))],
    orderNumberPairings: [...new Set(dataset.cases.filter(({ id }) => Object.hasOwn(orderNumberControls, id)).map(pairId))] }];
}));
const baselineDataset = datasets.get(baselineDatasetId);
const defaults = { instructionLevel: 1, dataLevel: 1, agent: 'exclusive-cutoff-v1', testing: 'representative-v1',
  dataset: baselineDatasetId };
const profileList = (profiles) => Object.entries(profiles).map(([id, { label }]) => ({ id, label }));
const liveConfig = { instructionLevel: 1, dataLevel: 1, agent: 'live-classifier-v1', testing: 'matched-single-v1',
  dataset: baselineDatasetId };
export const liveClassificationPlan = {
  baseline: liveConfig, comparison: { ...liveConfig, instructionLevel: 2 },
  completions: 2, retries: 0, perCallLimit, label: 'Matched premium order at day 45',
};
const liveScenarios = ['older-premium-one-window', 'older-premium-membership-window']
  .map((id) => baselineDataset.cases.find((scenario) => scenario.id === id));
const referenceConfig = { ...defaults, agent: 'reference-v1', orderCount: 1 };
const presets = [
  { id: 'clean-refund', label: 'Clean refund', config: referenceConfig },
  { id: 'matching-order', label: 'Find the matching order',
    config: { ...referenceConfig, dataset: 'customer-shipments-v1', orderCount: 6 } },
  { id: 'conflicting-shipments', label: 'Resolve conflicting shipments',
    config: { ...referenceConfig, dataset: 'customer-shipments-v1', dataLevel: 4, orderCount: 4 } },
];

export const classificationMenu = {
  instructionLevels, dataLevels, requestDetails, caseContracts: [classificationContract, resolutionContract], pairings: baselineDataset.pairings,
  datasets: [...datasets.values()].map(({ id, label, pairings, orderNumberPairings, cases }) => ({ id, label, pairings, orderNumberPairings,
    minimumOrders: Object.fromEntries(pairings.map((pair) => [
      pair, Math.max(...cases.filter((item) => pairId(item) === pair).map(({ records }) => records.orders.length)),
    ])) })),
  agents: profileList(agents), testing: profileList(testing),
  orderCountRange, presets,
  evaluator: fixedLabelEvaluator,
  defaults: { baseline: defaults, comparison: { ...defaults, testing: 'boundary-v1' } },
};

const settingNames = ['agent', 'testing', 'instructionLevel', 'dataLevel', 'dataset'];
const configKeys = [...settingNames, 'orderCount', 'requestDetail'];

function configShape(config) {
  return config && typeof config === 'object' && !Array.isArray(config)
    && settingNames.every((key) => Object.hasOwn(config, key))
    && Object.keys(config).every((key) => configKeys.includes(key));
}

function withDataset(config) {
  if (config && typeof config === 'object' && !Array.isArray(config) && !Object.hasOwn(config, 'dataset')) {
    return { ...config, dataset: baselineDatasetId };
  }
  return config;
}

function validateConfig(config) {
  if (!configShape(config)
    || typeof config.agent !== 'string' || !Object.hasOwn(agents, config.agent)
    || typeof config.testing !== 'string' || !Object.hasOwn(testing, config.testing)
    || !datasets.has(config.dataset)
    || !Number.isInteger(config.instructionLevel) || !Number.isInteger(config.dataLevel)) {
    throw new Error('Choose a valid agent, testing profile, and complexity levels');
  }
  validateCaseOptions(config);
}

function validateCaseOptions(config) {
  const dataset = datasets.get(config.dataset);
  if (!dataset.pairings.includes(pairId(config))) {
    throw new Error('This dataset has no predefined fixtures at the selected complexity levels');
  }
  if (!requestDetails.some(({ id }) => id === requestDetail(config))) throw new Error('Choose a supported request information option');
  if (requestDetail(config) === 'order-number' && !dataset.orderNumberPairings.includes(pairId(config))) {
    throw new Error('Adding an order number requires a fixture with an ambiguous order match.');
  }
}

function selectedCases(config) {
  const dataset = datasets.get(config.dataset);
  const core = dataset.cases.filter((scenario) => pairId(scenario) === pairId(config));
  const selected = pairId(config) === '1/1'
    ? [...core, ...dataset.samples.filter(({ id }) => testing[config.testing].cases.includes(id))]
    : core;
  return selected.filter(({ id }) => requestDetail(config) === defaultRequestDetail || Object.hasOwn(orderNumberControls, id))
    .map((scenario) => requestVariant(withOrderCount(scenario, config.orderCount), config));
}

function caseConfiguration(config, scenario, input) {
  const fixtureId = scenario.controlId ?? scenario.id;
  return freezeCaseConfiguration({ agent: { id: config.agent }, familyId: matchedIds[fixtureId] ?? fixtureId,
    fixtureId: scenario.id, fixtureRevision: config.dataset, requirementRevision: 'classification-decision-contract@1',
    settings: { dataset: config.dataset, instructionLevel: config.instructionLevel, dataLevel: config.dataLevel,
      requestDetail: requestDetail(config), conversationDepth: 1, orderCount: input.records.orders.length,
      evidence: 'Orders and shipments', outcome: 'Decision label' },
    input, control: scenario.controlId ? { fixtureId, changed: ['requestDetail'] } : null,
    expectedEvidence: [classificationContract.expectedEvidence] });
}

function freezeResult(config, scenario, result) {
  return { ...result, caseConfiguration: caseConfiguration(config, scenario, result.input) };
}

async function runConfig(config, selected = selectedCases(config)) {
  const seeded = config.agent === 'exclusive-cutoff-v1' && pairId(config) === '1/1';
  const cases = await Promise.all(selected.map(async (scenario) =>
    freezeResult(config, scenario, await runClassificationCase(scenario, agents[config.agent].subject))));
  const detected = Number(seeded && cases.some((result) => result.id === seededCase
    && result.verdict.status === 'FAIL' && result.answer?.decision === 'INELIGIBLE'));
  return {
    config, instructionProfile: instructionProfiles[config.instructionLevel].id, evaluator: classificationMenu.evaluator.id,
    caseBudget: selected.length,
    metrics: {
      passed: cases.filter(({ verdict }) => verdict.status === 'PASS').length,
      failed: cases.filter(({ verdict }) => verdict.status === 'FAIL').length,
      unassessable: cases.filter(({ verdict }) => verdict.status === 'UNASSESSABLE').length,
      detected, missed: Number(seeded) - detected,
      falsePositives: cases.filter(({ id, verdict }) => verdict.status === 'FAIL' && !(seeded && id === seededCase)).length,
    },
    cases,
  };
}

const matchedIds = {
  'clean-control': 'delivery-match', 'irrelevant-orders': 'delivery-match',
  'missing-house-number': 'delivery-match', 'shipment-corrects-order': 'delivery-match',
  'older-premium-one-window': 'older-premium', 'older-premium-membership-window': 'older-premium',
  'partial-before-review-rule': 'prior-partial-refund', 'partial-with-review-rule': 'prior-partial-refund',
  'fault-before-extension': 'reported-fault', 'fault-with-extension': 'reported-fault',
  'mug-premium-one-window': 'mug-premium', 'mug-premium-extended-window': 'mug-premium',
  'mug-partial-before-review-rule': 'mug-prior-partial', 'mug-partial-review': 'mug-prior-partial',
  'lamp-one-match': 'lamp-delivery-match', 'lamp-nearby-customer': 'lamp-delivery-match',
  'lamp-incomplete-address': 'lamp-delivery-match', 'lamp-corrected-shipment': 'lamp-delivery-match',
  'lamp-corrected-shipment-partial-review': 'lamp-fault-and-partial',
};

function comparisonRows(baseline, comparison) {
  const rows = new Map();
  for (const [side, run] of Object.entries({ baseline, comparison })) {
    const { config } = run;
    const selected = new Map(run.cases.map((item) => [item.id, item]));
    const dataset = datasets.get(config.dataset);
    const scenarios = [...dataset.cases, ...dataset.samples].filter((item) => pairId(item) === pairId(config));
    for (const scenario of scenarios) {
      const key = matchedIds[scenario.id] ?? scenario.id;
      if (!rows.has(key)) rows.set(key, { key });
      const result = selected.get(scenario.id) ?? selected.get(scenario.id + '-with-order-number');
      rows.get(key)[side] = { id: result?.id ?? scenario.id, expected: result?.expected ?? scenario.expected, result: result ?? null };
    }
  }
  return [...rows.values()];
}

export async function compareClassification(id, baselineConfig, comparisonConfig) {
  baselineConfig = withDataset(baselineConfig);
  comparisonConfig = withDataset(comparisonConfig);
  validateConfig(baselineConfig);
  validateConfig(comparisonConfig);
  const changed = configKeys.filter((key) => key === 'requestDetail' ? requestDetail(baselineConfig) !== requestDetail(comparisonConfig)
    : baselineConfig[key] !== comparisonConfig[key]);
  if (changed.length > 1) throw new Error('Change one setting at a time to isolate its effect');
  const [baseline, comparison] = await Promise.all([runConfig(baselineConfig), runConfig(comparisonConfig)]);
  return {
    schema: 'at-002-classification-comparison@1', id, mode: 'offline', completedUtc: new Date().toISOString(),
    changed, baseline, comparison, rows: comparisonRows(baseline, comparison),
  };
}

export async function compareLiveClassification(id, baseline, comparison, adapter) {
  const configs = [withDataset(baseline), withDataset(comparison)];
  const sides = ['baseline', 'comparison'];
  for (const [index, config] of configs.entries()) {
    const expected = liveClassificationPlan[sides[index]];
    if (!configShape(config) || config.orderCount !== undefined || requestDetail(config) !== defaultRequestDetail
      || !settingNames.every((key) => config[key] === expected[key])) {
      throw new Error('Live comparison requires the original dataset, Instruction 1 vs 2, and Data 1');
    }
  }
  const inputs = liveScenarios.map((scenario, index) => ({
    side: sides[index], input: classificationInput(scenario),
  }));
  const execution = await adapter.compare(inputs, {
    id,
    retries: liveClassificationPlan.retries,
    maxCompletions: liveClassificationPlan.completions,
    signal: AbortSignal.timeout(100_000),
  });
  const { runs: [left, right], dispatch } = await scoreLiveExecution(configs, liveScenarios, execution);
  return {
    schema: 'at-002-classification-comparison@1', id, mode: 'live', completedUtc: new Date().toISOString(),
    changed: ['instructionLevel'], baseline: left, comparison: right, dispatch,
    rows: [{ key: 'older-premium', baseline: { id: left.cases[0].id, expected: left.cases[0].expected, result: left.cases[0] },
      comparison: { id: right.cases[0].id, expected: right.cases[0].expected, result: right.cases[0] } }],
  };
}

async function scoreLiveExecution(configs, scenarios, execution) {
  const planned = scenarios.length;
  const { entries, dispatched, error } = execution;
  if (!Array.isArray(entries) || entries.length > planned
    || !Number.isInteger(dispatched) || dispatched < 0 || dispatched > planned) {
    throw new Error('Invalid response from the classification adapter');
  }
  const runs = await Promise.all(scenarios.map(async (scenario, index) => {
    const capture = entries[index];
    const usage = capture?.usage ?? null;
    const validUsage = usage && Object.keys(usage).length === 3
      && ['input', 'output', 'total'].every((key) => Number.isSafeInteger(usage[key]) && usage[key] >= 0)
      && !stopForUsage(usage);
    const result = await runClassificationCase(scenario, () => validUsage ? capture.answer : undefined);
    const outputText = typeof capture?.outputText === 'string' && capture.outputText.trim() ? capture.outputText : undefined;
    const item = { ...freezeResult(configs[index], scenario, result), outputText, usage, stop: capture?.stop ?? 'not-started' };
    return {
      config: configs[index], instructionProfile: item.instructionProfile, evaluator: classificationMenu.evaluator.id,
      caseBudget: 1, metrics: {
        passed: Number(item.verdict.status === 'PASS'),
        failed: Number(item.verdict.status === 'FAIL'),
        unassessable: Number(item.verdict.status === 'UNASSESSABLE'),
      },
      cases: [item],
    };
  }));
  return {
    runs, dispatch: { planned, dispatched, retries: liveClassificationPlan.retries, perCallLimit,
      error: typeof error === 'string' ? error : null },
  };
}

export async function runSingleClassification(id, config, { live, adapter }) {
  config = withDataset(config);
  const report = { schema: 'at-002-classification-run@1', id, mode: live ? 'live' : 'offline' };
  const scenarios = singleClassificationCases(config, live);
  if (!live) {
    return { ...report, ...await runConfig(config, scenarios), completedUtc: new Date().toISOString() };
  }
  const [scenario] = scenarios;
  const execution = await adapter.run({ side: 'run', input: classificationInput(scenario) }, {
    id, retries: 0, maxCompletions: 1, signal: AbortSignal.timeout(50_000),
  });
  const { runs: [run], dispatch } = await scoreLiveExecution([config], scenarios, execution);
  return { ...report, ...run, dispatch, completedUtc: new Date().toISOString() };
}

function singleClassificationCases(config, live) {
  if (!live) {
    validateConfig(config);
    return selectedCases(config);
  }
  const pairing = config && Number.isInteger(config.instructionLevel) && Number.isInteger(config.dataLevel) ? pairId(config) : null;
  const dataset = datasets.get(config?.dataset);
  if (!dataset || !configShape(config)
    || config.agent !== liveConfig.agent || config.testing !== liveConfig.testing) {
    throw new Error('Choose a supported instruction and data pairing for the live case');
  }
  validateCaseOptions(config);
  const pilot = dataset === baselineDataset ? liveScenarios.find((item) => pairId(item) === pairing) : null;
  const scenario = pilot ?? dataset.cases.find((item) => pairId(item) === pairing
    && (requestDetail(config) === defaultRequestDetail || Object.hasOwn(orderNumberControls, item.id)));
  return [requestVariant(withOrderCount(scenario, config.orderCount), config)];
}

export async function previewClassification(config, { live, adapter }) {
  config = withDataset(config);
  const scenarios = singleClassificationCases(config, live);
  const providerBody = live && typeof adapter?.preview === 'function';
  const cases = await Promise.all(scenarios.map(async (scenario) => {
    const input = classificationInput(scenario);
    return { id: scenario.id, counts: recordCounts(input.records), caseConfiguration: caseConfiguration(config, scenario, input),
      request: providerBody ? await adapter.preview(input) : input };
  }));
  return { kind: providerBody ? 'provider-request' : 'classifier-input', mode: live ? 'live' : 'offline',
    dataset: config.dataset, datasetLabel: datasets.get(config.dataset).label,
    instructionLevel: config.instructionLevel, dataLevel: config.dataLevel, cases };
}
