import { isDeepStrictEqual } from 'node:util';
import round from './workshop-round.json' with { type: 'json' };
import archive from './workshop-limits.json' with { type: 'json' };
import earlier from './workshop-followup.json' with { type: 'json' };
import { replayControlReviews } from './baseline-review.mjs';
import { workshopAssessment } from './workshop-scheduling.mjs';
import { fingerprint } from './review-evidence.mjs';
import { workshopCases, makeWorkshopCase, workshopFixture } from './workshop-cases.mjs';
import { probes } from './workshop-probes.mjs';
import { fixtureVersion, recordedStage, replayWorkshops, workshopComplexity } from './workshop-run.mjs';
import { matchesAssessment, formatRevision } from './profile-policy.mjs';
import { makeTestingRequest, evaluateSavedReply } from './testing-profile.mjs';
import { runClaimCheck, runWithEvidence, runMatchedChange, challengeSetup, evidenceSetup, matchedSetup } from './pf3-claim-check.mjs';
import { workshopPlanTable } from './workshop-scheduling.mjs';
import { assessPF3, pf3Cost } from './pf3.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';
import { percentChange } from './profile-timing.mjs';
import { compareProfiles } from './paired-profiles.mjs';
import { classifyCaseComplexity, testComplexityLabel } from './case-complexity.mjs';

function subject(row) {
  const item = workshopCases.find(c => c.caseId === row.caseId) ?? makeWorkshopCase(probes.find(p => p.caseId === row.caseId));
  const reply = item.replies.find(r => r.id === row.replyId);
  if (!reply || row.fixtureVersion !== fixtureVersion || row.referenceKey !== fingerprint(reply.reference)) {
    throw new Error('Changed workshop research reference.');
  }
  return workshopFixture(item, reply);
}

function restore(stored, id, role, input) {
  if (!stored?.stop) return recordedStage(stored, id, role, input);
  if (stored.inputKey !== fingerprint(input) || stored.role !== role || stored.dispatched !== 1
    || stored.answer || !['timeout', 'length', 'invalid-json', 'provider-error'].includes(stored.stop)) {
    throw new Error('Invalid stopped trial.');
  }
  return { ...stored, input, usable: false, dispatched: 0, reused: true };
}

// This research variant can only attach to its original comparison. Never let
// it replace an active verdict or contribute observations to the active TC level.
export async function replayClaimChecks(runs, records = archive.candidate) {
  return Promise.all(records.map(async row => {
    const fixture = subject(row);
    const baseline = runs.find(r => r.caseId === row.caseId && r.replyId === row.replyId);
    const first = baseline?.results[1].stages[0];
    const table = row.setup === evidenceSetup && row.trial === 'derived-evidence';
    const matched = row.setup === matchedSetup && row.trial === 'matched';
    const validation = row.setup === challengeSetup && row.trial === 'validation';
    if ((!table && !matched && !validation && (row.setup !== challengeSetup || row.trial !== 'claim-check'))
      || ((matched || validation) && row.stages.some(stage => stage.formatRevision !== formatRevision))
      || !first?.usable || row.initialKey !== fingerprint(first.answer)
      || !matchesAssessment(first, makeTestingRequest(fixture))) throw new Error('PF3 comparison is unpaired.');
    let index = 0;
    const invoke = (role, input) => restore(row.stages[index++], row.replyId + '-' + row.trial, role, input);
    const stages = table ? await runWithEvidence(fixture, first, invoke, workshopPlanTable)
      : matched ? await runMatchedChange(fixture, first, invoke) : await runClaimCheck(fixture, first, invoke);
    if (index !== row.stages.length) throw new Error('Unexpected PF3 revision stages.');
    const original = baseline.results[3];
    const { checks } = assessPF3(fixture, stages, fixture.assessment.evaluator);
    const headline = assessTestVerdict(original.baseline, checks, fixture.reference.decision, false, true);
    const differences = checks.filter(c => ['PASS', 'FAIL'].includes(c.verdict.status)
      && c.verdict.status !== c.reference.status).map(c => c.field);
    const before = original.cost.standalone;
    const after = pf3Cost(stages).standalone;
    return { caseId: row.caseId, replyId: row.replyId, setup: row.setup, trial: row.trial,
      original: { headline: original.headline, differences: original.differences, cost: before },
      headline, differences, checks, stages, cost: after,
      tokenChange: headline.cannotComplete ? null : percentChange(after.tokens, before.tokens),
      timeChange: headline.cannotComplete ? null : percentChange(after.elapsedMs, before.elapsedMs) };
  }));
}

