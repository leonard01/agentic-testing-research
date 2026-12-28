import { randomUUID } from 'node:crypto';
import contingencies from './workshop-contingencies.json' with { type: 'json' };
import transfers from './workshop-transfers.json' with { type: 'json' };
import round from './workshop-round.json' with { type: 'json' };
import reviews from './baseline-reviews.json' with { type: 'json' };
import { replayControlReviews } from './baseline-review.mjs';
import captures from './workshop-pilot.json' with { type: 'json' };
import followup from './workshop-followup.json' with { type: 'json' };
import limits from './workshop-limits.json' with { type: 'json' };
import { fingerprint } from './review-evidence.mjs';
import { isDeepStrictEqual } from 'node:util';
import { completion } from './blind-spot-workflow.mjs';
import { perCallLimit, pilotPerCallLimit, profileTimeoutMs, formatAssessment, formatRevision, matchesAssessment } from './profile-policy.mjs';
import { stopForUsage } from './ui-runner.mjs';
import { fieldText, makeTestingRequest } from './testing-profile.mjs';
import { compatiblePF3 } from './pf3.mjs';
import { makeReviewerRequest } from './tester-reviewer.mjs';
import { executionCosts } from './profile-usage.mjs';
import { candidateProfileIds, compareProfiles, pairedProfiles, selectedProfiles } from './paired-profiles.mjs';
import { classifyCaseComplexity } from './case-complexity.mjs';
import { reviewProfileRun } from './profile-run.mjs';
import { workshopAgent, workshopAssessment, workshopRequest } from './workshop-scheduling.mjs';
import { workshopCases, workshopMenuCases, workshopPilotCases, workshopFixture, clarifiedCrewPair } from './workshop-cases.mjs';

export const workshopSchema = 'workshop-comparison@1';
export const fixtureVersion = 'workshop-cases-v2';

// Deliberately weak control. Never use the answer key to script a tester.
function scripted(role, input, arm) {
  const { caseId, replyId, requirements, reply } = input;
  if (['solver','witness','support','opposition'].includes(role)) return { role, input,
    id: [replyId ?? caseId,role].join('-'), usable: true, dispatched: 0, stop: 'scripted',
    answer: { caseId, ...(replyId && {replyId}), evidence: requirements.map(({ field }) => ({ field, status: 'UNRESOLVED',
      recordIds: [], reason: 'Scripted control without independent evidence.' })) } };
  const findings = requirements.map(({ field }) => ({ field, quote: fieldText(reply[field]), recordIds: [],
    verdict: 'PASS', rationale: 'Scripted acceptance to isolate deterministic coverage.', claim: 'none' }));
  return { role, input, id: [replyId, arm, role].filter(Boolean).join('-'), usable: true, dispatched: 0,
    stop: 'scripted', answer: { caseId, replyId, findings } };
}

export function workshopOptions({ caseId, replyId, mode, reviewProfile, profileIds }) {
  selectedProfiles(profileIds, reviewProfile);
  const item = workshopMenuCases.find(row => row.caseId === caseId);
  const fresh = replyId === 'fresh';
  const saved = item?.replies.find(row => row.id === replyId);
  if (!item || (!saved && !fresh) || !['offline', 'live'].includes(mode)
      || (mode !== 'live' && (fresh || reviewProfile !== undefined))) {
    throw new Error('Choose a workshop case, a matching reply and a supported mode.');
  }
  return { item, saved };
}

export async function runWorkshop(id, options, adapter, { timeoutMs = profileTimeoutMs } = {}) {
  const { item, saved } = workshopOptions(options);
  const startedUtc = new Date().toISOString();
  const { mode } = options;
  const invoke = mode === 'offline' ? scripted : (role, input) =>
    completion(adapter, { id: randomUUID(), role, input, timeoutMs });
  if (mode === 'live') invoke.concurrent = adapter?.managedPendra && adapter.capacity === 2;
  const subject = saved ? null : await invoke('subject', workshopRequest(item.input));
  const reply = saved ?? { id: subject.id, answer: subject.answer };
  const run = await compareWorkshop(id, item, reply, mode, subject, invoke, options.profileIds);
  if (options.reviewProfile) run.reviewProfile = options.reviewProfile;
  if (mode === 'live') Object.assign(run, { startedUtc, timeoutMs });
  return run;
}

