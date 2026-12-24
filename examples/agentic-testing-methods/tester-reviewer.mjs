import { evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';
import { assessTestVerdict } from './blind-spot-verdict.mjs';

export const testerReviewerId = 'tester-and-reviewer-v1';

export function makeReviewerRequest(fixture, testerAnswer) {
  const request = makeTestingRequest(fixture);
  return {
    ...request,
    instructions: request.instructions + ' You are reviewing the tester\'s initial assessment. Treat those findings as evidence to challenge. '
      + 'Check the exact reply and original records for each requirement. Return your own complete finding per requirement, '
      + 'confirming or correcting the initial verdict when the evidence supports it. Use UNCERTAIN when you cannot resolve it. '
      + 'Explain the evidence behind each verdict in the rationale.',
    initialAssessment: testerAnswer,
  };
}

export function assessTesterReview(fixture, tester, reviewer, evaluator) {
  const score = (stage) => evaluateSavedReply(fixture, stage?.usable ? stage.answer : null, {}, evaluator);
  const initial = score(tester);
  const final = score(reviewer);
  const checks = final.checks.map((row, index) => {
    const before = initial.checks[index];
    const initialJudgment = before.methods.agentOnly.status;
    const reviewJudgment = row.methods.agentOnly.status;
    const decided = ['PASS', 'FAIL'];
    const reviewAction = !decided.includes(reviewJudgment) ? 'Unresolved'
      : !decided.includes(initialJudgment) ? 'Resolved'
      : reviewJudgment === initialJudgment ? 'Confirmed' : 'Changed';
    const initialStatus = before.methods.withChecks.status;
    const finalStatus = row.methods.withChecks.status;
    const expected = row.reference?.status;
    let verification = 'Unresolved';
    if (decided.includes(expected) && decided.includes(initialStatus) && decided.includes(finalStatus)) {
      verification = initialStatus === expected
        ? finalStatus === expected ? 'Maintained correct result' : 'Introduced error'
        : finalStatus === expected ? 'Corrected error' : 'Shared error';
    }
    return { ...row, initialFinding: before.finding, initialVerdict: before.methods.withChecks, verification,
      initialError: decided.includes(expected) && decided.includes(initialStatus) && initialStatus !== expected
        ? initialStatus === 'PASS' ? 'False pass' : 'False fail' : null,
      reviewerError: decided.includes(expected) && decided.includes(finalStatus) && finalStatus !== expected
        ? finalStatus === 'PASS' ? 'False pass' : 'False fail' : null,
      reviewerCorrection: verification === 'Corrected error' && decided.includes(initialJudgment)
        && initialJudgment !== expected && reviewJudgment === expected,
      deterministicallyMasked: initialJudgment !== reviewJudgment && initialStatus === finalStatus,
      reviewAction, disagreement: decided.includes(initialJudgment) && decided.includes(reviewJudgment)
        && initialJudgment !== reviewJudgment };
  });
  return { ...final, checks };
}

export function summarizeRequirementReview(checks) {
  const count = (value) => checks.filter(({ verification }) => verification === value).length;
  const corrected = count('Corrected error');
  const shared = count('Shared error');
  const introduced = count('Introduced error');
  const unresolved = count('Unresolved');
  const findings = [];
  if (corrected) findings.push(corrected + ' corrected');
  if (shared) findings.push(shared + ' shared');
  if (introduced) findings.push(introduced + ' introduced');
  return { corrected, shared, introduced, unresolved,
    effect: findings.length ? 'Requirement errors · ' + findings.join(' · ')
      : unresolved ? 'Requirement comparison unresolved' : 'Both matched the requirement references' };
}

export function pairedPatterns(attempts) {
  const corrections = new Map();
  const patterns = [];
  const eligible = [];
  for (const item of attempts) {
    if (item.kind !== 'review' || item.source !== 'Fresh live'
      || !item.tester?.usable || !item.stage?.usable || item.result.headline.cannotComplete) continue;
    const { result, caseId, replyId, seriesId, pairId } = item;
    eligible.push(item);
    const summary = summarizeRequirementReview(result.checks);
    const bothWrong = bothPairedVerdictsWrong(result);
    for (const check of result.checks) {
      if (!['Shared error', 'Introduced error', 'Corrected error'].includes(check.verification)) continue;
      patterns.push({ caseId, replyId, runId: item.id, pairId, field: check.field, pattern: check.verification,
        direction: check.reviewerError ?? check.initialError, testerCallId: item.tester.id, bothWrong });
      if (!check.reviewerCorrection || summary.introduced || summary.shared || summary.unresolved) continue;
      const key = JSON.stringify([seriesId, item.reference?.revision, replyId, check.field, check.initialError]);
      const group = corrections.get(key) ?? { caseId, replyId, field: check.field, direction: check.initialError, pairs: new Map() };
      group.pairs.set(item.tester.id, item.id);
      corrections.set(key, group);
    }
  }
  return { patterns, eligibleAttempts: eligible.length, distinctPairs: new Set(eligible.map(({ pairId }) => pairId)).size,
    distinctReplies: new Set(eligible.map(({ replyId }) => replyId)).size,
    distinctCaseFamilies: new Set(eligible.map(({ caseId }) => caseId)).size,
    repeated: [...corrections.values()].filter(({ pairs }) => pairs.size >= 2)
    .map(({ pairs, ...group }) => ({ ...group, attemptIds: [...pairs.values()], distinctPairs: pairs.size })) };
}

export function bothPairedVerdictsWrong(result) {
  const initial = assessTestVerdict(result.baseline, result.checks.map((row) => ({ ...row, verdict: row.initialVerdict })),
    result.referenceDecision, false, Boolean(result.baseline));
  const wrong = ({ assessment }) => ['False pass', 'False fail'].includes(assessment);
  return wrong(initial) && wrong(result.headline);
}

export function reviewEffect(before, after) {
  const wrong = (outcome) => ['False pass', 'False fail'].includes(outcome.assessment);
  const matched = (outcome) => outcome.assessment === 'Matches reviewed outcome';
  if (after.cannotComplete || before.cannotComplete) return 'Unresolved comparison';
  if (wrong(before) && matched(after)) return 'Corrected an error';
  if (matched(before) && wrong(after)) return 'Introduced an error';
  if (wrong(before) && wrong(after)) return 'Left an error unchanged';
  if (matched(before) && matched(after)) return 'Both matched the reference';
  return 'No independently reviewed outcome';
}
