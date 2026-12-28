import { together } from './profile-parallel.mjs';
import { profileId, makeTestingRequest, evaluateSavedReply, evaluatorV3, evaluatorV4 } from './testing-profile.mjs';
import { testerReviewerId, makeReviewerRequest, assessTesterReview } from './tester-reviewer.mjs';
import { pf3Profile, calculatorProfile, makeIndependentRequest, runPF3, assessPF3, pf3Cost } from './pf3.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';
import { percentChange, profileTiming, matchedTP4Changes } from './profile-timing.mjs';
import { compactAdjudication, simpleAdjudication, runTP4, runTP4b, tp4Profile, tp4bProfile } from './tp4.mjs';
import { tp5Profiles, simpleTP5Profiles, checkedTP5Profiles, runTP5 } from './tp5.mjs';
import { checkedAdjudication } from './profile-calculation.mjs';
import { matchesAssessment } from './profile-policy.mjs';

// The frozen four-profile comparison remains the default for historical replays.
export const pairedProfiles = [
  { id: 'decision-only', label: 'TP0 · Decision only', calls: 0 },
  { id: profileId, label: 'TP1 · One tester', calls: 1 },
  { id: testerReviewerId, label: 'TP2 · Tester and reviewer', calls: 2 },
  pf3Profile,
];

export const testingProfiles = [...pairedProfiles, tp4Profile, tp4bProfile, ...tp5Profiles];

// Cn candidates need a miss from TP(n-2). An unknown target must never
// silently select the full baseline, which is a separate experiment.
export function candidateProfileIds(targetLevel) {
  const profile = Number.isInteger(targetLevel) && pairedProfiles[targetLevel - 2];
  if (!profile) throw new Error('Choose a candidate level with an available preceding testing profile.');
  return [profile.id];
}

export function selectedProfiles(ids = pairedProfiles.map(p => p.id), reviewProfile) {
  const profiles = testingProfiles.filter(p => Array.isArray(ids) && ids.includes(p.id));
  if (!profiles.length || profiles.length !== ids.length
      || (reviewProfile !== undefined && !profiles.some(p => p.id === reviewProfile && p.calls > 0))) {
    throw new Error('Choose distinct testing profiles and review only a selected testing agent.');
  }
  return profiles;
}

// One reply and one initial assessment. Neither downstream path receives the other's work.
export async function compareProfiles(fixture, invoke, profileIds, { tp3Revision = 2, compactFormulas = false } = {}) {
  const calculator = calculatorProfile(tp3Revision);
  if (tp3Revision !== 2 && !calculator) throw Error('Unknown TP3 revision');
  const profiles = selectedProfiles(profileIds);
  const includes = i => profiles.includes(testingProfiles[i]);
  const calculated = includes(3) && calculator;
  const evaluator = fixture.assessment?.evaluator ?? evaluatorV3;
  const blindEvaluator = fixture.assessment?.evaluator ?? evaluatorV4;
  const test = () => invoke('tester', makeTestingRequest(fixture));
  // Share one blind pair across TP3 and higher profiles. Where TP2 and
  // TP3 are both selected the review and second read overlap below.
  const needsBlind = profiles.some(p => testingProfiles.indexOf(p) >= 3);
  const dualRead = invoke.concurrent && needsBlind && !(includes(2) && includes(3));
  const [first, earlyBlind] = dualRead
    ? await together([test, () => invoke('independent', makeIndependentRequest(fixture, calculated ? tp3Revision : 2))])
    : [profiles.some(p => p.calls) ? await test() : null];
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
    const profile = { ...(index === 3 && calculated ? calculator : pairedProfiles[index]), evaluator: index === 0 ? 'fixed-label-v1' : index === 3 ? blindEvaluator : evaluator };
    const checks = rows.map(row => ({ ...row, verdict: index === 0 ? row.check : row.methods.withChecks }));
    const headline = assessTestVerdict(baseline, checks, referenceDecision, index === 0, true);
    const differences = checks.filter(({ verdict, reference }) => reference
      && ['PASS', 'FAIL'].includes(verdict.status) && verdict.status !== reference.status).map(c => c.field);
    const result = { profile, stages, headline, checks, baseline, referenceDecision, differences };
    result.cost = pf3Cost(stages);
    append(result, index);
  }
  function append(result, index) {
    const { headline } = result;
    const prior = results.find(r => r.profile.id === pairedProfiles[index - 1]?.id);
    result.cost.changePercent = index > 1 && prior && !headline.cannotComplete && !prior.headline.cannotComplete
      ? percentChange(result.cost.standalone.tokens, prior.cost.standalone.tokens) : null;
    result.timing = profileTiming(result, prior);
    if (index===5) result.versus = matchedTP4Changes(result,results);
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
    if (parallel) [, parallelBlind] = await together([review, () => runPF3(fixture, parent(), invoke, tp3Revision)]);
    else await review();
    add(2, reviewStages, assessTesterReview(fixture, first, reviewStages[1], evaluator).checks);
  }
  let independent;
  if (includes(3)) {
    const blind = parallelBlind ?? await runPF3(fixture, parent(), (role, input) =>
      role === 'independent' && earlyBlind ? earlyBlind : invoke(role, input), tp3Revision);
    // An unusable first read still incurs the concurrent blind read's cost.
    if (earlyBlind && blind.length === 1) blind.push(earlyBlind);
    independent = blind[1];
    add(3, blind, assessPF3(fixture, blind, blindEvaluator, tp3Revision).checks);
  }
  const previous=compactFormulas===simpleAdjudication;
  const four=previous?simpleAdjudication:compactFormulas?checkedAdjudication:compactAdjudication;
  const five=previous?simpleTP5Profiles:compactFormulas?checkedTP5Profiles:tp5Profiles;
  const arms = [[tp4Profile, runTP4], [tp4bProfile, runTP4b],
    ...tp5Profiles.map((p,i)=>[p,(f,ask)=>runTP5(f,ask,five[i])])].filter(([p]) => profiles.includes(p));
  const shared = new Map();
  // The calculator request differs from the TP4/TP5 blind request.
  let sharedBlind = !calculated && independent && Promise.resolve(independent);
  async function runArm([profile, execute]) {
    const ask = async (role, input) => {
      if (role === 'tester') {
        if (!matchesAssessment(first, input)) throw new Error('Mismatched shared tester.');
        return parent();
      }
      if (role === 'independent') {
        if (!sharedBlind) {
          sharedBlind = Promise.resolve((calculated ? null : earlyBlind) ?? invoke(role, input));
          return sharedBlind;
        }
        const independent = await sharedBlind;
        if (!matchesAssessment(independent, input)) throw new Error('Mismatched shared blind assessment.');
        return { ...independent, reused: true, dispatched: 0 };
      }
      if (role==='solver' || role==='challenger') {
        if (!shared.has(role)) {
          const pending = Promise.resolve(invoke(role,input,profile.configuration));
          shared.set(role,pending);
          return pending;
        }
        const stage = await shared.get(role);
        if (!matchesAssessment(stage,input)) throw Error('Mismatched shared '+role+'.');
        return {...stage,reused:true,dispatched:0};
      }
      return invoke(role, input, profile.configuration);
    };
    ask.concurrent = invoke.concurrent;
    const result = await execute(fixture, ask, four);
    return { ...result, baseline, referenceDecision, differences: result.errors };
  }
  if (invoke.concurrent && arms.length >= 2) {
    const paired = await together(arms.map(arm => () => runArm(arm)));
    for (const row of paired) append(row, row.profile.level);
  } else {
    for (const arm of arms) append(await runArm(arm), arm[0].level);
  }
  return results;
}
