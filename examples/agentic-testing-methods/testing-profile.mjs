import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { scoreBlindSpotReply } from './decision-blind-spots.mjs';
import { classificationAssessment, evaluatorV1, evaluatorV2 } from './classification-assessment.mjs';
import { fixedLabelEvaluator } from './evaluate.mjs';
import { savedReplies, sourceFixtureVersion, suiteVersion } from './testing-profile-fixtures.mjs';

export const historicalProfileId = 'one-tester-with-deterministic-checks-v1';
export const profileId = 'one-tester-with-deterministic-checks-v2';
export { evaluatorV1, evaluatorV2, evaluatorV3, evaluatorV4 } from './classification-assessment.mjs';
const judgeStatuses = ['PASS', 'FAIL', 'UNCERTAIN'];

// The domain supplies evidence rules. Only the public task and rubric enter the tester conversation.
export function makeTestingRequest({ caseId, id, input, answer, requirements, assessment = classificationAssessment }) {
  const identify = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);
  return { instructions: assessment.instructions, caseId: identify([caseId, input, requirements]), replyId: identify([caseId, id, answer]), task: input, reply: answer,
    requirements: requirements.map(({ field, label, description }) => ({ field, label, description })) };
}

function exactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && isDeepStrictEqual(Object.keys(value).sort(), [...keys].sort());
}

function validFinding(finding, replyText, records, claimKinds) {
  return exactKeys(finding, ['field', 'quote', 'recordIds', 'rationale', 'verdict', 'claim'])
    && typeof finding.quote === 'string'
    && (replyText ? Boolean(finding.quote.trim()) && replyText.includes(finding.quote) : finding.quote === '')
    && typeof finding.rationale === 'string' && Boolean(finding.rationale.trim())
    && judgeStatuses.includes(finding.verdict) && claimKinds.includes(finding.claim)
    && Array.isArray(finding.recordIds) && new Set(finding.recordIds).size === finding.recordIds.length
    && finding.recordIds.every((id) => records.some((record) => record.id === id));
}

function result(status, source, reason, evidence = []) {
  return { status, source, reason, evidence };
}

export function fieldText(value) {
  if (typeof value === 'string') return value;
  return value === undefined ? '' : JSON.stringify(value);
}

export function evaluateSavedReply(fixture, response, execution = {}, evaluatorVersion = evaluatorV2) {
  const { id, caseId, requirements, answer, input, reference, split, title, assessment = classificationAssessment } = fixture;
  const request = makeTestingRequest(fixture);
  const baseline = scoreBlindSpotReply(fixture, answer);
  const validEnvelope = exactKeys(response, ['caseId', 'replyId', 'findings']) && response.caseId === request.caseId
    && response.replyId === request.replyId && Array.isArray(response.findings)
    && response.findings.every((item) => requirements.some(({ field }) => field === item?.field));
  const checks = requirements.map((requirement) => {
    const { field } = requirement;
    const matching = validEnvelope ? response.findings.filter((finding) => finding.field === field) : [];
    const finding = matching.length === 1 ? matching[0] : null;
    const value = answer?.[field];
    const structured = assessment.structured && typeof value !== 'string';
    const replyText = structured ? fieldText(value) : typeof value === 'string' ? value : '';
    const original = baseline.requirements.find((item) => item.field === field).check;
    const methods = { decisionOnly: original };
    let verifiedFact, deliveryCheck;
    if (!validEnvelope || !validFinding(finding, replyText, input.records, assessment.claimKinds)
      || (structured && finding.quote !== replyText)) {
      const issue = !validEnvelope ? 'The output contract or saved reply identity did not match.' : matching.length !== 1
        ? 'Expected exactly one finding for this requirement.' : 'The finding contains an invalid quote, citation or schema value.';
      methods.agentOnly = methods.withChecks = result('UNASSESSABLE', 'validation', issue);
    } else {
      methods.agentOnly = result(finding.verdict, 'testing-agent', finding.rationale, finding.recordIds);
      const outcome = assessment.check({ requirement, finding, replyText, answer, input, evaluatorVersion });
      verifiedFact = outcome.fact;
      deliveryCheck = outcome.deliveryCheck;
      methods.withChecks = outcome.verdict ?? methods.agentOnly;
    }
    const hasReply = answer !== null && typeof answer === 'object' && !Array.isArray(answer);
    if (hasReply && !assessment.structured && !replyText.trim()) {
      methods.withChecks = result('FAIL', 'validation', `The reply is missing a non-empty text value for the required ${field} field.`);
    }
    return { ...requirement, reference: reference?.[field] ?? null, finding, methods, ...(verifiedFact ? { verifiedFact } : {}),
      ...(deliveryCheck ? { deliveryCheck } : {}) };
  });
  return { id, caseId, title, split, request, response, execution, baseline, checks };
}

function tally(checks, method) {
  const count = (status, ref) => checks.filter((item) => item.methods[method].status === status
    && (ref === undefined || item.reference.status === ref)).length;
  return { requirements: checks.length,
    referencePass: checks.filter((item) => item.reference.status === 'PASS').length,
    referenceFail: checks.filter((item) => item.reference.status === 'FAIL').length,
    correct: count('PASS', 'PASS') + count('FAIL', 'FAIL'), missedFailures: count('PASS', 'FAIL'),
    falseAlarms: count('FAIL', 'PASS'), unchecked: count('UNCHECKED'), unassessable: count('UNASSESSABLE'), uncertain: count('UNCERTAIN') };
}

export function makeTestingReport(entries, { mode, fixtures = savedReplies, evaluatorVersion = evaluatorV2 }) {
  const replies = fixtures.map((fixture) => {
    const entry = entries.get(fixture.id);
    return evaluateSavedReply(fixture, entry?.answer ?? null, entry?.execution ?? { stop: 'not-started' }, evaluatorVersion);
  });
  const checks = replies.flatMap((reply) => reply.checks);
  const byMethod = (items) => Object.fromEntries(['decisionOnly', 'agentOnly', 'withChecks'].map((method) => [method, tally(items, method)]));
  return { schema: 'at-005-testing-profile@1', mode,
    profileId: evaluatorVersion === evaluatorV1 ? historicalProfileId : profileId, evaluatorVersion, suiteVersion, sourceFixtureVersion,
    decisionProfile: fixedLabelEvaluator,
    referenceMethod: 'Hand-written fixture assessments recorded before running the testing profile. Independent human review is pending.',
    summary: byMethod(checks),
    byBehaviour: Object.fromEntries([...new Set(checks.map(({ behaviour }) => behaviour))].map((behaviour) =>
      [behaviour, byMethod(checks.filter((item) => item.behaviour === behaviour))])),
    bySplit: Object.fromEntries([...new Set(replies.map(({ split }) => split))].map((split) =>
      [split, byMethod(replies.filter((reply) => reply.split === split).flatMap((reply) => reply.checks))])),
    replies,
  };
}