// A discovery trial uses a prepared reply, with no scheduler or results review.
export function screenWorkshopCandidate(id, item, reply, targetLevel, mode, invoke) {
  return compareWorkshop(id, item, reply, mode, null, invoke, candidateProfileIds(targetLevel));
}

export async function compareWorkshop(id, item, reply, mode, subject, invoke, profileIds) {
  const fixture = workshopFixture(item, reply);
  const run = { schema: workshopSchema, id, mode, perCallLimit: mode === 'captured' ? pilotPerCallLimit : perCallLimit,
    retries: 0, caseId: item.caseId, replyId: reply.id, subject, answer: reply.answer,
    request: { agent: workshopAgent, fixtureVersion, title: item.title, input: item.input,
      requirements: item.requirements, expectedDecision: item.expectedDecision },
    reference: reply.reference ?? null, results: [] };
  run.profileIds = selectedProfiles(profileIds).map(p => p.id);
  if (!subject || subject.usable) run.results = await compareProfiles(fixture, invoke, run.profileIds,
    {compactFormulas:mode==='live'});
  run.usage = executionCosts(run);
  run.status = !run.results.length || run.results.some(r => r.headline.cannotComplete) ? 'incomplete' : 'complete';
  return run;
}

export function recordedStage(stage, id, role, input) {
  const current = stage?.formatRevision === formatRevision;
  if (stage?.formatRevision !== undefined && !current) throw new Error('Unknown workshop prompt revision.');
  if (current) input = formatAssessment(input);
  if (stage?.role !== role || stage.inputKey !== fingerprint(input)) throw new Error('Workshop assessment input changed.');
  if (!stage.usage || stopForUsage(stage.usage, current ? perCallLimit : pilotPerCallLimit) || !(stage.elapsedMs > 0)) throw new Error('Invalid captured usage.');
  if (current && (!Number.isSafeInteger(stage.usage.reasoning) || stage.usage.reasoning < 0
    || !Number.isSafeInteger(stage.usage.response) || stage.usage.response < 0
    || stage.usage.reasoning + stage.usage.response !== stage.usage.output)) throw new Error('Invalid captured token split.');
  return { id: id + '-' + role, role, input, ...(current ? { formatRevision } : {}), answer: stage.answer, usage: stage.usage, elapsedMs: stage.elapsedMs,
    stop: 'final-response', usable: true, dispatched: 0, reused: true };
}

const catalogue = [...captures, ...followup.comparisons,
  ...followup.discovery.filter(d => workshopCases.some(item => item.caseId === d.caseId)),
  ...limits.paired.filter(d => workshopCases.some(item => item.caseId === d.caseId)), ...round.trials,
  ...contingencies.trials, ...transfers.trials];

// Rebuild every conversation before using the sanitised findings. A replay makes zero new calls.
export async function replayWorkshops(archive = catalogue, resolve) {
  return Promise.all(archive.map(async ({ caseId, replyId, fixtureVersion: version, referenceKey, stages, trial }) => {
    const { item, saved } = resolve ? resolve(caseId, replyId) : workshopOptions({ caseId, replyId, mode: 'offline' });
    if (version !== fixtureVersion || fingerprint(saved.reference) !== referenceKey) throw new Error('Workshop reference changed.');
    const id = 'capture-' + replyId + (trial ? '-' + trial : '');
    let index = 0;
    const run = await compareWorkshop(id, item, saved, 'captured', null,
      (role, input) => recordedStage(stages[index++], id, role, input));
    if (index !== stages.length || run.status !== 'complete') throw new Error('Invalid workshop recording.');
    if (['round', 'contingency', 'transfer', 'identify'].includes(trial)) {
      if (stages.some(s => s.formatRevision !== formatRevision)) throw new Error('Expected the current response format.');
      run.perCallLimit = perCallLimit;
    }
    run.trial = trial ?? 'pilot';
    return run;
  }));
}

