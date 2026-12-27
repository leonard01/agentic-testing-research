import { profileId, makeTestingRequest, evaluateSavedReply, evaluatorV3, evaluatorV4 } from './testing-profile.mjs';
import { testerReviewerId, makeReviewerRequest, assessTesterReview } from './tester-reviewer.mjs';
import { pf3Profile, runPF3, assessPF3, pf3Cost } from './pf3.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';
import { percentChange, profileTiming } from './profile-timing.mjs';

export const pairedProfiles = [
  { id: 'decision-only', label: 'TP0 · Decision only', calls: 0 },
  { id: profileId, label: 'TP1 · One tester', calls: 1 },
  { id: testerReviewerId, label: 'TP2 · Tester and reviewer', calls: 2 },
  pf3Profile,
];

// Cn candidates need a miss from TP(n-2). An unknown target must never
// silently select the full baseline, which is a separate experiment.
export function candidateProfileIds(targetLevel) {
  const profile = Number.isInteger(targetLevel) && pairedProfiles[targetLevel - 2];
  if (!profile) throw new Error('Choose a candidate level with an available preceding testing profile.');
  return [profile.id];
}

export function selectedProfiles(ids = pairedProfiles.map(p => p.id), reviewProfile) {
  const profiles = pairedProfiles.filter(p => Array.isArray(ids) && ids.includes(p.id));
  if (!profiles.length || profiles.length !== ids.length
      || (reviewProfile !== undefined && !profiles.some(p => p.id === reviewProfile && p.calls > 0))) {
    throw new Error('Choose distinct testing profiles and review only a selected testing agent.');
  }
  return profiles;
}

// One reply and one initial assessment. Neither downstream path receives the other's work.
export async function compareProfiles(fixture, invoke, profileIds) {
  const profiles = selectedProfiles(profileIds);
  const includes = i => profiles.includes(pairedProfiles[i]);
  const evaluator = fixture.assessment?.evaluator ?? evaluatorV3;
  const blindEvaluator = fixture.assessment?.evaluator ?? evaluatorV4;
  const first = profiles.some(p => p.calls) ? await invoke('tester', makeTestingRequest(fixture)) : null;
  const initial = evaluateSavedReply(fixture, first?.usable ? first.answer : null, {}, evaluator);
  // The first selected AI profile owns the actual dispatch even when PF1 isn't displayed.
  let used = false;
  function parent() {
    if (used && first.dispatched === 1) return { ...first, reused: true, dispatched: 0 };
    used = true;
    return first;
  }
  const { baseline } = initial;
  const referenceDecision = fixture.reference?.decision ?? null;
  const results = [];
  function add(index, stages, rows) {
    const profile = { ...pairedProfiles[index], evaluator: index === 0 ? 'fixed-label-v1' : index === 3 ? blindEvaluator : evaluator };
    const checks = rows.map(row => ({ ...row, verdict: index === 0 ? row.check : row.methods.withChecks }));
    const headline = assessTestVerdict(baseline, checks, referenceDecision, index === 0, true);
    const differences = checks.filter(({ verdict, reference }) => reference
      && ['PASS', 'FAIL'].includes(verdict.status) && verdict.status !== reference.status).map(c => c.field);
    const result = { profile, stages, headline, checks, baseline, referenceDecision, differences };
    result.cost = pf3Cost(stages);
    const prior = results.find(r => r.profile.id === pairedProfiles[index - 1]?.id);
    result.cost.changePercent = index > 1 && prior && !headline.cannotComplete && !prior.headline.cannotComplete
      ? percentChange(result.cost.standalone.tokens, prior.cost.standalone.tokens) : null;
    result.timing = profileTiming(result, prior);
    if (!prior && result.timing) result.timing.changePercent = null;
    results.push(result);
  }
  if (includes(0)) add(0, [], baseline.requirements.map(row => ({ ...row, reference: fixture.reference?.[row.field] ?? null })));
  if (includes(1)) add(1, [parent()], initial.checks);
  // Only the TP2 reviewer and the TP3 branch are independent after the shared tester.
  // Claim the parent once, then retain canonical profile order even if TP3 finishes first.
  const reviewStages = includes(2) ? [parent()] : null;
  const parallel = invoke.concurrent && includes(2) && includes(3);
  async function review() {
    if (first.usable && initial.checks.every(c => c.methods.agentOnly.status !== 'UNASSESSABLE')) {
      reviewStages.push(await invoke('reviewer', makeReviewerRequest(fixture, first.answer)));
    }
  }
  let parallelBlind;
  if (includes(2)) {
    if (parallel) [, parallelBlind] = await Promise.all([review(), runPF3(fixture, parent(), invoke)]);
    else await review();
    add(2, reviewStages, assessTesterReview(fixture, first, reviewStages[1], evaluator).checks);
  }
  if (includes(3)) {
    const blind = parallelBlind ?? await runPF3(fixture, parent(), invoke);
    add(3, blind, assessPF3(fixture, blind, blindEvaluator).checks);
  }
  return results;
}
