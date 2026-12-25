import { profileId, makeTestingRequest, evaluateSavedReply, evaluatorV4 } from './testing-profile.mjs';
import { testerReviewerId, makeReviewerRequest, assessTesterReview } from './tester-reviewer.mjs';
import { pf3Profile, runPF3, assessPF3, pf3Cost } from './pf3.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';
import { percentChange, profileTiming } from './profile-timing.mjs';

export const pairedProfiles = [
  { id: 'decision-only', label: 'PF0 · Decision only', calls: 0 },
  { id: profileId, label: 'PF1 · One tester', calls: 1 },
  { id: testerReviewerId, label: 'PF2 · Tester and reviewer', calls: 2 },
  pf3Profile,
];

// One reply and one initial assessment. Neither downstream path receives the other's work.
export async function compareProfiles(fixture, invoke) {
  const evaluator = fixture.assessment?.evaluator ?? evaluatorV4;
  const first = await invoke('tester', makeTestingRequest(fixture));
  const initial = evaluateSavedReply(fixture, first.usable ? first.answer : null, {}, evaluator);
  const eligible = first.usable && initial.checks.every(c => c.methods.agentOnly.status !== 'UNASSESSABLE');
  const parent = first.dispatched === 1 ? { ...first, reused: true, dispatched: 0 } : first;
  const second = eligible ? await invoke('reviewer', makeReviewerRequest(fixture, first.answer)) : null;
  const reviewed = assessTesterReview(fixture, first, second, evaluator);
  const blind = await runPF3(fixture, parent, invoke);
  const resolved = assessPF3(fixture, blind, evaluator);
  const { baseline } = initial;
  const referenceDecision = fixture.reference?.decision ?? null;
  const results = [];
  function add(index, stages, rows) {
    const profile = { ...pairedProfiles[index], evaluator: index === 0 ? 'fixed-label-v1' : evaluator };
    const checks = rows.map(row => ({ ...row, verdict: index === 0 ? row.check : row.methods.withChecks }));
    const headline = assessTestVerdict(baseline, checks, referenceDecision, index === 0, true);
    const differences = checks.filter(({ verdict, reference }) => reference
      && ['PASS', 'FAIL'].includes(verdict.status) && verdict.status !== reference.status).map(c => c.field);
    const result = { profile, stages, headline, checks, baseline, referenceDecision, differences };
    result.cost = pf3Cost(stages);
    const prior = results.at(-1);
    result.cost.changePercent = index > 1 && !headline.cannotComplete && !prior.headline.cannotComplete
      ? percentChange(result.cost.standalone.tokens, prior.cost.standalone.tokens) : null;
    result.timing = profileTiming(result, prior);
    results.push(result);
  }
  add(0, [], baseline.requirements.map(row => ({ ...row, reference: fixture.reference?.[row.field] ?? null })));
  add(1, [first], initial.checks);
  add(2, second ? [parent, second] : [parent], reviewed.checks);
  add(3, blind, resolved.checks);
  return results;
}