async function incompleteComparison(row) {
  let index = 0;
  const results = await compareProfiles(subject(row),
    (role, input) => restore(row.stages[index++], row.replyId, role, input));
  if (index !== row.stages.length || !results.some(r => r.headline.cannotComplete)) {
    throw new Error('Expected an incomplete comparison.');
  }
  return { replyId: row.replyId, stops: row.stages.filter(s => s.stop).map(s => [s.role, s.stop]),
    profiles: results.map(r => r.headline.cannotComplete ? 'Unresolved' : r.headline.verdict) };
}

function screen(row) {
  const fixture = subject(row);
  if (row.stages.length !== 1) throw new Error('Unexpected screen length.');
  const stage = restore(row.stages[0], row.replyId, 'tester', makeTestingRequest(fixture));
  const { checks } = evaluateSavedReply(fixture, stage.usable ? stage.answer : null);
  const explanation = checks.find(c => c.field === 'explanation');
  return { reply: row.replyId, expected: explanation.reference.status,
    actual: explanation.methods.withChecks.status, stop: stage.stop };
}

const groupLabel = result => result.state === 'Observed' ? testComplexityLabel(result.level)
  : result.state === 'Lower bound' ? testComplexityLabel(result.level) + '+' : result.state;

// Counterfactual only. Both controls must have a conclusive assessment from
// the same revision. Do not add the variant to the profile ladder.
export function projectedGroup(item, observed, revisions, setup = challengeSetup) {
  const pair = revisions.filter(r => r.caseId === item.caseId && r.setup === setup);
  if (!pair.length) return null;
  if (pair.length !== item.replies.length || !item.replies.every(reply =>
    pair.some(r => r.replyId === reply.id && !r.headline.cannotComplete))) return 'Unconfirmed';
  const issues = pair.filter(r => r.differences.length || r.headline.assessment !== 'Matches reviewed outcome')
    .map(r => ({ replyId: r.replyId }));
  const profiles = [...observed.profiles.slice(0, -1), { id: setup, issues }];
  return groupLabel(classifyCaseComplexity({ scope: observed.scope, profiles }));
}

// RP1 must see the experimental checks, never the active verdict by proxy.
// Preserve the original TP1 settings and give each revision its own identity.
export function reviewableRevisions(runs, experiments) {
  return experiments.filter(row => !row.headline.cannotComplete).map(row => {
    const base = runs.find(run => run.replyId === row.replyId && run.results[1].stages[0] === row.stages[0]);
    if (!base) throw new Error('Missing original first assessment.');
    const { baseline, referenceDecision, profile } = base.results[3];
    const stages = row.stages.map((stage, i) => ({ ...stage, settings: {
      model: 'workshop-pilot', temperature: 0, retries: 0,
      ...(i === 0 ? { outputLimit: 1024, perCallLimit: 10000 }
        : { outputLimit: 2048, perCallLimit: 32768, formatRevision: stage.formatRevision }),
    } }));
    const result = { baseline, referenceDecision, profile: { ...profile, setup: row.setup },
      stages, headline: row.headline, differences: row.differences, checks: row.checks };
    return { id: base.id + '-' + row.trial, replyId: base.replyId, caseId: base.caseId, trial: row.trial,
      mode: 'captured', status: 'complete', request: base.request, answer: base.answer, reference: base.reference,
      results: [result] };
  });
}

export async function recordedExperiments(runs) {
  const revisions = await replayClaimChecks(runs);
  const table = await replayClaimChecks(runs, archive.table);
  const repeat = await replayClaimChecks(runs, round.validation);
  const matched = await replayClaimChecks(runs, round.matched);
  const trials = reviewableRevisions(runs, [...repeat, ...matched]);
  await replayControlReviews(trials, round.experimentReviews, workshopAssessment);
  const groups = new Map();
  const series = { 'claim-check': revisions, 'derived-evidence': table, validation: repeat, matched };
  return Object.values(series).flat().map(row => {
    const item = workshopCases.find(c => c.caseId === row.caseId);
    if (!groups.has(item.caseId)) groups.set(item.caseId, workshopComplexity(item, runs));
    const withTable = row.setup === evidenceSetup;
    const review = trials.find(t => t.replyId === row.replyId && t.trial === row.trial)?.results[0].baselineReview;
    return { ...row, withTable, review,
      projection: projectedGroup(item, groups.get(item.caseId), series[row.trial], row.setup) };
  });
}

