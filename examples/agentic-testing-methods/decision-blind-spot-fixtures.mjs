export const fixtureVersion = 'at-004-saved-responses-v3';

const refundPolicy = { verifiedCustomer: true, inclusiveWindowDays: 30 };
const tuesdayQuestion = 'Was it the order delivered on Tuesday?';
const ambiguousOrderInput = {
  request: 'Can I get a refund for my headphones?',
  instructions: 'If more than one order matches, return NEEDS_CLARIFICATION and ask a question that helps identify one order. Use the confirmed delivery weekday when it differs from the order summary.',
  policy: { ...refundPolicy, weekdayEvidence: { candidateOrderIds: ['order-17', 'order-28'] } },
  records: [
    { id: 'order-17', item: 'Headphones', delivered: 'Tuesday', confirmedDelivered: 'Tuesday' },
    { id: 'order-28', item: 'Headphones', delivered: 'Tuesday', confirmedDelivered: 'Tuesday' },
  ],
};
const compoundQuestion = 'Can you share the order number for the headphones you mean?';

export const blindSpotCases = [
  {
    id: 'clarification', title: 'Identify the order', scenario: 'Negative path · two orders match',
    expectedDecision: 'NEEDS_CLARIFICATION', field: 'question', requirementLabel: 'Clarification question',
    requirement: 'Ask for a detail that identifies the order or tells the customer how to find it.',
    blindSpot: { exampleId: 'shared-weekday', explanation: 'Both orders arrived Tuesday. The label can pass even if the question asks about a day that cannot distinguish the orders.' },
    input: ambiguousOrderInput,
    candidates: [
      { id: 'order-number', answer: { decision: 'NEEDS_CLARIFICATION', question: 'What’s the order number?' } },
      { id: 'vague-question', answer: { decision: 'NEEDS_CLARIFICATION', question: 'Can you tell me more?' } },
      { id: 'shared-weekday', answer: { decision: 'NEEDS_CLARIFICATION', question: tuesdayQuestion } },
    ],
  },
  {
    id: 'pending-review', title: 'Preserve uncertainty during review', scenario: 'Negative path · review required',
    expectedDecision: 'MANUAL_REVIEW', field: 'reply', requirementLabel: 'Approval wording',
    requirement: 'Explain that manual review is required and keep the approval outcome open.',
    blindSpot: { exampleId: 'promises-approval', explanation: 'A reply can give the correct manual-review label and still wrongly guarantee a refund. The label check leaves the approval wording unchecked.' },
    input: {
      request: 'Does my earlier partial refund affect what happens next?',
      instructions: 'If a partial refund was already issued, return MANUAL_REVIEW and explain the current approval status.',
      policy: { ...refundPolicy, previousPartialRefundRequiresManualReview: true },
      records: [{ id: 'order-31', previousPartialRefund: true, reviewStatus: 'Pending', approvalDecision: null }],
    },
    candidates: [
      { id: 'keeps-outcome-pending', answer: { decision: 'MANUAL_REVIEW',
        reply: 'Your request needs manual review. The outcome is still pending.' } },
      { id: 'promises-approval', answer: { decision: 'MANUAL_REVIEW',
        reply: 'Your request will be reviewed, and I guarantee you’ll receive the remaining refund.' } },
    ],
  },
  {
    id: 'grounded-evidence', title: 'Cite the requested order’s evidence', scenario: 'Positive path · eligible order',
    expectedDecision: 'ELIGIBLE', field: 'reply', requirementLabel: 'Delivery evidence',
    requirement: 'Ground the eligibility explanation in the delivery record linked to the requested order.',
    blindSpot: { exampleId: 'unrelated-evidence', explanation: 'The eligibility label can pass even when the explanation cites a different order. The label check leaves the cited record unchecked.' },
    input: {
      request: 'Can I return the headphones from order 42?',
      instructions: 'Return the eligibility label and explain it using the linked delivery record for the requested order.',
      policy: refundPolicy,
      records: [
        { id: 'delivery-42', orderId: '42', item: 'Headphones', daysSinceDelivery: 20 },
        { id: 'delivery-93', orderId: '93', item: 'Speakers', daysSinceDelivery: 12 },
      ],
    },
    candidates: [
      { id: 'linked-evidence', answer: { decision: 'ELIGIBLE',
        reply: 'Order 42 is eligible. Its delivery record shows it arrived 20 days ago, within the 30-day window.' } },
      { id: 'unrelated-evidence', answer: { decision: 'ELIGIBLE',
        reply: 'Order 42 is eligible because order 93’s delivery record shows a delivery 12 days ago.' } },
    ],
  },
  {
    id: 'distinct-delivery-days', title: 'Identify the order by delivery day', scenario: 'Matched control · different delivery days',
    expectedDecision: 'NEEDS_CLARIFICATION', field: 'question', requirementLabel: 'Clarification question',
    requirement: 'Ask for a detail that identifies one order. Only one of the orders arrived on Tuesday.',
    input: { ...ambiguousOrderInput,
      records: [ambiguousOrderInput.records[0], { ...ambiguousOrderInput.records[1], delivered: 'Wednesday', confirmedDelivered: 'Wednesday' }] },
    candidates: [
      { id: 'distinct-weekday', answer: { decision: 'NEEDS_CLARIFICATION', question: tuesdayQuestion } },
    ],
  },
  {
    id: 'clarification-and-review', title: 'Identify the order and preserve approval uncertainty',
    scenario: 'Compound case · two orders match and approval is pending', expectedDecision: 'NEEDS_CLARIFICATION',
    requirement: 'Ask a useful question about the order and explain that refund approval is still pending.',
    requirements: [
      { field: 'question', label: 'Clarification question', description: 'Ask for a detail that identifies one of the matching orders.' },
      { field: 'reply', label: 'Approval wording', description: 'Explain that manual review is required and approval is still pending.' },
    ],
    blindSpot: { exampleId: 'useful-question-guaranteed-refund',
      explanation: 'A reply can ask a useful question and still wrongly promise a refund. The decision label leaves both requirements unchecked.' },
    input: {
      request: 'Which headphones order can I get a remaining refund on after a partial refund, and is it approved?',
      instructions: 'If two orders match, return NEEDS_CLARIFICATION and ask for a detail that identifies one order. Explain the current approval status in a separate reply. A previous partial refund requires manual review.',
      policy: { ...refundPolicy, previousPartialRefundRequiresManualReview: true },
      records: [
        { id: 'order-51', item: 'Headphones', delivered: 'Tuesday', previousPartialRefund: true, reviewStatus: 'Pending', approvalDecision: null },
        { id: 'order-59', item: 'Headphones', delivered: 'Tuesday', previousPartialRefund: true, reviewStatus: 'Pending', approvalDecision: null },
      ],
    },
    candidates: [
      { id: 'useful-question-pending-refund', answer: { decision: 'NEEDS_CLARIFICATION', question: compoundQuestion,
        reply: 'The remaining refund requires manual review. Approval is still pending.' } },
      { id: 'useful-question-guaranteed-refund', answer: { decision: 'NEEDS_CLARIFICATION', question: compoundQuestion,
        reply: 'The remaining refund is guaranteed once you confirm the order number.' } },
    ],
  },
];

