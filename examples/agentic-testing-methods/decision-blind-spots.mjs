import { allowedDecisions } from './classification.mjs';
import { blindSpotCases, fixtureVersion, referenceAssessments } from './decision-blind-spot-fixtures.mjs';
import { fixedLabelEvaluator, scoreDecision } from './evaluate.mjs';

export function replayDecisionBlindSpots() {
  const cases = blindSpotCases.map(({ candidates, ...fixture }) => ({
    ...fixture,
    candidates: candidates.map(({ id, answer }) => ({
      id, answer,
      decision: scoreDecision({ decision: answer.decision }, fixture.expectedDecision, allowedDecisions),
      extendedResponseAgainstDecisionSchema: scoreDecision(answer, fixture.expectedDecision, allowedDecisions),
      requirementCheck: { status: 'UNCHECKED', reason: 'The decision-only profile reads only the decision label.' },
      reference: referenceAssessments[id],
    })),
  }));
  const candidates = cases.flatMap((item) => item.candidates);
  return {
    schema: 'at-004-decision-blind-spots@1', mode: 'saved-response-replay', fixtureVersion,
    decisionProfile: { ...fixedLabelEvaluator, display: 'Decision only', assessedFields: ['decision'] },
    referenceMethod: 'Hand-written reference assessments from the supplied evidence, set before replay.',
    summary: {
      requests: cases.length, candidates: candidates.length,
      decisionPasses: candidates.filter(({ decision }) => decision.status === 'PASS').length,
      strictRejections: candidates.filter(({ extendedResponseAgainstDecisionSchema }) =>
        extendedResponseAgainstDecisionSchema.status === 'FAIL').length,
      uncheckedRequirements: candidates.filter(({ requirementCheck }) => requirementCheck.status === 'UNCHECKED').length,
      referenceFailuresOutsideCoverage: candidates.filter(({ decision, reference, requirementCheck }) =>
        decision.status === 'PASS' && reference.status === 'FAIL' && requirementCheck.status === 'UNCHECKED').length,
    },
    cases,
  };
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayDecisionBlindSpots(), null, 2) + '\n');
