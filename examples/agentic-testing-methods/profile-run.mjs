import { profileTimeoutMs } from './profile-policy.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { reviewResult, resultReviewTarget } from './result-verification.mjs';
import { executionCosts } from './profile-usage.mjs';

function reviewTarget(run, profileId, assessment) {
  const report = run.results.find(r => r.profile.id === profileId);
  return report ? resultReviewTarget({ ...report, id: run.id, caseId: run.caseId, replyId: run.replyId,
    answer: run.answer, request: run.request, source: 'Fresh live' }, run.id, assessment) : null;
}

// Result review stays separate from PF2 and PF3, and from their costs.
export async function reviewProfileRun(run, profileId, adapter, history, checkpoint, { timeoutMs = profileTimeoutMs, assessment, complexity, issues } = {}) {
  const target = reviewTarget(run, profileId, assessment);
  if (!target || run.mode !== 'live') return;
  const previous = history.filter(r => r.caseId === run.caseId && r.id !== run.id);
  const result = run.results.find(r => r.profile.id === profileId);
  return reviewResult(target, stage => completion(adapter, { ...stage, timeoutMs }), {
    history: previous.filter(r => r.mode === 'live').map(r => reviewTarget(r, profileId, assessment)).filter(Boolean),
    complexity, issues,
    checkpoint(review) {
      result.verification = review;
      run.usage = executionCosts(run);
      checkpoint(run);
    },
  });
}
