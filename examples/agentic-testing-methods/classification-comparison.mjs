import { classificationCases, instructionProfiles } from './classification-fixtures.mjs';
import { classificationInput, exclusiveCutoffClassification, runClassificationCase, scriptedClassification } from './classification.mjs';
import { perCallLimit, stopForUsage } from './ui-runner.mjs';

const instructionLevels = [
  ['One rule', 'Apply one rule to make a decision.', 'Check whether the order is within 30 days of delivery.'],
  ['Conditional rules', 'Choose the rule that fits the customer or order.', 'Use a 30-day or 60-day window based on membership at purchase.'],
  ['Exceptions', 'Apply an exception when it takes priority over the usual rule.', 'Send a previous partial refund for review, even inside the return window.'],
  ['Interacting exceptions', 'Decide which applicable exception takes priority.', 'A faulty item may get a longer window, but a previous partial refund still requires review.'],
];
const dataLevels = [
  ['Clean records', 'Use one clear, complete order record.', 'One order matches and has all the fields needed for the decision.'],
  ['More records', 'Find the relevant information among several complete records.', 'Find the matching order among unrelated orders and delivery addresses.'],
  ['Missing or unclear', 'Decide whether there is enough information to answer.', 'A second possible match is missing its house number. Ask for a distinguishing detail.'],
  ['Conflicting or wrong', 'Handle records that disagree or contain an error.', 'Resolve a wrong delivery address using the confirmed shipment, or clarify if shipments disagree.'],
];
const levels = (entries) => entries.map(([name, description, example], index) =>
  ({ level: index + 1, name, description, example }));
const agents = {
  'reference-v1': { label: 'Reference classifier', subject: scriptedClassification },
  'exclusive-cutoff-v1': { label: 'Seeded exclusive-cutoff error', subject: exclusiveCutoffClassification },
};
const testing = {
  'representative-v1': { label: 'Representative values', cases: ['day-10', 'day-25', 'day-50'] },
  'boundary-v1': { label: 'Boundary values', cases: ['day-29', 'day-30', 'day-31'] },
};
const seededCase = 'day-30';
const template = classificationCases.find(({ id }) => id === 'clean-control');
// These labels are fixed before execution. Neither subject receives them.
const samples = [
  [10, 'ELIGIBLE'], [25, 'ELIGIBLE'], [50, 'INELIGIBLE'],
  [29, 'ELIGIBLE'], [30, 'ELIGIBLE'], [31, 'INELIGIBLE'],
].map(([days, expected]) => ({
  ...template,
  id: `day-${days}`,
  records: { ...template.records, orders: [{ ...template.records.orders[0], daysSinceDelivery: days }] },
  expected,
}));
const pairId = ({ instructionLevel, dataLevel }) => `${instructionLevel}/${dataLevel}`;
const caseBank = [...classificationCases, ...samples];
const pairings = [...new Set(classificationCases.map(pairId))];
const defaults = { instructionLevel: 1, dataLevel: 1, agent: 'exclusive-cutoff-v1', testing: 'representative-v1' };
const profileList = (profiles) => Object.entries(profiles).map(([id, { label }]) => ({ id, label }));
const liveConfig = { instructionLevel: 1, dataLevel: 1, agent: 'live-classifier-v1', testing: 'matched-single-v1' };
export const liveClassificationPlan = {
  baseline: liveConfig, comparison: { ...liveConfig, instructionLevel: 2 },
  completions: 2, retries: 0, perCallLimit, label: 'Matched premium order at day 45',
};
const liveScenarios = ['older-premium-one-window', 'older-premium-membership-window']
  .map((id) => classificationCases.find((scenario) => scenario.id === id));

export const classificationMenu = {
  instructionLevels: levels(instructionLevels), dataLevels: levels(dataLevels), pairings,
  agents: profileList(agents), testing: profileList(testing),
  evaluator: { id: 'fixed-label-v1', label: 'Exact decision label' },
  defaults: { baseline: defaults, comparison: { ...defaults, testing: 'boundary-v1' } },
};

const settingNames = ['agent', 'testing', 'instructionLevel', 'dataLevel'];

function validateConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)
    || Object.keys(config).length !== settingNames.length
    || !Object.keys(config).every((key) => settingNames.includes(key))
    || typeof config.agent !== 'string' || !Object.hasOwn(agents, config.agent)
    || typeof config.testing !== 'string' || !Object.hasOwn(testing, config.testing)
    || !Number.isInteger(config.instructionLevel) || !Number.isInteger(config.dataLevel)) {
    throw new Error('Choose a valid agent, testing profile, and complexity levels');
  }
  if (!pairings.includes(pairId(config))) {
    throw new Error('This pairing has no predefined fixtures. Use Data 1, Instruction 1, or Instruction 4 with Data 4');
  }
}

function selectedCases(config) {
  const core = classificationCases.filter((scenario) => pairId(scenario) === pairId(config));
  return pairId(config) === '1/1'
    ? [...core, ...samples.filter(({ id }) => testing[config.testing].cases.includes(id))]
    : core;
}

async function runConfig(config, selected = selectedCases(config)) {
  const seeded = config.agent === 'exclusive-cutoff-v1' && pairId(config) === '1/1';
  const cases = await Promise.all(selected.map((scenario) => runClassificationCase(scenario, agents[config.agent].subject)));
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
};

function comparisonRows(baseline, comparison) {
  const selected = [baseline, comparison].map(({ cases }) => new Map(cases.map((item) => [item.id, item])));
  const relevant = caseBank.filter((scenario) =>
    [baseline, comparison].some(({ config }) => pairId(scenario) === pairId(config)));
  const rows = new Map();
  for (const scenario of relevant) {
    const key = matchedIds[scenario.id] ?? scenario.id;
    if (!rows.has(key)) rows.set(key, { key });
    for (const [index, side] of ['baseline', 'comparison'].entries()) {
      const config = index === 0 ? baseline.config : comparison.config;
      if (pairId(scenario) === pairId(config)) {
        rows.get(key)[side] = { id: scenario.id, expected: scenario.expected, result: selected[index].get(scenario.id) ?? null };
      }
    }
  }
  return [...rows.values()];
}

export async function compareClassification(id, baselineConfig, comparisonConfig) {
  validateConfig(baselineConfig);
  validateConfig(comparisonConfig);
  const changed = settingNames.filter((key) => baselineConfig[key] !== comparisonConfig[key]);
  if (changed.length > 1) throw new Error('Change one setting at a time to isolate its effect');
  const [baseline, comparison] = await Promise.all([runConfig(baselineConfig), runConfig(comparisonConfig)]);
  return {
    schema: 'at-002-classification-comparison@1', id, mode: 'offline', completedUtc: new Date().toISOString(),
    changed, baseline, comparison, rows: comparisonRows(baseline, comparison),
  };
}

export async function compareLiveClassification(id, baseline, comparison, adapter) {
  const configs = [baseline, comparison];
  const sides = ['baseline', 'comparison'];
  for (const [index, config] of configs.entries()) {
    const expected = liveClassificationPlan[sides[index]];
    if (!config || Object.keys(config).length !== settingNames.length
      || !settingNames.every((key) => config[key] === expected[key])) {
      throw new Error('Live mode requires Instruction 1 vs 2, Data 1, and the matched case');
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
    const item = { ...result, outputText, usage, stop: capture?.stop ?? 'not-started' };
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
  const scenario = liveScenarios.find((item) => pairId(item) === pairing)
    ?? classificationCases.find((item) => pairId(item) === pairing);
  if (!scenario || Object.keys(config).length !== settingNames.length
    || config.agent !== liveConfig.agent || config.testing !== liveConfig.testing) {
    throw new Error('Choose a supported instruction and data pairing for the live case');
  }
  return [scenario];
}

export async function previewClassification(config, { live, adapter }) {
  const scenarios = singleClassificationCases(config, live);
  const providerBody = live && typeof adapter?.preview === 'function';
  const cases = await Promise.all(scenarios.map(async (scenario) => {
    const input = classificationInput(scenario);
    return { id: scenario.id, request: providerBody ? await adapter.preview(input) : input };
  }));
  return { kind: providerBody ? 'provider-request' : 'classifier-input', mode: live ? 'live' : 'offline',
    instructionLevel: config.instructionLevel, dataLevel: config.dataLevel, cases };
}
