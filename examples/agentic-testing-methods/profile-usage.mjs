import { profileCatalogue } from './profile-catalogue.mjs';

// Keep archived profile IDs, timing keys and signed evidence intact.
export const profileLabel = label => label?.replace(/\bPF(?=\d)/g, 'TP');
export const warningThreshold = 100_000;
const valid = n => Number.isSafeInteger(n) && n >= 0;

// Output already includes reasoning. Retain the original counts for old recordings and totals.
export function usageBreakdown(usage) {
  if (!usage) return null;
  const { input, output, total } = usage;
  const reasoning = usage.reasoning ?? usage.completion_tokens_details?.reasoning_tokens;
  if (valid(reasoning) && valid(output) && reasoning <= output) {
    return { input, output, total, reasoning, response: output - reasoning };
  }
  return { input, output, total };
}

export function usageText(raw) {
  const usage = usageBreakdown(raw);
  if (!usage) return 'Token usage unavailable';
  const number = n => valid(n) ? n.toLocaleString('en-US') : 'unknown';
  const split = valid(usage.reasoning)
    ? number(usage.reasoning) + ' reasoning · ' + number(usage.response) + ' response'
    : number(usage.output) + ' combined output · split unavailable';
  return number(usage.input) + ' input · ' + split + ' · ' + number(usage.total) + ' total tokens'
    + (usage.total >= warningThreshold ? ' · ' + number(warningThreshold) + '+ token alert' : '');
}

// Shared by the runner and the UI. A profile owns every stage it needs.
// The execution ledger counts a shared provider call only once, by call ID.
export function callPlan(indices, fresh, review) {
  const subject = Number(fresh);
  const stages = new Set(indices.flatMap(i => profileCatalogue[i].stages));
  const has = role => Number(stages.has(role));
  const resultsReview = review ? 2 : 0;
  return { subject, tester: has('tester'), reviewer: has('reviewer'), blind: has('independent'),
    reconciliation: has('reconciler'), solver: has('solver'), challenger: has('challenger'),
    witness: has('witness'), support: has('support'), opposition: has('opposition'),
    adjudicators: [...stages].filter(s=>s.startsWith('judge')).length, resultsReview,
    maximum: subject + stages.size + resultsReview };
}

function sum(values) {
  return values.every(n => Number.isFinite(n) && n >= 0) ? values.reduce((a, b) => a + b, 0) : null;
}

function measure(stages, recorded) {
  const calls = stages.map(s => recorded && s.reused ? 1 : s.dispatched);
  const usage = stages.map(s => usageBreakdown(s.usage));
  const tokens = key => sum(usage.map((u, i) => calls[i] === 0 ? 0 : u?.[key]));
  return {
    calls: sum(calls),
    tokens: tokens('total'), input: tokens('input'), reasoning: tokens('reasoning'), response: tokens('response'),
    elapsedMs: sum(stages.map((s, i) => calls[i] === 0 ? 0 : s.elapsedMs)),
  };
}

function stagesForRun(run) {
  const all = run.results.flatMap(r => r.stages);
  const unique = new Map();
  for (const s of all) {
    // Prefer the original dispatch over any alias. Equal prompts can be distinct calls.
    const id = s.id || s;
    if (!unique.has(id) || !s.reused) unique.set(id, s);
  }
  const tests = [...unique.values()];
  const reviews = run.results.flatMap(r => r.verification
    ? [r.verification.stage, ...(r.verification.analysis?.attempts ?? [])].filter(Boolean) : []);
  const subject = run.subject ? [run.subject] : [];
  return { subject, tests, reviews, all };
}

export function executionStages(run) {
  const { subject, tests, reviews } = stagesForRun(run);
  return [...subject, ...tests, ...reviews];
}

// Pass unique physical calls. Each saved capture batch has a separate clock
// so promoting a case tomorrow does not add a day of wait time.
export function executionTiming(stages) {
  const batches = new Map();
  let aggregateMs = 0, queueMs = 0;
  if (!stages?.length) return null;
  for (const stage of stages) {
    const { batch, queued, started, ended } = stage.interval ?? {};
    if (![queued, started, ended].every(valid) || queued > started || started > ended
        || ended - started !== stage.elapsedMs) return null;
    const b = batches.get(batch) ?? { first: queued, last: ended };
    batches.set(batch, { first: Math.min(b.first, queued), last: Math.max(b.last, ended) });
    aggregateMs += ended - started;
    queueMs += started - queued;
  }
  const wallMs = [...batches.values()].reduce((sum, b) => sum + b.last - b.first, 0);
  return { aggregateMs, wallMs, queueMs, batches: batches.size };
}

export function executionCosts(run) {
  const recorded = run.mode === 'captured';
  const { subject, tests, reviews, all } = stagesForRun(run);
  const testing = measure(tests, recorded);
  const standalone = measure(all, true);
  const savedTokens = Number.isFinite(standalone.tokens) && Number.isFinite(testing.tokens)
    ? standalone.tokens - testing.tokens : null;
  return { testing, standalone, savedTokens,
    savedPercent: standalone.tokens > 0 && savedTokens !== null
      ? Number((100 * savedTokens / standalone.tokens).toFixed(1)) : null,
    subject: measure(subject, recorded), review: measure(reviews, recorded),
    total: measure([...subject, ...tests, ...reviews], recorded) };
}
