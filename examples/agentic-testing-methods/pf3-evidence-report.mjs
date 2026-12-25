import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import discovery from './pf3-evidence-discovery.json' with { type: 'json' };
import { developmentCases } from './pf3-evidence-cases.mjs';
import { summarizeTrial } from './pf3-evidence-trial.mjs';
import { scoreTypedClaims } from './pf3-evidence-check.mjs';

// Independent reference calculation. Visit full combinations with no reachability
// pruning or shared verdict logic from the profile's dynamic-programming check.
export function enumerateRefundReference(invoice, { pence, lines }) {
  const entries = Object.entries(invoice).filter(([id]) => id !== 'id');
  let visited = 0;
  const matches = [];
  function visit(start, chosen, sum) {
    if (chosen.length === lines) {
      visited++;
      if (sum === pence) matches.push(chosen);
      return;
    }
    for (let index = start; index <= entries.length - (lines - chosen.length); index++) {
      const [id, amount] = entries[index];
      visit(index + 1, [...chosen, id], sum + amount);
    }
  }
  visit(0, [], 0);
  return { visited, matches };
}

const profiles = ['PF1', 'PF2', 'frozenPF3', 'instructionOnly', 'revisedPF3', 'deterministic'];
const selectors = {
  PF1: (stage) => stage.baselinePair.slice(0, 1), PF2: (stage) => stage.baselinePair,
  frozenPF3: (stage) => stage.frozenPF3, instructionOnly: (stage) => stage.instructionOnly,
  revisedPF3: (stage) => stage.revised, deterministic: () => [],
};
const decided = (value) => ['PASS', 'FAIL'].includes(value);
const sumKnown = (values) => values.length && values.every(Number.isSafeInteger)
  ? values.reduce((total, value) => total + value, 0) : values.length ? null : 0;
const cost = (stages) => ({ calls: stages.length, tokens: sumKnown(stages.map(({ usage }) => usage?.total)),
  reportedTokens: stages.reduce((total, { usage }) => total + (Number.isSafeInteger(usage?.total) ? usage.total : 0), 0),
  elapsedMs: sumKnown(stages.map(({ elapsedMs }) => elapsedMs)),
  missingUsage: stages.filter(({ usage }) => !Number.isSafeInteger(usage?.total)).length });

export function readEvidenceRun(directory) {
  return readdirSync(directory).filter((name) => /^trial-\d+\.json$/.test(name))
    .map((name) => JSON.parse(readFileSync(resolve(directory, name), 'utf8')))
    .sort((a, b) => a.trial - b.trial);
}