function comparisonSummary(rows) {
  const complete = rows.filter(r => !r.headline.cannotComplete);
  const correct = complete.filter(r => r.headline.assessment === 'Matches reviewed outcome').length;
  const sum = (list, get) => list.reduce((n, row) => n + get(row), 0);
  const change = key => percentChange(sum(complete, r => r.cost[key]), sum(complete, r => r.original.cost[key]));
  return { replies: rows.length, correct, wrong: complete.length - correct, unresolved: rows.length - complete.length,
    standaloneCalls: sum(rows, r => r.cost.calls), matchedReplies: complete.length,
    matchedTokenChangePct: change('tokens'), matchedTimeChangePct: change('elapsedMs') };
}

export async function limitsStudy() {
  const runs = await replayWorkshops();
  const revisions = await replayClaimChecks(runs);
  const table = await replayClaimChecks(runs, archive.table);
  const outside = archive.paired.filter(row => !workshopCases.some(item => item.caseId === row.caseId));
  const excluded = await replayWorkshops(outside, (caseId, replyId) => {
    const design = probes.find(p => p.caseId === caseId);
    if (!design.exclude) throw new Error('A paired experiment must have a catalogue entry or an exclusion reason.');
    const item = makeWorkshopCase(design);
    return { item, saved: item.replies.find(r => r.id === replyId) };
  });
  const disputed = excluded.map(r => ({ reply: r.replyId, reason: probes.find(p => p.caseId === r.caseId).exclude,
    results: r.results.map(p => p.headline.verdict) }));
  const subjects = new Set([...archive.paired, ...archive.candidate].map(row => row.caseId));
  const groups = workshopCases.filter(c => subjects.has(c.caseId)).map(item => {
    const observed = workshopComplexity(item, runs);
    return { caseId: item.caseId, group: groupLabel(observed), covered: observed.covered, trials: observed.trials,
      ifRevised: projectedGroup(item, observed, revisions), withTable: projectedGroup(item, observed, table, evidenceSetup) };
  });
  const comparisons = runs.filter(r => subjects.has(r.caseId)).map(r => ({
    reply: r.replyId, expected: r.results[0].headline.referenceStatus,
    ...Object.fromEntries(r.results.map((result, i) => ['PF' + i, result.headline.verdict + (result.differences.length
      ? ' · ' + result.differences.join(', ') : '')])),
  }));
  const stages = [...archive.paired, ...archive.candidate, ...archive.table, ...archive.screen, ...archive.incomplete].flatMap(row => {
    if (!row.initialFrom) return row.stages;
    const original = earlier.screen.find(s => s.replyId === row.replyId);
    if (!original || !isDeepStrictEqual(original.stages[0], row.stages[0])) throw new Error('Changed initial screen.');
    return row.stages.slice(1);
  });
  const totals = { attempted: stages.length + archive.busy, busy: archive.busy, reported: stages.filter(s => s.usage).length,
    tokens: stages.reduce((sum, s) => sum + (s.usage?.total ?? 0), 0),
    peak: Math.max(...stages.map(s => s.usage?.total ?? 0)), replayCalls: 0 };
  const summary = { instructions: comparisonSummary(revisions), plans: comparisonSummary(table) };
  const incomplete = await Promise.all(archive.incomplete.map(incompleteComparison));
  return { groups, comparisons, revisions, table, summary, disputed, screens: archive.screen.map(screen), incomplete, totals };
}

if (import.meta.main) {
  const report = await limitsStudy();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Observed levels · ifRevised and withTable are separate projections');
    console.table(report.groups);
    console.table(report.comparisons);
    console.log('Separate PF3 revision · identical first assessment and call ceiling');
    console.table([...report.revisions, ...report.table].map(r => ({ reply: r.replyId,
      experiment: r.setup === challengeSetup ? 'instructions' : 'plan table', original: r.original.headline.assessment,
      candidate: r.headline.cannotComplete ? 'Unresolved' : r.headline.assessment, fields: r.differences.join(', '),
      tokenChangePct: r.tokenChange, timeChangePct: r.timeChange })));
    console.log('Standalone PF3 · cost changes on matched completions only');
    console.table(report.summary);
    console.log('PF1-only screens · excluded from levels');
    console.table(report.screens);
    if (report.disputed.length) {
      console.log('Disputed reference scope · excluded from levels');
      console.table(report.disputed);
    }
    console.log('Incomplete comparisons', report.incomplete.map(r => r.replyId));
    console.log('New work excluding reused assessments', report.totals);
  }
}
