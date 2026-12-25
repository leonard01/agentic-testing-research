import { bundledComparisons } from './request-comparison.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { assessPF3, pf3Id } from './pf3.mjs';
import { comparisonAdditions } from './testing-profile-fixtures.mjs';
import { profileId } from './testing-profile.mjs';
import { elapsedTotal, percentChange, profileTiming } from './profile-timing.mjs';

function cost(stages) {
  const totals = stages.map(s => s.usage?.total).filter(Number.isSafeInteger);
  return { calls: stages.length, reportedTokens: totals.reduce((sum, n) => sum + n, 0),
    unknownUsage: stages.length - totals.length, elapsedMs: elapsedTotal(stages) };
}

// Compare standalone costs on the same replies. A reused PF1 stage counts once
// in each workflow. Calculate changes before rounding the per-reply averages.
export function profileTokenEstimates({ replies, pf1, pf2, pf3 }) {
  const total = row => replies > 0 && row?.unknownUsage === 0 && row.calls >= replies
    && Number.isSafeInteger(row.reportedTokens) && row.reportedTokens >= 0 ? row.reportedTokens : null;
  const profiles = { 'decision-only': { name: 'PF0', average: 0, comparedTo: null,
    changePercent: null, timeChangePercent: null } };
  let previous = null;
  for (const [id, name, row] of [[profileId, 'PF1', pf1], [testerReviewerId, 'PF2', pf2], [pf3Id, 'PF3', pf3]]) {
    const tokens = total(row);
    const time = replies > 0 && row?.calls >= replies && row.elapsedMs > 0 ? row.elapsedMs : null;
    profiles[id] = { name, average: tokens === null ? null : Math.round(tokens / replies),
      comparedTo: previous?.name ?? null, changePercent: percentChange(tokens, previous?.tokens),
      timeChangePercent: percentChange(time, previous?.time) };
    previous = { name, tokens, time };
  }
  return { replies, profiles };
}

export function pf3Report() {
  const archive = bundledComparisons();
  const pf1 = [], pf2 = [], original = [], pf3 = [], extra = [], interrupted = [];
  const captures = archive.filter(r => r.result.profile.id === pf3Id);
  const controls = captures.filter(r => r.result.controlOnly).map(({ replyId, result }) => {
    extra.push(...result.stages);
    return { replyId, expected: result.checks[0].reference.status, pf3: result.checks[0].verdict.status,
      cost: cost(result.stages) };
  });
  const rows = captures.filter(r => !r.result.controlOnly).map(({ caseId, replyId, result }) => {
    const parent = archive.find(r => r.caseId === caseId && r.replyId === replyId && r.result.profile.id === testerReviewerId);
    const updated = result.rescored;
    const [first, second, resolution] = result.stages;
    const old = result.previousPF3;
    const fixture = comparisonAdditions.find(f => f.id === replyId && f.caseId === caseId);
    const oldWithNewRule = assessPF3(fixture, old.stages, result.profile.evaluator);
    const newWithOldRule = assessPF3(fixture, result.stages, old.profile.evaluator);
    interrupted.push(...result.earlierAttempts.flat());
    extra.push(...old.stages.slice(1));
    // Replaying the same capture under a different evaluator costs no model calls.
    if (second.inputHash !== old.stages[1].inputHash) extra.push(...result.stages.slice(1));
    if (!result.headline.cannotComplete && !parent.result.headline.cannotComplete && !old.headline.cannotComplete) {
      pf1.push(first);
      pf2.push(...parent.result.stages);
      original.push(...old.stages);
      pf3.push(...result.stages);
    }
    return { caseId, replyId, interrupted: result.earlierAttempts.length,
      timing: { pf1: profileTiming({ profile: { id: profileId }, stages: [first] }),
        pf2: profileTiming(parent.result), pf3: profileTiming(result, parent.result) },
      requirements: result.checks.map((c, i) => ({
        field: c.field, expected: c.reference.status,
        initial: c.independent[0].status, pf1: parent.result.checks[i].initialVerdict.status,
        reviewer: parent.result.checks[i].methods.agentOnly.status, pf2: parent.result.checks[i].verdict.status,
        rescoredPF1: updated[i].initialVerdict.status, rescoredPF2: updated[i].methods.withChecks.status,
        originalBlind: old.checks[i].independent[1].status, originalPF3: old.checks[i].verdict.status,
        originalSource: old.checks[i].verdict.source, rescoredOriginalPF3: oldWithNewRule.checks[i].verdict.status,
        revisedPF3OldRule: newWithOldRule.checks[i].verdict.status, blind: c.independent[1].status,
        resolution: c.review?.status ?? null, pf3: c.verdict.status, source: c.verdict.source,
      })),
      tokens: { first: first.usage?.total, review: parent.result.stages[1].usage?.total,
        independent: second.usage?.total, reconciliation: resolution?.usage?.total } };
  });
  const matched = { replies: pf1.length, pf1: cost(pf1), pf2: cost(pf2), originalPF3: cost(original), pf3: cost(pf3) };
  return { replayCalls: 0, rows, controls, matched, tokenEstimates: profileTokenEstimates(matched),
    newCalls: cost([...extra, ...interrupted]), interrupted: cost(interrupted) };
}

if (import.meta.main) {
  const report = pf3Report();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.table(report.rows.flatMap(r => r.requirements.map(c => ({
      reply: r.replyId, expected: c.expected, pf1: c.pf1, pf2: c.pf2, originalPF3: c.originalPF3,
      rescoredPF1: c.rescoredPF1, rescoredPF2: c.rescoredPF2, rescoredOriginalPF3: c.rescoredOriginalPF3,
      revisedPF3: c.pf3,
    }))));
    console.table(Object.values(report.tokenEstimates.profiles));
    console.log({ controls: report.controls, matched: report.matched, newCalls: report.newCalls, replayCalls: report.replayCalls });
  }
}
