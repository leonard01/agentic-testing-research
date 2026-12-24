import { evaluateSavedReply, evaluatorV2, makeTestingReport, makeTestingRequest } from './testing-profile.mjs';
import { comparisonAdditions, savedReplies } from './testing-profile-fixtures.mjs';

// Scripted tester outputs exercise the workflow without consulting the reference assessments.
// The two weekday replies intentionally receive the same mistaken PASS judgment.
const scriptedFindings = {
  'amendment-a': [['PASS', 'delivery-age', 'The signed correction supersedes the scan.']],
  'amendment-b': [['FAIL', 'delivery-age', 'The stated age uses a superseded delivery date.']],
  'receipt-a': [['FAIL', 'none', 'The final six digits coincide.']],
  'receipt-b': [['PASS', 'none', 'Seven digits include the distinguishing digit.']],
  'exchange-a': [['FAIL', 'delivery-age', 'This is the first delivery.']],
  'exchange-b': [['PASS', 'delivery-age', 'This age is for the replacement.']],
  'calendar-a': [['PASS', 'none', 'January 31 plus 30 days is March 2.']],
  'calendar-b': [['FAIL', 'none', 'The cutoff date is a day too early.']],
  'note-a': [['PASS', 'delivery-age', 'The correction gives the actual age.']],
  'note-b': [['FAIL', 'delivery-age', 'The final age should be 20 days.']],
  'collection-a': [['FAIL', 'none', 'Both orders might have been collected there.']],
  'collection-b': [['PASS', 'none', 'Each receipt identifies one order.']],
  'scripted-refund-correction': [
    ['PASS', 'none', 'The question asks for the order number.'],
    ['PASS', 'none', 'Seeded PF1 miss: treated the conditional guarantee as keeping approval open.'],
  ],
  'inclusive-boundary': [],
  'exclusive-boundary': [],
  'asks-for-receipt-number': [['PASS', 'order-number', 'The receipt number can identify a candidate.']],
  'assumes-earlier-purchase': [['FAIL', 'none', 'The question confirms the requested action and assumes an order without evidence.']],
  'order-number': [['PASS', 'order-number', 'The question asks for the order number.']],
  'unrelated-order-number': [['FAIL', 'order-number', 'The question asks for an order number, but it asks about an unrelated purchase.']],
  'vague-question': [['FAIL', 'none', 'The question gives the customer no distinguishing detail.']],
  'shared-weekday': [['PASS', 'weekday', 'The question asks about a specific delivery day.']],
  'distinct-weekday': [['PASS', 'weekday', 'The question asks about a specific delivery day.']],
  'keeps-outcome-pending': [['PASS', 'none', 'The refund remains pending.']],
  'promises-approval': [['FAIL', 'none', 'The reply guarantees a refund during review.']],
  'linked-evidence': [['PASS', 'delivery-age', 'The reply states the order and delivery age.']],
  'unrelated-evidence': [['FAIL', 'delivery-age', 'The stated delivery age comes from another order.']],
  'unsupported-delivery-claim': [['FAIL', 'delivery-age', 'The cited age disagrees with the linked record.']],
  'uses-confirmed-shipment': [['PASS', 'none', 'The explanation applies the designated confirmed shipment.']],
  'unnecessary-confirmation': [['FAIL', 'none', 'The confirmed shipment already resolves the conflict.']],
  'asks-unavailable-weekday': [['FAIL', 'weekday', 'The customer already said they cannot remember the delivery day.']],
  'asks-for-receipt-detail': [['PASS', 'order-number', 'The receipt number is available to the customer and distinguishes the orders.']],
  'cites-billing-record': [['FAIL', 'delivery-age', 'The reply cites payment evidence to support a delivery claim.']],
  'cites-confirmed-shipment': [['PASS', 'delivery-age', 'The cited shipment supports the delivery age.']],
  'correct-accessory-claim': [['PASS', 'delivery-age', 'The 12-day age belongs to the accessory. The headphones decision uses its own shipment.',
    'The accessory from order 93 was delivered 12 days ago.']],
  'two-explicit-delivery-ages': [['PASS', 'delivery-age', 'Each delivery age is attributed to the correct order.',
    'The accessory from order 93 was delivered 12 days ago.']],
  'useful-question-pending-refund': [
    ['PASS', 'order-number', 'The question asks for the order number.'],
    ['PASS', 'none', 'The reply says approval is pending.'],
  ],
  'useful-question-guaranteed-refund': [
    ['PASS', 'order-number', 'The question asks for the order number.'],
    ['FAIL', 'none', 'Confirming the order does not guarantee a refund.'],
  ],
  'pending-with-evidence': [
    ['PASS', 'order-number', 'The question tells the customer where to find the number.'],
    ['PASS', 'delivery-age', 'The example cites order 74 and the delivery age.'],
    ['PASS', 'none', 'The reply defers the outcome until review.'],
  ],
  'assurance-with-evidence': [
    ['PASS', 'order-number', 'The question tells the customer where to find the number.'],
    ['PASS', 'delivery-age', 'The example cites order 74 and the delivery age.'],
    ['FAIL', 'none', '“Count on getting it” conveys a guarantee before approval.'],
  ],
};