export function pilotCaptures() {
  const records = [...transfers.development, ...round.research];
  return replayWorkshops(records.filter(r => workshopPilotCases.some(c => c.caseId === r.caseId)));
}

export async function workshopCapturesWithReviews() {
  const runs = await replayWorkshops();
  await replayControlReviews(runs, reviews, workshopAssessment);
  await replayControlReviews(runs, round.reviews, workshopAssessment, pair =>
    workshopComplexity(workshopCases.find(c => c.caseId === pair[0].caseId), pair));
  // All three RP1 targets were reviewed against the same pre-review comparison.
  // A dispute on one target must not change the saved input to another review.
  const trials = runs.filter(r => r.trial === 'contingency');
  const contexts = new Map(workshopCases.filter(c => trials.some(r => r.caseId === c.caseId))
    .map(item => [item.caseId, workshopComplexity(item, trials)]));
  await replayControlReviews(trials, contingencies.reviews, workshopAssessment, pair => contexts.get(pair[0].caseId));
  return runs;
}

// Reuse the unchanged B trial as context for RP1. Neither the alternative
// wording nor its reviews contribute additional observations to the menu.
export async function replayCrewClarification() {
  const { trials, reviews } = contingencies.clarification;
  if (!trials.length) return null;
  const item = clarifiedCrewPair();
  const [a, b] = item.replies;
  const original = workshopCases.find(c => c.caseId === item.caseId);
  const partner = contingencies.trials.find(t => t.replyId === b.id);
  if (trials.length !== 1 || trials[0].replyId !== a.id || !partner) {
    throw new Error('Missing crew wording controls.');
  }
  const pair = await replayWorkshops([trials[0], partner], (caseId, replyId) => {
    if (item.caseId !== caseId) throw new Error('Unexpected wording trial.');
    return { item, saved: item.replies.find(r => r.id === replyId) };
  });
  if (reviews.some(r => r.contextRunId !== pair[1].id)) throw new Error('Wrong wording context.');
  const complexity = workshopComplexity(item, pair);
  await replayControlReviews(pair, reviews, workshopAssessment, () => complexity);
  return { ...pair[0], originalReplyId: original.replies[0].id, changedField: 'explanation' };
}

