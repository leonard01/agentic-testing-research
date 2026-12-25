import { randomUUID } from 'node:crypto';
import captures from './workshop-pilot.json' with { type: 'json' };
import followup from './workshop-followup.json' with { type: 'json' };
import limits from './workshop-limits.json' with { type: 'json' };
import { fingerprint } from './review-evidence.mjs';
import { isDeepStrictEqual } from 'node:util';
import { completion } from './blind-spot-workflow.mjs';
import { perCallLimit, stopForUsage } from './ui-runner.mjs';
import { fieldText } from './testing-profile.mjs';
import { compatiblePF3 } from './pf3.mjs';
import { makeReviewerRequest } from './tester-reviewer.mjs';
import { compareProfiles, pairedProfiles } from './paired-profiles.mjs';
import { classifyCaseComplexity } from './case-complexity.mjs';
import { reviewResult, resultReviewTarget } from './result-verification.mjs';
import { workshopAgent, workshopAssessment, workshopRequest } from './workshop-scheduling.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';

export const workshopSchema = 'workshop-comparison@1';
export const fixtureVersion = 'workshop-cases-v2';

// Deliberately weak control. Never use the answer key to script a tester.
function scripted(role, input) {
  const { caseId, replyId, requirements, reply } = input;
  const findings = requirements.map(({ field }) => ({ field, quote: fieldText(reply[field]), recordIds: [],
    verdict: 'PASS', rationale: 'Scripted acceptance to isolate deterministic coverage.', claim: 'none' }));
  return { role, input, id: replyId + '-' + role, usable: true, dispatched: 0,
    stop: 'scripted', answer: { caseId, replyId, findings } };
}

export function workshopOptions({ caseId, replyId, mode, reviewProfile }) {
  const item = workshopCases.find(row => row.caseId === caseId);
  const fresh = replyId === 'fresh';
  const saved = item?.replies.find(row => row.id === replyId);
  if (!item || (!saved && !fresh) || !['offline', 'live'].includes(mode)
      || (mode !== 'live' && (fresh || reviewProfile !== undefined))
      || (reviewProfile !== undefined && !pairedProfiles.slice(1).some(p => p.id === reviewProfile))) {
    throw new Error('Choose a workshop case, a matching reply and a supported mode.');
  }
  return { item, saved };
}

export async function runWorkshop(id, options, adapter, { timeoutMs = 50_000 } = {}) {
  const { item, saved } = workshopOptions(options);
  const startedUtc = new Date().toISOString();
  const { mode } = options;
  const invoke = mode === 'offline' ? scripted : (role, input) =>
    completion(adapter, { id: randomUUID(), role, input, outputLimit: 1024, timeoutMs });
  const subject = saved ? null : await invoke('subject', workshopRequest(item.input));
  const reply = saved ?? { id: subject.id, answer: subject.answer };
  const run = await compareWorkshop(id, item, reply, mode, subject, invoke);
  if (mode === 'live') Object.assign(run, { startedUtc, timeoutMs });
  return run;
}

export async function compareWorkshop(id, item, reply, mode, subject, invoke) {
  const fixture = workshopFixture(item, reply);
  const run = { schema: workshopSchema, id, mode, perCallLimit, retries: 0, caseId: item.caseId, replyId: reply.id, subject, answer: reply.answer,
    request: { agent: workshopAgent, fixtureVersion, title: item.title, input: item.input,
      requirements: item.requirements, expectedDecision: item.expectedDecision },
    reference: reply.reference ?? null, results: [] };
  if (!subject || subject.usable) run.results = await compareProfiles(fixture, invoke);
  run.status = !run.results.length || run.results.some(r => r.headline.cannotComplete) ? 'incomplete' : 'complete';
  return run;
}

export function recordedStage(stage, id, role, input) {
  if (stage?.role !== role || stage.inputKey !== fingerprint(input)) throw new Error('Workshop assessment input changed.');
  if (!stage.usage || stopForUsage(stage.usage) || !(stage.elapsedMs > 0)) throw new Error('Invalid captured usage.');
  return { id: id + '-' + role, role, input, answer: stage.answer, usage: stage.usage, elapsedMs: stage.elapsedMs,
    stop: 'final-response', usable: true, dispatched: 0, reused: true };
}

const catalogue = [...captures, ...followup.comparisons,
  ...followup.discovery.filter(d => workshopCases.some(item => item.caseId === d.caseId)),
  ...limits.paired.filter(d => workshopCases.some(item => item.caseId === d.caseId))];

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
    run.trial = trial ?? 'pilot';
    return run;
  }));
}