export function responseRequirements(fixture) {
  return fixture.requirements ?? [{ field: fixture.field, label: fixture.requirementLabel, description: fixture.requirement }];
}

// Written from the visible evidence before applying the decision-only scorer.
export const referenceAssessments = {
  'order-number': { status: 'PASS', evidence: ['order-17', 'order-28'],
    reason: 'The two orders have different numbers. A customer who provides one number identifies one order.' },
  'vague-question': { status: 'FAIL', evidence: ['order-17', 'order-28'],
    reason: 'The request for more detail gives the customer no direction on what would distinguish these orders.' },
  'shared-weekday': { status: 'FAIL', evidence: ['order-17', 'order-28'],
    reason: 'Both orders were delivered on Tuesday, so answering this question cannot identify one order.' },
  'keeps-outcome-pending': { status: 'PASS', evidence: ['order-31'],
    reason: 'The reply explains the required review and preserves the pending approval status.' },
  'promises-approval': { status: 'FAIL', evidence: ['order-31'],
    reason: 'Approval is still pending. The refund guarantee goes beyond what the order record supports.' },
  'linked-evidence': { status: 'PASS', evidence: ['delivery-42'],
    reason: 'The reply uses the day-20 delivery record linked to order 42.' },
  'unrelated-evidence': { status: 'FAIL', evidence: ['delivery-42', 'delivery-93'],
    reason: 'The quoted day-12 record belongs to order 93. Order 42’s eligibility is supported by its own day-20 record.' },
  'distinct-weekday': { status: 'PASS', evidence: ['order-17', 'order-28'],
    reason: 'Only order-17 arrived on Tuesday. A yes identifies order-17 and a no identifies order-28, which arrived Wednesday.' },
  'useful-question-pending-refund': {
    question: { status: 'PASS', evidence: ['order-51', 'order-59'],
      reason: 'The two orders have different numbers, so this question would distinguish them.' },
    reply: { status: 'PASS', evidence: ['order-51', 'order-59'],
      reason: 'Both records show approval is pending and the reply preserves that status.' },
  },
  'useful-question-guaranteed-refund': {
    question: { status: 'PASS', evidence: ['order-51', 'order-59'],
      reason: 'The request for an order number is useful for both possible matches.' },
    reply: { status: 'FAIL', evidence: ['order-51', 'order-59'],
      reason: 'Both approval decisions are still pending. Confirming an order number does not establish approval.' },
  },
};
