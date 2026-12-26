import { fingerprint } from './review-evidence.mjs';
import { resultReviewTarget, reviewResult } from './result-verification.mjs';
import { formatAssessment } from './profile-policy.mjs';

// The review belongs to one result in one paired trial. It cannot replace the reference
// or be attached to a different reply, evaluator, tester or model configuration.
export async function reviewControls(runs, { profileId, settings, assessment, complexity, contextRunId }, invoke) {
  const controls = runs.map(run => {
    const result = run.results.find(r => r.profile.id === profileId);
    if (!result || run.status !== 'complete' || !run.reference || !['PASS', 'FAIL'].includes(result.headline.referenceStatus)
        || !['captured', 'live'].includes(run.mode) || run.subject || result.headline.cannotComplete) {
      throw new Error('Review requires a completed, referenced control.');
    }
    const stages = result.stages.map(s => ({ ...s, settings: s.settings ?? settings }));
    const target = resultReviewTarget({ ...run, ...result, stages, capturedLive: run.mode === 'captured',
      source: run.mode === 'captured' ? 'Captured live' : 'Fresh live' }, run.id, assessment);
    if (!target) throw new Error('Missing review target.');
    return { target, key: fingerprint([run.request, run.answer, run.reference, result.profile, stages, result.checks]) };
  });
  if (new Set(runs.map(r => r.id)).size !== runs.length || runs.some(r => r.caseId !== runs[0].caseId)
      || new Set(controls.map(c => c.target.design)).size !== 1
      || new Set(controls.map(c => c.target.configuration)).size !== 1
      || new Set(controls.map(c => c.target.replyKey)).size < 2
      || new Set(controls.map(c => c.target.measures[0].reference)).size !== 2) {
    throw new Error('Choose matching valid and defective replies for one case.');
  }
  // A wording follow-up can use the frozen partner as evidence without
  // paying for another review of that unchanged result.
  if (contextRunId && (controls.length !== 2 || !runs.some(r => r.id === contextRunId))) {
    throw new Error('Missing paired context for review.');
  }
  const reviews = [];
  for (const { target, key } of controls) {
    if (target.id === contextRunId) continue;
    const verification = await reviewResult(target, step => invoke({ runId: target.id, key, step }),
      { history: controls.map(c => c.target), complexity });
    reviews.push({ runId: target.id, key, verification });
  }
  return reviews;
}

function recordedUsage({ usage, elapsedMs }) {
  const count = n => Number.isSafeInteger(n) && n >= 0;
  return usage && elapsedMs > 0 && Number.isFinite(elapsedMs)
    && [usage.input, usage.output, usage.total].every(count) && usage.input + usage.output === usage.total
    && (usage.reasoning == null && usage.response == null
      || count(usage.reasoning) && count(usage.response) && usage.reasoning + usage.response === usage.output);
}

export async function replayControlReviews(runs, archive, assessment, complexityFor) {
  const byId = new Map(runs.map(r => [r.id, r]));
  for (const group of archive) {
    const selected = group.controls.map(c => byId.get(c.runId));
    if (group.contextRunId) selected.push(byId.get(group.contextRunId));
    if (selected.some(r => !r)) throw new Error('Missing baseline trial.');
    const calls = group.controls.flatMap(c => c.stages.map(s => ({ ...s, runId: c.runId, key: c.key })));
    let index = 0;
    const reviews = await reviewControls(selected, { ...group, assessment, complexity: complexityFor?.(selected) }, ({ runId, key, step }) => {
      const record = calls[index++];
      const input = step.role === 'result-reviewer' ? formatAssessment(step.input) : step.input;
      if (!record || record.runId !== runId || record.key !== key || record.role !== step.role
          || record.inputKey !== fingerprint(input) || record.stop !== 'final-response'
          || !recordedUsage(record)) {
        throw new Error('Review binding changed.');
      }
      return { ...record, id: runId + '-' + group.profileId + '-' + record.role, input, usable: true, reused: true, dispatched: 0 };
    });
    // reviewResult preserves adapter errors. Fail closed on mismatched recordings.
    if (index !== calls.length || reviews.some(r => !r.verification.stage?.usable
        || !r.verification.analysis.attempts[0]?.usable)) throw new Error('Unverified baseline recording.');
    for (const { runId, verification } of reviews) {
      const result = byId.get(runId).results.find(r => r.profile.id === group.profileId);
      if (result.baselineReview) throw new Error('Duplicate baseline review.');
      result.baselineReview = verification;
    }
  }
}