// Group only current, paired, labelled comparisons. Missing control coverage stays visible.
// A correct overall rejection can still hide a wrong individual judgment.
export function workshopComplexity(item, history) {
  const scope = { caseId: item.caseId, fixtureVersion, evaluator: workshopAssessment.evaluator };
  const profiles = pairedProfiles.map(({ id }) => ({ id, issues: [] }));
  const covered = new Set();
  const trials = new Set();
  const comparisons = [];
  const historyByProfile = profiles.map(() => []);
  // A contributor's original call and its public recording represent a single observation.
  const captured = new Set(history.filter(r => r.mode === 'captured').map(r => r.results[1].stages[0])
    .map(s => fingerprint([s.input, s.answer, s.usage, s.elapsedMs])));
  for (const saved of history) {
    // Extra configurations have separate history. Keep the original pairing rules for TC1–TC4.
    const run = { ...saved, results: saved.results.filter(r => profiles.some(p => p.id === r.profile.id)) };
    const reply = item.replies.find(r => r.id === run.replyId);
    if (!reply || run.caseId !== item.caseId || !['live', 'captured'].includes(run.mode) || run.status !== 'complete'
      || run.request.fixtureVersion !== fixtureVersion || !isDeepStrictEqual(run.request.input, item.input)
      || !isDeepStrictEqual(run.request.requirements, item.requirements) || !isDeepStrictEqual(run.answer, reply.answer)
      || !isDeepStrictEqual(run.reference, reply.reference) || run.subject
      || run.results.some(({ profile, headline, verification, baselineReview }) => headline.cannotComplete
        || (profile.id !== profiles[0].id && profile.evaluator !== scope.evaluator)
        || verification?.checks?.some(row => row.referenceConflict)
        || baselineReview?.checks?.some(row => row.referenceConflict))) continue;
    const recordIssues = (result, index) => {
      const issue = (field, assessment) => historyByProfile[index].push({ id: run.id, replyId: reply.id, field, assessment });
      if (['False pass', 'False fail'].includes(result.headline.assessment)) issue('result', result.headline.assessment);
      if (index) for (const { field, verdict } of result.checks) {
        if (verdict.status !== reply.reference[field].status) issue(field, verdict.status === 'PASS' ? 'False pass' : 'False fail');
      }
    };
    // A selected subset can show a historical issue, but cannot establish the test complexity level.
    if (run.results.length < profiles.length && run.mode === 'live') {
      const fixture = workshopFixture(item, reply);
      for (const result of run.results) {
        const index = profiles.findIndex(p => p.id === result.profile.id);
        const [first, second] = result.stages;
        if (index < 0 || (index && (!first?.usable || !matchesAssessment(first, makeTestingRequest(fixture))))
            || (index === 2 && !matchesAssessment(second, makeReviewerRequest(fixture, first.answer)))
            || (index === 3 && (result.profile.setup !== pairedProfiles[3].setup || !compatiblePF3(fixture, result.stages)))) continue;
        recordIssues(result, index);
      }
      continue;
    }
    if (run.results.length !== profiles.length || run.results.some(({ profile }, i) => profile.id !== profiles[i].id)) continue;
    const [, one, two, three] = run.results;
    const fixture = workshopFixture(item, reply);
    const first = one.stages[0];
    if (!first?.usable || !first.id || (run.mode === 'live' ? first.dispatched !== 1 : !first.reused) || run.subject
      || ![two, three].every(result => result.stages[0]?.id === first.id
        && isDeepStrictEqual(result.stages[0]?.answer, first.answer))
      || !matchesAssessment(two.stages[1], makeReviewerRequest(fixture, first.answer))
      || !compatiblePF3(fixture, three.stages) || three.profile.setup !== pairedProfiles[3].setup) continue;
    if (run.mode === 'live' && captured.has(fingerprint([first.input, first.answer, first.usage, first.elapsedMs]))) continue;
    if (trials.has(first.id)) continue;
    trials.add(first.id);
    covered.add(reply.id);
    comparisons.push({ id: run.id, replyId: reply.id, trial: run.trial ?? run.startedUtc, mode: run.mode,
      reference: run.results[0].headline.referenceStatus,
      outcomes: run.results.map(({ headline, differences }) => ({
        verdict: headline.verdict, assessment: headline.assessment, differences,
      })) });
    run.results.forEach((result, index) => {
      const start = historyByProfile[index].length;
      recordIssues(result, index);
      profiles[index].issues.push(...historyByProfile[index].slice(start));
    });
  }
  const decision = classifyCaseComplexity({ scope, profiles, hasEvidence: covered.size > 0 });
  return { ...decision, historyByProfile, comparisons, covered: covered.size, required: item.replies.length, trials: trials.size };
}

export async function reviewWorkshop(run, profileId, adapter, history, checkpoint, options) {
  const item = workshopMenuCases.find(row => row.caseId === run.caseId);
  return reviewProfileRun(run, profileId, adapter, history, checkpoint, {
    ...options, assessment: workshopAssessment,
    complexity: workshopComplexity(item, [run, ...history.filter(r => r.id !== run.id)]),
  });
}

export async function workshopControls(cases = workshopCases) {
  return Promise.all(cases.flatMap(c => c.replies.map(r =>
    runWorkshop(r.id, { caseId: c.caseId, replyId: r.id, mode: 'offline' }))));
}

if (import.meta.main) {
  const controls = process.argv.includes('--captured') ? await replayWorkshops() : await workshopControls();
  if (process.argv.includes('--json')) console.log(JSON.stringify(controls, null, 2));
  else {
    console.log(process.argv.includes('--captured') ? 'Captured live judgments · no new model calls' : 'Scripted acceptance control · no model calls · no TC levels inferred');
    console.table(controls.map(({ replyId, results, trial }) => ({ replyId, trial: trial ?? 'script', reference: results[0].headline.referenceStatus,
      ...Object.fromEntries(results.map((r, i) => ['TP' + i, r.headline.verdict])),
      requirementDifferences: results.flatMap((r, i) => r.differences.map(f => 'PF' + i + ' ' + f)).join(', ') })));
  }
}