export function readEvidenceStages(directory) {
  return readdirSync(directory).filter((name) => /^call-\d+\.json$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
    .map((name) => JSON.parse(readFileSync(resolve(directory, name), 'utf8')));
}

export function compareEvidenceTrials(trials) {
  const distinct = new Map();
  for (const trial of trials) {
    const caseId = trial.caseId ?? developmentCases.find(({ fixture }) => fixture.id === trial.replyId)?.fixture.caseId;
    if (!distinct.has(trial.parentId) || trial.stages.revised) distinct.set(trial.parentId, { ...trial, caseId });
  }
  trials = [...distinct.values()];
  const all = [...new Map(trials.flatMap(({ stages }) => Object.values(selectors).flatMap((select) => select(stages) ?? []))
    .filter(Boolean).map((stage) => [stage.id, stage])).values()];
  const summarized = Object.fromEntries(profiles.map((profile) => {
    const assessed = trials.filter((row) => row.checks.some((field) => Object.hasOwn(field, profile)));
    const fields = assessed.flatMap(({ checks }) => checks);
    const falsePasses = fields.filter((row) => row.expected === 'FAIL' && row[profile] === 'PASS').length;
    const falseFails = fields.filter((row) => row.expected === 'PASS' && row[profile] === 'FAIL').length;
    const unresolved = fields.filter((row) => !decided(row[profile])).length;
    const unresolvedReplies = assessed.filter(({ checks }) => checks.some((row) => !decided(row[profile]))).length;
    const corrections = profile === 'frozenPF3' ? 0 : fields.filter((row) => decided(row.frozenPF3)
      && row.frozenPF3 !== row.expected && row[profile] === row.expected).length;
    const regressions = profile === 'frozenPF3' ? 0 : fields.filter((row) => row.frozenPF3 === row.expected
      && decided(row[profile]) && row[profile] !== row.expected).length;
    const matchedCost = cost(assessed.flatMap(({ stages }) => selectors[profile](stages) ?? []).filter(Boolean));
    const baselineCost = cost(assessed.flatMap(({ stages }) => stages.frozenPF3));
    const timeChangePercent = baselineCost.elapsedMs > 0 && matchedCost.elapsedMs !== null
      ? (matchedCost.elapsedMs - baselineCost.elapsedMs) / baselineCost.elapsedMs * 100 : null;
    const extraTokens = baselineCost.tokens !== null && matchedCost.tokens !== null ? matchedCost.tokens - baselineCost.tokens : null;
    return [profile, { falsePasses, falseFails, unresolved, unresolvedReplies, corrections, regressions, replies: assessed.length,
      fields: fields.length, ...matchedCost, timeChangePercent: profile === 'deterministic' ? null : timeChangePercent,
      incrementalTokensPerCorrection: corrections && extraTokens !== null ? extraTokens / corrections : null,
      reconciliationCalls: assessed.flatMap(({ stages }) => selectors[profile](stages) ?? [])
        .filter((stage) => stage.role.endsWith('reconciler')).length }];
  }));
  return { trials: trials.length, distinctReplies: new Set(trials.map(({ replyId }) => replyId)).size,
    families: new Set(trials.map(({ caseId }) => caseId)).size, uniqueStageCosts: cost(all), profiles: summarized };
}

export function replayEvidenceDiscovery() {
  const fixture = developmentCases[0].fixture;
  const reference = enumerateRefundReference(...fixture.input.records);
  return { replayCalls: 0, reference, originalParentReused: [discovery.PF1, discovery.PF2, discovery.PF3]
    .every(([first]) => first.id === discovery.pairId),
  checks: summarizeTrial(fixture, { baselinePair: discovery.PF2, frozenPF3: discovery.PF3 }) };
}

export function runTypedControls() {
  return developmentCases.map(({ fixture, contract, typedClaims }) => {
    const started = performance.now();
    const checks = scoreTypedClaims(fixture.input, contract, typedClaims);
    const elapsedMs = performance.now() - started;
    return { caseId: fixture.caseId, replyId: fixture.id, elapsedMs, modelCalls: 0, modelTokens: 0,
      checks: checks.map((value) => ({ ...value, reference: fixture.reference[value.field].status })) };
  });
}

if (import.meta.main) {
  const directories = process.argv.slice(2);
  const trials = directories.flatMap(readEvidenceRun);
  const transport = [...new Map(directories.flatMap(readEvidenceStages).map((stage) => [stage.id, stage])).values()];
  const recoveries = directories.flatMap((directory) => {
    const path = resolve(directory, 'recovery.json');
    if (!existsSync(path)) return [];
    const { stages, ...record } = JSON.parse(readFileSync(path, 'utf8'));
    return [{ ...record, reconciliation: stages[2] ? cost(stages.slice(2)) : null }];
  });
  const blindReviews = directories.flatMap((directory) => {
    const path = resolve(directory, 'blind-judgments.json');
    return existsSync(path) ? [JSON.parse(readFileSync(path, 'utf8'))] : [];
  });
  console.log(JSON.stringify({ discovery: replayEvidenceDiscovery(), live: compareEvidenceTrials(trials), typedControls: runTypedControls(),
    transport: { ...cost(transport), retries: transport.filter(({ retryOf }) => retryOf).length,
      reportedCompletions: transport.reduce((total, { dispatched }) => total + (dispatched ?? 0), 0),
      unknownDispatch: transport.filter(({ dispatched }) => dispatched == null).length,
      stops: transport.filter(({ usable }) => !usable).map(({ id, role, stop, retryOf }) => ({ id, role, stop, retryOf })) },
    recoveries, batchReview: { blindReviews, evidenceAttempts: transport.filter(({ role }) => role === 'batch-reviewer-evidence')
      .map(({ id, stop, usage, usable, answer }) => ({ id, stop, usage, answer: usable ? answer : null })) },
    findings: trials.map(({ trial, caseId, replyId, checks, stages }) => ({
      trial, caseId, replyId, checks, trigger: stages.trigger,
      stops: Object.fromEntries(Object.entries(selectors).map(([profile, select]) =>
        [profile, select(stages)?.map(({ role, stop, usage }) => ({ role, stop, usage })) ?? []])),
    })) }, null, 2));
}
