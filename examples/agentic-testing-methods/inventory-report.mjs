import { testComplexityLabel } from './case-complexity.mjs';
import { referenceScope } from './inventory-reference.mjs';
import { inventoryAgent, scenarios } from './inventory.mjs';
import { audit } from './inventory-audit.mjs';
import { baselines } from './inventory-fixtures.mjs';
import { names } from './inventory-baseline.mjs';
import { profileNames as allNames } from './profile-catalogue.mjs';
import { replayInventory } from './inventory-archive.mjs';
import { executionTiming } from './profile-usage.mjs';
import { percentChange, matchedTP4Changes } from './profile-timing.mjs';

const count = (xs, f) => xs.filter(f).length;
const sum = (xs, f) => xs.every(x => Number.isFinite(f(x))) ? xs.reduce((n, x) => n + f(x), 0) : null;
const rollup = rows => ({ calls: sum(rows, r => r.calls), tokens: sum(rows, r => r.tokens),
  elapsedMs: sum(rows, r => r.elapsedMs) });
const physical = rows => rollup(rows.map(r => ({ calls: r.dispatched, tokens: r.usage?.total, elapsedMs: r.elapsedMs })));
const decided = v => ['PASS','FAIL'].includes(v);
const reviewRole = r => ['result-reviewer','result-reliability-reviewer'].includes(r.role);
const missed = r => ['False pass','False fail'].includes(r.headline.assessment);

function reviewOutcome(result) {
  const v = result.baselineReview;
  if (!v) return { status: 'Not reviewed', analysis: 'Not run', detected: null };
  const complete = v.checks.length && v.checks.every(c => decided(c.reviewStatus));
  const blind = complete ? v.checks.some(c => c.reviewStatus === 'FAIL') ? 'FAIL' : 'PASS' : null;
  const reference = result.headline.referenceStatus;
  const comparable = Boolean(blind && reference && !result.headline.cannotComplete);
  const disagreement = comparable && blind !== result.headline.verdict?.toUpperCase();
  return { status: v.status, reason: v.reason, blind, analysis: v.analysis?.status ?? 'Incomplete',
    disputes: v.checks.filter(c => c.referenceConflict).map(c => c.field),
    detected: comparable ? missed(result) && disagreement : null,
    falseAlarm: comparable && !missed(result) && disagreement,
    diagnosis: v.analysis?.diagnosis ?? null, warning: v.analysis?.reliabilityWarning,
    ...(v.analysis?.calculation?{calculation:v.analysis.calculation}:{}),
    checks: v.checks, unresolved: !complete,
    cost: physical([v.stage, ...(v.analysis?.attempts ?? [])].filter(Boolean)
      .map(s => ({ ...s, dispatched: s.reused ? 1 : s.dispatched }))) };
}

export function describeResult(result, i, all) {
  const name = allNames[i], standalone = result.cost.standalone;
  const predecessor = i <= 1 || i >= names.length ? null : Math.min(3, i - 1);
  const prior = predecessor === null ? null : all[predecessor];
  const comparable = prior && !prior.headline.cannotComplete && !result.headline.cannotComplete;
  const versus = matchedTP4Changes(result,all);
  const fields = result.checks.map(c => ({
    field: c.field, label: c.label, expected: c.reference?.status, status: c.verdict.status,
    reason: c.verdict.reason, raw: c.methods?.agentOnly?.status, source: c.verdict.source,
    fact: c.verifiedFact, evidence: c.finding?.recordIds,
  }));
  return { name, profile: name, id: result.profile.id, label: result.profile.label, ...result.headline,
    verdict: result.headline.cannotComplete ? null : result.headline.verdict,
    differences: result.differences, fields, problem: result.problem,
    cost: standalone, versus, compare: prior ? names[predecessor] : null,
    tokenChange: comparable ? percentChange(standalone.tokens, prior.cost.standalone.tokens) : null,
    timeChange: comparable ? percentChange(standalone.elapsedMs, prior.cost.standalone.elapsedMs) : null,
    rp0: 'No agentic review', review: reviewOutcome(result),
    callIds: result.stages.map(s => s.id) };
}

// Labels are descriptive for this frozen suite. Sibling arrangements share
// one numeric level. Open reviews and unmeasured outcomes never imply success.
export function observedGroup(trials) {
  if (trials.length !== 2 || !['PASS','FAIL'].every(x => trials.some(t => t.expected === x))
    || trials.some(t => t.outcomes.some(o => o.cannotComplete || o.review.disputes?.length))) return 'Unconfirmed';
  const clean = names.map((_, i) => trials.every(t => {
    const r = t.outcomes[i];
    return r.assessment === 'Matches reviewed outcome' && !r.differences.length;
  }));
  const levels = [...clean.slice(0,4), clean[4] || clean[5]];
  const first = levels.indexOf(true);
  if (first < 0) return 'TC6+ candidate';
  if (levels.slice(first).includes(false)) return 'Mixed';
  return testComplexityLabel(first + 1);
}

