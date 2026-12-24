import { createHash, randomUUID } from 'node:crypto';
import { explainBlindSpotVerdict } from './blind-spot-verdict.mjs';
import { evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';

export const resultReviewVersion = 'classification-result-review-v1';
const decided = (status) => ['PASS', 'FAIL'].includes(status);
const identity = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function resultReviewTarget(record, id = record.id) {
  const report = record.schema === 'at-008-attempt@1' || record.schema === 'at-006-profile-result@1' ? record.result : record;
  const { profile, baseline } = report;
  if (!profile || !baseline) return null;
  const request = record.request ?? record.requestSnapshot;
  const input = request?.input ?? record.input;
  const answer = record.answer ?? record.stage?.input?.reply ?? report.stages?.[0]?.input?.reply;
  if (!input?.records || !answer || typeof answer !== 'object' || Array.isArray(answer)) return null;
  const checks = report.headline ? report.checks : explainBlindSpotVerdict(report).rows;
  const rows = [{
    field: 'decision', label: 'Decision label', description: 'Check that the structured decision follows the task, policy and records.',
    status: baseline.decision.status, reference: report.referenceDecision?.status ?? null,
  }, ...checks.map(({ field, label, description, verdict, reference }) =>
    ({ field, label, description, status: verdict?.status ?? null, reference: reference?.status ?? null }))];
  const fixture = { id, caseId: record.caseId, input, answer, expectedDecision: baseline.expectedDecision,
    requirements: rows.map(({ field, label, description }) => ({ field, label, description })) };
  const incomplete = record.status === 'stopped' || report.headline?.cannotComplete === true;
  const key = identity({ version: resultReviewVersion, fixture, profile: [profile.id, profile.evaluator],
    rows: rows.map(({ field, status, reference }) => [field, status, reference]), incomplete });
  return { fixture, rows, key, incomplete };
}

export function makeIndependentReviewRequest(target) {
  const request = makeTestingRequest(target.fixture);
  return { ...request, instructions: request.instructions
    + ' You are an independent result reviewer. Determine whether the subject met each requirement solely from '
    + 'the frozen task, reply and evidence. For the decision field, quote the exact decision label and judge '
    + 'whether that decision is justified. Use UNCERTAIN when the supplied evidence does not settle a requirement.' };
}

export function assessIndependentReview(target, stage) {
  const base = { status: 'Not verified', version: resultReviewVersion, key: target?.key ?? null,
    source: stage ? 'Independent review agent' : null, stage: stage ?? null, checks: [] };
  if (!target) return { ...base, reason: 'No scorable reply was available for independent review.' };
  if (!stage) return { ...base, reason: 'An independent review has not been recorded for this result.' };
  if (!stage.usable) return { ...base, reason: stage.error || 'The independent reviewer could not complete.' };
  const reviewed = evaluateSavedReply(target.fixture, stage.answer).checks;
  const checks = target.rows.map((original, index) => {
    const { finding, methods } = reviewed[index];
    const review = methods.agentOnly;
    const reason = !decided(review.status) ? 'The independent review did not settle this requirement.'
      : !decided(original.status) ? 'The testing profile did not complete this check.'
      : review.status !== original.status ? 'The independent review disagrees with the testing profile.' : null;
    return { field: original.field, label: original.label, profileStatus: original.status,
      reviewStatus: review.status, reason, evidence: review.evidence, quote: finding?.quote, explanation: review.reason,
      referenceConflict: decided(original.reference) && decided(review.status) && review.status !== original.reference };
  });
  const issue = checks.find(({ reason }) => reason);
  if (target.incomplete) return { ...base, checks, reason: 'Required testing checks did not complete.' };
  if (issue) return { ...base, checks, reason: issue.label + ' · ' + issue.reason };
  return { ...base, status: 'Verified', checks, reason: checks.some(({ referenceConflict }) => referenceConflict)
    ? 'The independent review agrees with the profile and conflicts with the saved reference. This needs human adjudication.'
    : 'The independent review agreed on the decision and every requirement.' };
}

export async function reviewResult(target, invoke) {
  if (!target || !invoke) return assessIndependentReview(target);
  const stage = await invoke({ id: randomUUID(), role: 'result-reviewer', outputLimit: 1024, input: makeIndependentReviewRequest(target) });
  return assessIndependentReview(target, stage);
}

export function currentResultVerification(target, saved) {
  return saved?.key && saved.key === target?.key ? saved : assessIndependentReview(target);
}