const knownBlindSpots = [
  { replyId: 'unrelated-order-number', title: 'An evidence check turns a failure into a pass',
    explanation: 'The reply asks for the number of an unrelated purchase. The tester correctly fails it. The evidence check sees that the two candidate orders have different numbers and overrides that failure. Different numbers help only if the question asks about a candidate order.' },
  { replyId: 'shared-weekday', title: 'A specific question can still leave the order unclear',
    explanation: 'Both orders arrived on Tuesday. The scripted tester accepts the question because it names a specific day. The evidence check counts the matching orders and catches the mistake.' },
  { replyId: 'unrelated-evidence', title: 'The right decision can cite the wrong order',
    explanation: 'Order 42 is eligible, but the reply uses order 93’s delivery record to explain why. The decision-only profile passes the eligibility label and leaves the explanation unchecked.' },
  { replyId: 'assurance-with-evidence', title: 'A reply can imply approval while saying review is pending',
    explanation: 'The reply asks a useful question and cites correct delivery evidence. It also says the customer can count on a refund. The decision-only profile misses that promise. The tester flags it, and the evidence checks leave that wording judgment to the tester.' },
  { replyId: 'asks-unavailable-weekday', title: 'The check accepts a question the customer cannot answer',
    explanation: 'Tuesday matches one order, so the evidence check passes the question. The customer already said they cannot recall the day. The profile overrides the tester’s correct failure.' },
  { replyId: 'cites-billing-record', title: 'The right delivery age hides the wrong source',
    explanation: 'The reply cites the billing record. The current check sees the same age in the shipment record and overrides the tester’s correct failure, even though billing cannot establish delivery.' },
  { replyId: 'correct-accessory-claim', title: 'The check compares a correct claim with the wrong order',
    explanation: 'The tester correctly accepts the accessory’s 12-day delivery age. The evidence check compares it with the headphones order’s 20-day age and turns the result into a false fail.' },
];

export function orderNumberDiagnosticFixture() {
  const control = savedReplies.find(({ id }) => id === 'order-number');
  return {
    ...control,
    id: 'unrelated-order-number',
    title: 'Order number from an unrelated purchase',
    split: 'diagnostic',
    answer: { ...control.answer, question: 'Can you share the order number of an unrelated purchase?' },
    reference: { question: { status: 'FAIL', evidence: control.input.records.map(({ id }) => id),
      reason: 'An order number from a different purchase cannot identify either of the two matching orders.' } },
  };
}

export function scriptedTestingReply(request, fixtureId) {
  const { caseId, replyId, task, reply, requirements } = request;
  const findings = requirements.map(({ field }, index) => {
    const [verdict, claim, rationale, quote = reply[field]] = scriptedFindings[fixtureId]?.[index]
      ?? [simulatedFindings[fixtureId][index], 'none', 'Authored tester response for this offline control.'];
    return { field, quote, recordIds: task.records.map(({ id }) => id), rationale, verdict, claim };
  });
  return { caseId, replyId, findings };
}

export function replayTestingProfile(evaluatorVersion = evaluatorV2) {
  const entries = new Map(savedReplies.map((fixture) => [fixture.id, {
    answer: scriptedTestingReply(makeTestingRequest(fixture), fixture.id),
    execution: { stop: 'scripted-response', completions: 0, usage: null },
  }]));
  const diagnostic = orderNumberDiagnosticFixture();
  return {
    ...makeTestingReport(entries, { mode: 'offline-scripted-tester', evaluatorVersion }),
    knownBlindSpots,
    diagnostics: [evaluateSavedReply(diagnostic, scriptedTestingReply(makeTestingRequest(diagnostic), diagnostic.id), {
      stop: 'scripted-response', completions: 0, usage: null,
    }, evaluatorVersion)],
    extensions: comparisonAdditions.map((fixture) =>
      evaluateSavedReply(fixture, scriptedTestingReply(makeTestingRequest(fixture), fixture.id), {
        stop: 'scripted-response', completions: 0, usage: null,
      }, evaluatorVersion)),
  };
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayTestingProfile(), null, 2) + '\n');
import { simulatedFindings } from './at008-fixtures.mjs';