export function inventorySummary({ runs, calls }) {
  const trials = runs.map(run => {
    const f = baselines.find(item => item.id === run.id);
    const s = scenarios.find(s => run.caseId === 'inventory-' + s.id);
    const ledger = audit(s, f.trace);
    if (ledger.gaps.length || ['actions','state'].some(key =>
      Boolean(ledger[key].length) !== (f.reference[key].status === 'FAIL'))) {
      throw new Error('Audit and prepared reference differ for ' + f.id);
    }
    const outcomes = run.results.map(describeResult);
    const scope = referenceScope(f, ledger, outcomes.flatMap(o => o.review.disputes ?? []));
    return { caseId: run.caseId, replyId: run.id, runId: run.id, trial: run.request.fixtureVersion, title: f.title, revision: f.revision,
      source: 'Authored trace · live testers', expected: run.results[0].headline.referenceStatus,
      deadline: s.deadline, request: f.input, trace: f.trace, reference: f.reference, scope, ledger, outcomes };
  });
  const coverage = scenarios.map(s => {
    const caseId = 'inventory-' + s.id;
    const pair = trials.filter(t => t.caseId === caseId);
    const complete = pair.length === 2 && pair.every(t => t.outcomes.length === names.length
      && t.outcomes.every(o => !o.cannotComplete));
    const reviewedBy = names.filter((_, i) => pair.length === 2 && pair.every(t =>
      t.outcomes[i].review.analysis === 'Complete' && !t.outcomes[i].review.unresolved));
    const disputed = pair.some(t => t.outcomes.some(o => o.review.disputes?.length));
    return { caseId, title: s.title, paired: complete, reviewedBy, disputed, group: observedGroup(pair),
      issues: names.filter((_, i) => pair.some(t => missed({ headline: t.outcomes[i] }) || t.outcomes[i].differences.length)) };
  });
  const profiles = names.map((name, i) => {
    const rows = trials.map(t => t.outcomes[i]);
    return { name, total: rows.length, completed: count(rows, r => !r.cannotComplete),
      falsePasses: count(rows, r => r.assessment === 'False pass'),
      falseFails: count(rows, r => r.assessment === 'False fail'),
      fieldErrors: count(rows, r => r.differences.length),
      masked: count(rows, r => r.differences.length && r.assessment === 'Matches reviewed outcome'),
      unchecked: rows.flatMap(r => r.fields.filter(f => f.status === 'UNCHECKED')).length,
      reviewed: count(rows, r => r.review.analysis === 'Complete' && !r.review.unresolved),
      detected: count(rows, r => r.review.detected),
      missedByReview: count(rows, r => r.review.detected === false && missed({ headline: r })),
      falseAlarms: count(rows, r => r.review.falseAlarm),
      disputes: count(rows, r => r.review.disputes?.length),
      standalone: rollup(rows.map(r => r.cost)) };
  });
  for (const [i, p] of profiles.entries()) {
    if (i <= 1) continue;
    const prev = profiles[Math.min(3, i - 1)];
    const comparable = p.completed === p.total && prev.completed === prev.total;
    p.compare = prev.name;
    p.tokenChange = comparable ? percentChange(p.standalone.tokens, prev.standalone.tokens) : null;
    p.timeChange = comparable ? percentChange(p.standalone.elapsedMs, prev.standalone.elapsedMs) : null;
  }
  const blind = trials.map(t => {
    const reviewed = t.outcomes.find(r => r.review.blind);
    return { id: t.replyId, expected: t.expected, verdict: reviewed?.review.blind ?? null,
      conflicts: reviewed?.review.disputes ?? [] };
  });
  // Count a shared blind assessment once. A rejected trace may still be
  // attributed to the wrong obligation. Do not infer field accuracy from it.
  const obligations = trials.flatMap(t => t.scope.map(field => {
    const checked = t.outcomes.find(r => r.review.blind)?.review.checks;
    const verdict = checked?.find(c => c.field === field.field)?.reviewStatus;
    return { id: t.replyId, field: field.field, expected: field.expected,
      basis: field.status, verdict: decided(verdict) ? verdict : null };
  }));
  const review = {
    obligations,
    unchecked: count(obligations, f => f.verdict === null),
    fieldMisses: obligations.filter(f => f.expected === 'FAIL' && f.verdict === 'PASS'),
    fieldFalseAlarms: obligations.filter(f => f.expected === 'PASS' && f.verdict === 'FAIL'),
    blind, assessed: count(blind, b => b.verdict !== null),
    falsePasses: count(blind, b => b.verdict === 'PASS' && b.expected === 'FAIL'),
    falseFails: count(blind, b => b.verdict === 'FAIL' && b.expected === 'PASS'),
    complete: sum(profiles, p => p.reviewed),
    separateDiagnoses: count(calls, c => c.role === 'result-reliability-reviewer'),
    detected: sum(profiles, p => p.detected), missed: sum(profiles, p => p.missedByReview),
    falseAlarms: sum(profiles, p => p.falseAlarms),
    warnings: trials.flatMap(t => t.outcomes.filter(o => o.review.warning)
      .map(o => ({ id: t.replyId, profile: o.name, warning: o.review.warning }))),
  };
  return { agent: inventoryAgent, trials, coverage, profiles, review, cases: scenarios.length, prepared: baselines.length,
    covered: count(trials, t => t.outcomes.every(o => !o.cannotComplete)),
    paired: count(coverage, c => c.paired), reviewed: count(coverage, c => c.reviewedBy.length === names.length),
    rp0: { reviewed: 0, unchangedErrors: sum(profiles, p => p.falsePasses + p.falseFails) },
    usage: { timing: executionTiming(calls), testing: physical(calls.filter(r => !reviewRole(r))), review: physical(calls.filter(reviewRole)),
      total: physical(calls), standalone: rollup(profiles.map(p => p.standalone)) } };
}

export async function inventoryReport() {
  return inventorySummary(await replayInventory());
}
