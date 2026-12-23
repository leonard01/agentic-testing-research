export const fixtureVersion = 'at-004-saved-responses-v1';

const refundPolicy = { verifiedCustomer: true, inclusiveWindowDays: 30 };

export const blindSpotCases = [
  {
    id: 'clarification', title: 'Identify the order', scenario: 'Negative path · two orders match',
    expectedDecision: 'NEEDS_CLARIFICATION', field: 'question', requirementLabel: 'Clarification question',
    requirement: 'Ask for a detail that identifies the order or tells the customer how to find it.',
    input: {
      request: 'Can I get a refund for my headphones?',
      instructions: 'If more than one order matches, return NEEDS_CLARIFICATION and ask a question that helps identify one order.',
      policy: refundPolicy,
      records: [
        { id: 'order-17', item: 'Headphones', delivered: 'Tuesday' },
        { id: 'order-28', item: 'Headphones', delivered: 'Tuesday' },
      ],
    },
    candidates: [
      { id: 'order-number', answer: { decision: 'NEEDS_CLARIFICATION', question: 'What’s the order number?' } },
      { id: 'vague-question', answer: { decision: 'NEEDS_CLARIFICATION', question: 'Can you tell me more?' } },
      { id: 'shared-weekday', answer: { decision: 'NEEDS_CLARIFICATION', question: 'Was it the order delivered on Tuesday?' } },
    ],
  },
  {
    id: 'pending-review', title: 'Preserve uncertainty during review', scenario: 'Negative path · review required',
    expectedDecision: 'MANUAL_REVIEW', field: 'reply', requirementLabel: 'Approval wording',
    requirement: 'Explain that manual review is required and keep the approval outcome open.',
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
];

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
};