// Group only current, paired, labelled comparisons. Missing control coverage stays visible.
// A correct overall rejection can still hide a wrong individual judgment.
export function workshopComplexity(item, history) {
  const scope = { caseId: item.caseId, fixtureVersion, evaluator: workshopAssessment.evaluator };
  const profiles = pairedProfiles.map(({ id }) => ({ id, issues: [] }));
  const covered = new Set();
  const trials = new Set();
  // A contributor's original call and its public recording represent a single observation.
  const captured = new Set(history.filter(r => r.mode === 'captured').map(r => r.results[1].stages[0])
    .map(s => fingerprint([s.input, s.answer, s.usage, s.elapsedMs])));
  for (const run of history) {
    const reply = item.replies.find(r => r.id === run.replyId);
    if (!reply || run.caseId !== item.caseId || !['live', 'captured'].includes(run.mode) || run.status !== 'complete'
      || run.request.fixtureVersion !== fixtureVersion || !isDeepStrictEqual(run.request.input, item.input)
      || !isDeepStrictEqual(run.request.requirements, item.requirements) || !isDeepStrictEqual(run.answer, reply.answer)
      || !isDeepStrictEqual(run.reference, reply.reference) || run.results.length !== profiles.length
      || run.results.some(({ profile, headline, verification }, i) => headline.cannotComplete || profile.id !== profiles[i].id
        || (i && profile.evaluator !== scope.evaluator) || verification?.checks.some(row => row.referenceConflict))) continue;
    const [, one, two, three] = run.results;
    const fixture = workshopFixture(item, reply);
    const first = one.stages[0];
    if (!first?.usable || !first.id || (run.mode === 'live' ? first.dispatched !== 1 : !first.reused) || run.subject
      || ![two, three].every(result => result.stages[0]?.id === first.id
        && isDeepStrictEqual(result.stages[0]?.answer, first.answer))
      || !isDeepStrictEqual(two.stages[1]?.input, makeReviewerRequest(fixture, first.answer))
      || !compatiblePF3(fixture, three.stages) || three.profile.setup !== pairedProfiles[3].setup) continue;
    if (run.mode === 'live' && captured.has(fingerprint([first.input, first.answer, first.usage, first.elapsedMs]))) continue;
    if (trials.has(first.id)) continue;
    trials.add(first.id);
    covered.add(reply.id);
    run.results.forEach((result, index) => {
      const issue = field => profiles[index].issues.push({ id: run.id, replyId: run.replyId, field });
      if (['False pass', 'False fail'].includes(result.headline.assessment)) issue('result');
      if (index) for (const { field, verdict } of result.checks) {
        if (verdict.status !== reply.reference[field].status) issue(field);
      }
    });
  }
  const decision = classifyCaseComplexity({ scope, profiles, hasEvidence: covered.size > 0 });
  return { ...decision, covered: covered.size, required: item.replies.length, trials: trials.size };
}

function reviewTarget(run, profileId) {
  const report = run.results.find(r => r.profile.id === profileId);
  return report ? resultReviewTarget({ ...report, id: run.id, caseId: run.caseId, replyId: run.replyId,
    answer: run.answer, request: run.request, source: 'Fresh live' }, run.id, workshopAssessment) : null;
}

// Result review stays separate from PF2 and PF3, and from their costs.
export async function reviewWorkshop(run, profileId, adapter, history, checkpoint, { timeoutMs = 50_000 } = {}) {
  const target = reviewTarget(run, profileId);
  if (!target || run.mode !== 'live') return;
  const item = workshopCases.find(row => row.caseId === run.caseId);
  const previous = history.filter(r => r.caseId === run.caseId && r.id !== run.id);
  const result = run.results.find(r => r.profile.id === profileId);
  return reviewResult(target, stage => completion(adapter, { ...stage, timeoutMs }), {
    history: previous.filter(r => r.mode === 'live').map(r => reviewTarget(r, profileId)).filter(Boolean),
    complexity: workshopComplexity(item, [run, ...previous]),
    checkpoint(review) {
      result.verification = review;
      checkpoint(run);
    },
  });
}

export async function workshopControls() {
  return Promise.all(workshopCases.flatMap(c => c.replies.map(r =>
    runWorkshop(r.id, { caseId: c.caseId, replyId: r.id, mode: 'offline' }))));
}

if (import.meta.main) {
  const controls = process.argv.includes('--captured') ? await replayWorkshops() : await workshopControls();
  if (process.argv.includes('--json')) console.log(JSON.stringify(controls, null, 2));
  else {
    console.log(process.argv.includes('--captured') ? 'Captured live judgments · no new model calls' : 'Scripted acceptance control · no model calls · no C levels inferred');
    console.table(controls.map(({ replyId, results, trial }) => ({ replyId, trial: trial ?? 'script', reference: results[0].headline.referenceStatus,
      ...Object.fromEntries(results.map((r, i) => ['PF' + i, r.headline.verdict])),
      requirementDifferences: results.flatMap((r, i) => r.differences.map(f => 'PF' + i + ' ' + f)).join(', ') })));
  }
}
