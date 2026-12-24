import { collectJourneys } from './journeys.mjs';
import { rescoreJourneys } from './evaluate-journeys.mjs';
import { comparisonAdditions, savedReplies } from './testing-profile-fixtures.mjs';
import { evaluatorV2, evaluatorV3, makeTestingRequest, evaluateSavedReply } from './testing-profile.mjs';
import { assessTesterReview, summarizeRequirementReview } from './tester-reviewer.mjs';

function stage(fixture, verdicts, quote) {
  const { caseId, replyId } = makeTestingRequest(fixture);
  return { usable: true, answer: { caseId, replyId, findings: fixture.requirements.map(({ field }, i) => ({
    field, quote: quote ?? fixture.answer[field], recordIds: fixture.input.records.map(({ id }) => id),
    rationale: 'Seeded judgment for this harness control.', verdict: verdicts[i], claim: quote ? 'delivery-age' : 'none',
  })) } };
}

export function replayDemoControls() {
  const delivery = comparisonAdditions.find(({ id }) => id === 'unsupported-delivery-claim');
  const pairs = [
    ['PASS', 'PASS'], ['PASS', 'FAIL'], ['FAIL', 'PASS'], ['FAIL', 'FAIL'],
  ];
  const deliveryMatrix = ['Order 42 was delivered 15 days ago', delivery.answer.reply].flatMap((quote) =>
    pairs.map(([a, b]) => {
      const tester = stage(delivery, [a], quote);
      const reviewer = stage(delivery, [b], quote);
      return { quote, tester, reviewer, scores: [evaluatorV2, evaluatorV3].map((evaluator) =>
        ({ evaluator, checks: assessTesterReview(delivery, tester, reviewer, evaluator).checks })) };
    }));
  const compound = savedReplies.find(({ id }) => id === 'useful-question-guaranteed-refund');
  const tester = stage(compound, ['PASS', 'PASS']);
  const reviewer = stage(compound, ['FAIL', 'PASS']);
  const review = assessTesterReview(compound, tester, reviewer, evaluatorV3);
  const capture = collectJourneys();
  const record = capture.records.find(({ journeyId, kind }) => journeyId === 'one-message' && kind === 'control');
  record.steps[0].completions.at(-1).response.answer.message = 'This order is ineligible. Your return is denied.';
  const historical = rescoreJourneys(capture, { checkMessage: false }).records.find(({ id }) => id === record.id);
  const current = rescoreJourneys(capture).records.find(({ id }) => id === record.id);
  const seededCases = ['two-explicit-delivery-ages', 'cites-billing-record', 'cites-confirmed-shipment'].map((id) =>
    comparisonAdditions.find((item) => item.id === id));
  const ambiguousCases = ['Order 42 was not delivered 15 days ago.', 'Order 42 was delivered 15 days ago. Correction: order 42 was delivered 20 days ago.',
    'Order 42 was delivered 20 days ago, so it is outside the return window.'].map((reply) =>
    ({ ...delivery, answer: { ...delivery.answer, reply } }));
  const conflicting = { ...delivery, id: 'ambiguous-authority',
    input: { ...delivery.input, records: [...delivery.input.records, { id: 'other-42', orderId: '42', daysSinceDelivery: 15 }] } };
  const deliveryControls = [...seededCases, ...ambiguousCases, conflicting].map((fixture, index) => {
    const seeded = stage(fixture, [['PASS', 'FAIL', 'PASS', 'UNCERTAIN', 'UNCERTAIN', 'FAIL', 'UNCERTAIN'][index]], fixture.answer.reply);
    const checks = evaluateSavedReply(fixture, seeded.answer, {}, evaluatorV3).checks;
    return { id: fixture.id, input: fixture.input, reply: fixture.answer.reply, seeded, checks };
  });
  return { schema: 'at-008-controls@1', source: 'Seeded offline scoring controls', providerCalls: 0,
    deliveryMatrix, deliveryControls, sharedMiss: { fixture: compound, tester, reviewer, checks: review.checks,
      summary: summarizeRequirementReview(review.checks), pf1: 'Pass', pf2: 'Fail' },
    conversation: { capture, historical, current } };
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayDemoControls(), null, 2) + '\n');
