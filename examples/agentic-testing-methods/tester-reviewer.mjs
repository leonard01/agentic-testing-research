import { evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';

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
    return { ...row, initialFinding: before.finding, initialVerdict: before.methods.withChecks,
      reviewAction, disagreement: decided.includes(initialJudgment) && decided.includes(reviewJudgment)
        && initialJudgment !== reviewJudgment };
  });
  return { ...final, checks };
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
