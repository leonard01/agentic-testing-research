import { bundledComparisons } from './request-comparison.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { pf3Id } from './pf3.mjs';

function cost(stages) {
  const totals = stages.map(s => s.usage?.total).filter(Number.isSafeInteger);
  return { calls: stages.length, reportedTokens: totals.reduce((sum, n) => sum + n, 0),
    unknownUsage: stages.length - totals.length, elapsedMs: stages.reduce((sum, s) => sum + s.elapsedMs, 0) };
}

// Summarise only the development replies that have a PF3 capture. Never add a replay to the live count.
export function pf3Report() {
  const archive = bundledComparisons();
  const pf1 = [], pf2 = [], pf3 = [], extra = [], interrupted = [];
  const rows = archive.filter(r => r.result.profile.id === pf3Id).map(({ caseId, replyId, result }) => {
    const parent = archive.find(r => r.caseId === caseId && r.replyId === replyId && r.result.profile.id === testerReviewerId);
    const [first, second, resolution] = result.stages;
    const prior = result.earlierAttempts.flat();
    interrupted.push(...prior);
    extra.push(...result.stages.slice(1));
    if (!result.headline.cannotComplete && !parent.result.headline.cannotComplete) {
      pf1.push(first);
      pf2.push(...parent.result.stages);
      pf3.push(...result.stages);
    }
    return { caseId, replyId, interrupted: prior.length,
      requirements: result.checks.map((c, i) => ({
        field: c.field, expected: c.reference.status,
        initial: c.independent[0].status, pf1: parent.result.checks[i].initialVerdict.status,
        reviewer: parent.result.checks[i].methods.agentOnly.status, pf2: parent.result.checks[i].verdict.status,
        blind: c.independent[1].status, resolution: c.review?.status ?? null, pf3: c.verdict.status, source: c.verdict.source,
      })),
      tokens: { first: first.usage?.total, review: parent.result.stages[1].usage?.total,
        independent: second.usage?.total, reconciliation: resolution?.usage?.total } };
  });
  return { replayCalls: 0, rows, matched: { replies: pf1.length, pf1: cost(pf1), pf2: cost(pf2), pf3: cost(pf3) },
    newCalls: cost([...extra, ...interrupted]), interrupted: cost(interrupted) };
}

if (import.meta.main) {
  const report = pf3Report();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.table(report.rows.flatMap(r => r.requirements.map(check => ({ reply: r.replyId, ...check }))));
    console.log({ matched: report.matched, newCalls: report.newCalls, replayCalls: report.replayCalls });
  }
}
