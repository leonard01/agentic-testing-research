import { isDeepStrictEqual } from 'node:util';
import { fingerprint } from './review-evidence.mjs';
import { pairedProfiles } from './paired-profiles.mjs';

// The agent's archive reader checks the original prompts before this summary is built.
// Count coverage per prepared reply, retaining repeated trials and individual field errors.
export function verificationBaseline(cases, captures) {
  const trials = [];
  const seen = new Set();
  for (const run of captures) {
    const item = cases.find(c => c.caseId === run.caseId);
    const reply = item?.replies.find(r => r.id === run.replyId);
    const first = run.results[1]?.stages[0];
    const expected = run.results[0]?.headline.referenceStatus;
    if (!reply || run.subject || run.mode !== 'captured' || run.status !== 'complete'
        || !reply.reference || !isDeepStrictEqual(run.reference, reply.reference)
        || !isDeepStrictEqual(run.answer, reply.answer) || !['PASS', 'FAIL'].includes(expected)
        || !isDeepStrictEqual(run.request.expectedDecision, (reply.request ?? item).expectedDecision)
        || !isDeepStrictEqual(run.request.input, (reply.request ?? item).input)
        || !isDeepStrictEqual(run.request.requirements, (reply.request ?? item).requirements)
        || !first?.usable || !first.id || seen.has(first.id) || run.results.length !== pairedProfiles.length
        || run.results.some((r, i) => r.profile.id !== pairedProfiles[i].id || r.headline.cannotComplete
          || r.headline.referenceStatus !== expected || (i && !isDeepStrictEqual(r.stages[0], first)))) continue;
    seen.add(first.id);
    const outcomes = run.results.map((r, i) => {
      const review = r.baselineReview;
      return { profile: 'TP' + i, profileId: r.profile.id, evaluator: r.profile.evaluator, setup: r.profile.setup,
        verdict: r.headline.verdict, assessment: r.headline.assessment, differences: r.differences,
        standalone: r.cost.standalone,
        review: review ? { profile: 'RP1', status: review.status,
          calls: [review.stage, ...review.analysis.attempts].map(({ role, elapsedMs, usage }) => ({ role, elapsedMs, usage })),
          disputed: review.checks.some(c => c.referenceConflict), analysis: review.analysis.status,
          reliability: review.analysis.diagnosis?.reliability.conclusion,
          adequacy: review.analysis.diagnosis?.adequacy.conclusion } : null };
    });
    trials.push({ caseId: run.caseId, replyId: run.replyId, runId: run.id, trial: run.trial,
      version: run.request.fixtureVersion, expected, outcomes, usage: run.usage.testing,
      design: fingerprint([run.request, run.results.map(r => r.profile)]) });
  }

  const coverage = cases.map(({ caseId, replies }) => {
    const rows = trials.filter(t => t.caseId === caseId && !t.outcomes.some(o => o.review?.disputed));
    const both = group => group.some(a => a.expected === 'PASS'
      && group.some(b => b.expected === 'FAIL' && a.design === b.design && a.replyId !== b.replyId));
    const reviewedBy = pairedProfiles.flatMap((_, i) =>
      both(rows.filter(t => t.outcomes[i].review?.analysis === 'Complete')) ? ['TP' + i] : []);
    const missing = replies.filter(r => !rows.some(t => t.replyId === r.id)).map(r => r.id);
    return { caseId, prepared: replies.length, covered: replies.length - missing.length, missing,
      paired: both(rows), reviewedBy };
  });
  return { prepared: coverage.reduce((n, c) => n + c.prepared, 0),
    covered: coverage.reduce((n, c) => n + c.covered, 0), cases: coverage.length,
    paired: coverage.filter(c => c.paired).length, reviewed: coverage.filter(c => c.reviewedBy.length).length,
    coverage, trials };
}
