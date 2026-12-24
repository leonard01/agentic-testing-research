import { compareCurrentRequest } from './request-comparison.mjs';
import { assessIndependentReview, makeIndependentReviewRequest, resultReviewTarget } from './result-verification.mjs';
import { calculateReviewEvidence } from './review-evidence.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import frozen from './review-calibration-fixture.json' with { type: 'json' };

const caseId = 'unknown-delivery-weekday';
const replyId = 'weekday-unknown-b';
const idFor = (number) => 'a7011a00-0000-4000-8000-' + String(number).padStart(12, '0');
export const calibrationRunId = idFor(5);
export const calibrationLink = '/?run=' + calibrationRunId;
export const calibrationRequestLink = '/request-results?' + new URLSearchParams({ case: caseId, reply: replyId, calibration: calibrationRunId });

// Independent fixture adjudication: either receipt number uniquely identifies its order.
// Both orders may have arrived Tuesday, so a weekday question would not establish the order.
export function calibrationRecords() {
  const { request, answer, ...original } = frozen;
  return ['PASS', 'FAIL', 'PASS', 'FAIL', 'PASS'].map((status, index) => {
    const result = structuredClone(original);
    const verdict = { status, reason: 'Seeded PF2 verdict for calibration.', source: 'scripted' };
    result.checks[0] = { ...result.checks[0], verdict, methods: { withChecks: verdict } };
    result.headline = { verdict: status === 'PASS' ? 'Pass' : 'Fail',
      assessment: status === 'PASS' ? 'Matches reviewed outcome' : 'False fail', cannotComplete: false, referenceStatus: 'PASS' };
    const id = idFor(index + 1);
    return { schema: 'at-008-attempt@1', id, caseId, replyId, request, answer,
      calibration: 'Alternating PF2 verdicts on a valid receipt-number question',
      result: { ...result, state: 'complete', source: 'Scripted calibration', stages: [], usage: [], dispatched: 0 } };
  });
}

export function calibrationResult(id) {
  if (!/^a7011a00-0000-4000-8000-00000000000[1-5]$/.test(id)) return null;
  const records = calibrationRecords();
  const record = records.find((item) => item.id === id);
  if (!record) return null;
  const target = resultReviewTarget(record);
  const input = makeIndependentReviewRequest(target);
  const stage = { id: id + '-blind', stop: 'scripted-response', usable: true, input, dispatched: 0,
    answer: { caseId: input.caseId, replyId: input.replyId,
      findings: input.requirements.map(({ field }) => ({ field, quote: input.reply[field], verdict: 'PASS',
        recordIds: input.task.records.map(({ id }) => id), claim: 'none',
        rationale: 'The orders are ambiguous and a receipt order number identifies either candidate.' })) } };
  const blind = assessIndependentReview(target, stage);
  const failures = records.filter(({ result }) => result.headline.verdict === 'Fail').map(({ id }) => id);
  const issues = failures.map((id) => ({ id, replyId, kind: 'False fail', field: 'Useful clarification',
    note: 'Either receipt number uniquely identifies its order.', resolution: null }));
  const history = records.slice(0, records.indexOf(record)).map((entry) => resultReviewTarget(entry));
  const evidence = calculateReviewEvidence(target, blind, history, issues.filter((issue) =>
    [record.id, ...history.map(({ id }) => id)].includes(issue.id)));
  const verification = { ...blind, source: 'Scripted calibration', analysis: { version: 'classification-review-evidence-v1',
    status: 'Scripted calibration', attempts: [], evidence,
    recommendation: 'Compare the PF2 findings to locate the disagreement. Repeat with the same configuration to check whether it recurs. '
      + 'Try asking for the number of an unrelated purchase to see whether the test catches an unusable clarification.' } };
  const issueView = { issues: evidence.issues.map(({ kind, id, ...issue }) => ({ ...issue, assessment: kind,
    reviewLink: calibrationRequestLink.replace(calibrationRunId, id) })), fields: [] };
  return { ...record, result: { ...record.result, verification, issueView } };
}

export function calibrationComparison(id) {
  const record = calibrationResult(id);
  if (!record) return null;
  const comparison = compareCurrentRequest(caseId, replyId, null, []);
  return { ...comparison, request: record.request, calibration: record.calibration,
    reply: { ...comparison.reply, answer: record.answer, source: 'Scripted calibration' },
    results: comparison.results.map((result) => result.profile.id === testerReviewerId ? record.result : result) };
}

export function calibrationRun(record) {
  const { result } = record;
  return { ...record, ...result, schema: 'at-005-case-run@1', mode: 'saved', status: 'complete',
    title: record.request.title, input: record.request.input, comparisonLink: calibrationRequestLink.replace(calibrationRunId, record.id) };
}
