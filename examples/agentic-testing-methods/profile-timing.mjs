import { isDeepStrictEqual } from 'node:util';
import { profileId } from './testing-profile.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { pf3Id } from './pf3.mjs';

export function percentChange(current, baseline) {
  if (!Number.isFinite(current) || current < 0 || !Number.isFinite(baseline) || baseline <= 0) return null;
  return Number(((current - baseline) * 100 / baseline).toFixed(1));
}

// A missing or sub-millisecond reading must not make a profile look faster.
export function elapsedTotal(stages) {
  return stages.length && stages.every(s => Number.isFinite(s.elapsedMs) && s.elapsedMs > 0)
    ? stages.reduce((total, s) => total + s.elapsedMs, 0) : null;
}

function measuredStages(result) {
  if (result?.status === 'stopped' || result?.headline?.cannotComplete
    || result?.checks?.some(c => !['PASS', 'FAIL'].includes(c.methods?.withChecks?.status))) return [];
  const stages = result?.stages?.filter(s => s.role !== 'subject') ?? [];
  if (stages.some(s => !s.usable || s.stop !== 'final-response')) return [];
  const roles = stages.map(s => s.role).join(',');
  switch (result?.profile.id) {
    case profileId: return roles === 'tester' ? stages : [];
    case testerReviewerId: return roles === 'tester,reviewer' ? stages : [];
    case pf3Id: return ['tester,independent', 'tester,independent,reconciler'].includes(roles) ? stages : [];
    default:
      if (result.profile.configuration === 'TP5a' && roles === 'tester,independent,solver,challenger,adjudicator') return stages;
      if (result.profile.configuration === 'TP5b' && roles === 'tester,independent,solver,witness,adjudicator') return stages;
      if (result.profile.configuration === 'TP5c' && roles === 'tester,independent,support,opposition,adjudicator') return stages;
      if (result.profile.configuration === 'TP4a' && roles === 'tester,independent,solver,adjudicator') return stages;
      if (result.profile.configuration === 'TP4b' && roles === 'tester,independent,challenger,adjudicator') return stages;
      return [];
  }
}

// Reuse changes how a call is billed, not which original call was timed.
function sameTester(first, other, captured) {
  if (!other || (!first.id && first !== other && !captured)) return false;
  const original = ({ reused, dispatched, ...stage }) => stage;
  return isDeepStrictEqual(original(first), original(other));
}

// A five-role configuration has two possible TP4 baselines. Keep both
// completed comparisons and require identical initial assessments.
export function matchedTP4Changes(result, all) {
  if (result.profile.level!==5 || result.headline.cannotComplete) return undefined;
  const cost = result.cost.standalone;
  const comparisons = {};
  for (const prior of all) {
    if (prior?.profile.level!==4 || prior.headline.cannotComplete ||
        ![0,1].every(k=>sameTester(result.stages[k],prior.stages[k],false))) continue;
    comparisons[prior.profile.configuration] = {
      tokens:percentChange(cost.tokens,prior.cost.standalone.tokens),
      time:percentChange(cost.elapsedMs,prior.cost.standalone.elapsedMs)
    };
  }
  return comparisons;
}

// PF2 contains its own exact PF1 baseline. PF3 needs a sibling PF2 trial.
// Bundled captures share the hash-validated tester object and omit provider IDs.
export function profileTiming(result, prior) {
  const id = result.profile.id;
  const fourth = result.profile.level === 4;
  if (result.profile.level === 5) return { elapsedMs: elapsedTotal(measuredStages(result)), comparedTo: null, baselineMs:null, changePercent:null };
  if (!fourth && ![profileId, testerReviewerId, pf3Id].includes(id)) return null;
  const stages = measuredStages(result);
  const elapsedMs = elapsedTotal(stages);
  const comparedTo = fourth ? 'TP3' : id === pf3Id ? 'PF2' : id === testerReviewerId ? 'PF1' : null;
  let baselineMs = null;
  if (id === testerReviewerId && elapsedMs !== null) baselineMs = stages[0].elapsedMs;
  if (id === pf3Id && elapsedMs !== null && prior?.profile.id === testerReviewerId) {
    const pair = measuredStages(prior);
    if (sameTester(stages[0], pair[0], result.capturedLive && prior.capturedLive)) baselineMs = elapsedTotal(pair);
  }
  if (fourth && elapsedMs !== null && prior?.profile.id === pf3Id) {
    const pair = measuredStages(prior);
    if (pair.length && [0, 1].every(i => sameTester(stages[i], pair[i], false))) baselineMs = elapsedTotal(pair);
  }
  return { elapsedMs, comparedTo, baselineMs, changePercent: percentChange(elapsedMs, baselineMs) };
}
