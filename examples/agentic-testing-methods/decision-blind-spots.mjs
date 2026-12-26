import { allowedDecisions } from './classification.mjs';
import { blindSpotCases, fixtureVersion, referenceAssessments, responseRequirements } from './decision-blind-spot-fixtures.mjs';
import { fixedLabelEvaluator, scoreDecision } from './evaluate.mjs';

export function scoreBlindSpotReply(fixture, answer) {
  const decisions = fixture.assessment?.allowedDecisions ?? allowedDecisions;
  const label = answer && typeof answer === 'object' && !Array.isArray(answer) ? { decision: answer.decision } : answer ?? undefined;
  return {
    decisionInput: label ?? null,
    expectedDecision: fixture.expectedDecision,
    decision: scoreDecision(label, fixture.expectedDecision, decisions),
    extendedResponseAgainstDecisionSchema: scoreDecision(answer, fixture.expectedDecision, decisions),
    requirements: responseRequirements(fixture).map((requirement) => ({
      ...requirement, check: { status: 'UNCHECKED', reason: 'The decision-only profile reads only the decision label.' },
    })),
  };
}

export function replayDecisionBlindSpots() {
  const cases = blindSpotCases.map(({ candidates, blindSpot, ...fixture }) => {
    const replies = candidates.map(({ id, answer }) => {
      const checks = scoreBlindSpotReply(fixture, answer);
      const assessment = referenceAssessments[id];
      const requirements = checks.requirements.map((item) => ({
        ...item, reference: checks.requirements.length === 1 ? assessment : assessment[item.field],
      }));
      const failed = requirements.some(({ reference }) => reference.status === 'FAIL');
      const passed = requirements.every(({ reference }) => reference.status === 'PASS');
      return {
        id, answer, ...checks, requirements,
        illustrative: {
          falsePass: checks.decision.status === 'PASS' && failed,
          falseFail: checks.extendedResponseAgainstDecisionSchema.reason === 'INVALID_DECISION_SHAPE' && passed,
        },
      };
    });
    const reproduced = replies.some(({ id, illustrative }) => id === blindSpot?.exampleId && illustrative.falsePass);
    return { ...fixture, blindSpot: reproduced ? blindSpot : null, candidates: replies };
  });
  const candidates = cases.flatMap((item) => item.candidates);
  return {
    schema: 'at-004-decision-blind-spots@2', mode: 'saved-response-replay', fixtureVersion,
    decisionProfile: { ...fixedLabelEvaluator, display: 'Decision only', assessedFields: ['decision'] },
    referenceMethod: 'Hand-written reference assessments from the supplied evidence, set before replay.',
    summary: {
      requests: cases.length, candidates: candidates.length,
      decisionPasses: candidates.filter(({ decision }) => decision.status === 'PASS').length,
      strictRejections: candidates.filter(({ extendedResponseAgainstDecisionSchema }) =>
        extendedResponseAgainstDecisionSchema.status === 'FAIL').length,
      uncheckedRequirements: candidates.flatMap(({ requirements }) => requirements)
        .filter(({ check }) => check.status === 'UNCHECKED').length,
      referenceFailuresOutsideCoverage: candidates.filter(({ illustrative }) => illustrative.falsePass).length,
      illustrativeFalseFails: candidates.filter(({ illustrative }) => illustrative.falseFail).length,
      flaggedCases: cases.filter(({ blindSpot }) => blindSpot).length,
    },
    cases,
  };
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayDecisionBlindSpots(), null, 2) + '\n');
