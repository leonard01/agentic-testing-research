import { testerReviewerId } from './tester-reviewer.mjs';
import { challenges } from './classification-challenges.mjs';
import { bundledComparisons, caseComplexityReport } from './request-comparison.mjs';

// Use only the saved pairs. Extra trials in a local UI must not change this experiment.
export function challengeReport() {
  const saved = bundledComparisons().filter(r => r.result.profile.id === testerReviewerId);
  const rows = [];
  const totals = () => ({ valid: 0, invalid: 0, falseFails: 0, falsePasses: 0, modelErrors: 0,
    errorsIntroducedByChecks: 0, originalCalls: 0, tokens: 0, elapsedMs: 0 });
  const tester = totals();
  const reviewer = totals();
  for (const { family, caseId, variants } of challenges) {
    for (const [replyId] of variants) {
      const records = saved.filter(item => item.caseId === caseId && item.replyId === replyId);
      const [record] = records;
      if (records.length !== 1 || record.result.headline.cannotComplete) {
        throw Error('Missing or incomplete saved pair for ' + replyId);
      }
      const { checks, stages } = record.result;
      if (checks.length !== 1 || stages.length !== 2) throw Error('Expected one requirement and two stages for ' + replyId);
      const check = checks[0];
      const expected = check.reference.status;
      if (![expected, check.initialFinding.verdict, check.finding.verdict, check.initialVerdict.status, check.verdict.status]
        .every(value => ['PASS', 'FAIL'].includes(value))) throw Error('Unresolved judgment for ' + replyId);
      const score = (total, stage, raw, final) => {
        if (!stage.usable || !Number.isSafeInteger(stage.usage?.total) || !Number.isSafeInteger(stage.elapsedMs)) {
          throw Error('Incomplete stage evidence for ' + replyId);
        }
        total.originalCalls++;
        total.tokens += stage.usage.total;
        total.elapsedMs += stage.elapsedMs;
        if (expected === 'PASS') total.valid++;
        else total.invalid++;
        if (raw !== expected) total.modelErrors++;
        if (final.status !== expected) {
          if (expected === 'PASS') total.falseFails++;
          else total.falsePasses++;
          if (raw === expected && final.source === 'deterministic') total.errorsIntroducedByChecks++;
        }
        return { raw, final: final.status, source: final.source };
      };
      rows.push({ family, caseId, replyId, captureId: record.id, expected, field: check.field, outcome: check.verification,
        pf1: score(tester, stages[0], check.initialFinding.verdict, check.initialVerdict),
        pf2: score(reviewer, stages[1], check.finding.verdict, check.verdict),
        link: '/request-results?' + new URLSearchParams({ case: caseId, reply: replyId }) });
    }
  }
  return { mode: 'Captured live assessments of authored replies', replayCalls: 0,
    cases: challenges.length, replies: rows.length, pf1: tester, pf2IncrementalReview: reviewer, rows,
    caseComplexity: challenges.map(({ caseId }) => caseComplexityReport(caseId, saved)) };
}

if (import.meta.main) console.log(JSON.stringify(challengeReport(), null, 2));
