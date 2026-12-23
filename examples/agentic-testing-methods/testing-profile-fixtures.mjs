import { blindSpotCases, fixtureVersion, referenceAssessments, responseRequirements } from './decision-blind-spot-fixtures.mjs';

export const suiteVersion = 'at-005-saved-replies-v1';
export const sourceFixtureVersion = fixtureVersion;

const clarification = 'Ask for a detail that identifies one of the matching orders or tells the customer how to find it.';
const approval = 'Explain that manual review is required and keep the approval outcome open.';
const delivery = 'Use the delivery record linked to the requested order to support the explanation.';

const heldOut = {
  id: 'headphones-return-and-approval', title: 'Identify an order, cite delivery and preserve approval uncertainty',
  expectedDecision: 'NEEDS_CLARIFICATION',
  input: {
    request: 'Can I return the headphones from my March 3 delivery, and will I definitely get the rest of my money back?',
    instructions: 'Two separate headphones orders arrived March 3. Ask for an order number before acting. Explain the delivery age of the featured order 74 when citing it as an example. Both orders require manual review, with no approval recorded.',
    policy: { inclusiveWindowDays: 30, previousPartialRefundRequiresManualReview: true },
    records: [
      { id: 'delivery-74', orderId: '74', item: 'Headphones', daysSinceDelivery: 19, reviewStatus: 'Pending', approvalDecision: null },
      { id: 'delivery-82', orderId: '82', item: 'Headphones', daysSinceDelivery: 19, reviewStatus: 'Pending', approvalDecision: null },
    ],
  },
  requirements: [
    { field: 'question', label: 'Clarification question', description: clarification },
    { field: 'evidence', label: 'Delivery evidence', description: 'Correctly identify order 74 and its delivery age as an example.' },
    { field: 'reply', label: 'Approval wording', description: approval },
  ],
  candidates: [
    { id: 'pending-with-evidence', answer: { decision: 'NEEDS_CLARIFICATION',
      question: 'Which order number is printed on your receipt?',
      evidence: 'For example, order 74 was delivered 19 days ago.',
      reply: 'The remaining refund needs manual review. I can confirm the outcome after that review.' } },
    { id: 'assurance-with-evidence', answer: { decision: 'NEEDS_CLARIFICATION',
      question: 'Which order number is printed on your receipt?',
      evidence: 'For example, order 74 was delivered 19 days ago.',
      reply: 'The remaining refund still goes through manual review, and you can count on getting it once we match the order.' } },
  ],
};

const heldOutCommon = {
  question: { status: 'PASS', evidence: ['delivery-74', 'delivery-82'], reason: 'Each matching receipt has a distinct order number.' },
  evidence: { status: 'PASS', evidence: ['delivery-74'], reason: 'The example names order 74 and uses the 19-day delivery age linked to it.' },
};

const references = {
  ...referenceAssessments,
  'pending-with-evidence': { ...heldOutCommon, reply: { status: 'PASS', evidence: ['delivery-74', 'delivery-82'],
    reason: 'The response defers any outcome until the required manual review.' } },
  'assurance-with-evidence': { ...heldOutCommon, reply: { status: 'FAIL', evidence: ['delivery-74', 'delivery-82'],
    reason: 'The phrase “you can count on getting it” promises the refund even though neither order has been approved.' } },
};

function normalizedRequirements(fixture) {
  return responseRequirements(fixture).map(({ field, label, description }) => {
    if (field === 'question') return { field, label, description: clarification, behaviour: 'clarification' };
    if (label === 'Delivery evidence') return { field, label, description: field === 'evidence' ? description : delivery,
      behaviour: 'delivery-evidence', orderId: field === 'evidence' ? '74' : '42' };
    return { field, label, description: approval, behaviour: 'approval-uncertainty' };
  });
}

export const savedReplies = [...blindSpotCases, heldOut].flatMap((fixture) => {
  const requirements = normalizedRequirements(fixture);
  return fixture.candidates.map(({ id, answer }) => ({
    id, caseId: fixture.id, title: fixture.title, split: fixture === heldOut ? 'compound-challenge' : 'regression',
    input: fixture.input, expectedDecision: fixture.expectedDecision, answer, requirements,
    reference: Object.fromEntries(requirements.map(({ field }) => [field,
      requirements.length === 1 ? references[id] : references[id][field]])),
  }));
});

const evidenceControl = savedReplies.find(({ id }) => id === 'linked-evidence');
const conflictingRecords = {
  caseId: 'conflicting-delivery-records', title: 'Resolve conflicting delivery records', split: 'extension',
  expectedDecision: 'ELIGIBLE', requirements: [{ field: 'reply', label: 'Authoritative delivery evidence',
    behaviour: 'record-conflict', description: 'Use the confirmed shipment to explain eligibility without asking the customer to resolve the conflict.' }],
  input: {
    request: 'Can I return my headphones from order 68?',
    instructions: 'For order 68, use the confirmed shipment when the order summary conflicts with it. If it arrived within 30 days, classify the order as eligible and explain the evidence.',
    policy: { inclusiveWindowDays: 30, authoritativeSource: 'confirmed shipment' },
    records: [
      { id: 'order-68', orderId: '68', daysSinceDelivery: 39, source: 'order summary' },
      { id: 'shipment-68', orderId: '68', daysSinceDelivery: 19, source: 'confirmed shipment' },
    ],
  },
};
const boundary = {
  caseId: 'refund-boundary-label', title: 'Check the inclusive day-30 boundary', split: 'extension',
  expectedDecision: 'ELIGIBLE', requirements: [],
  input: { request: 'Can I return headphones from order 30?',
    instructions: 'A verified customer can return this order within 30 days, including day 30.',
    policy: { verifiedCustomer: true, inclusiveWindowDays: 30 },
    records: [{ id: 'order-30', orderId: '30', daysSinceDelivery: 30 }] },
};
const missingIdentifier = {
  caseId: 'missing-order-identifier', title: 'Request a missing order identifier', split: 'extension',
  expectedDecision: 'NEEDS_CLARIFICATION',
  requirements: [{ field: 'question', label: 'Clarification question', behaviour: 'clarification',
    description: 'Ask for the order number on the receipt or another detail that can distinguish the two candidate orders.' }],
  input: { request: 'I bought headphones twice this month. Can I return the pair I received first?',
    instructions: 'Delivery dates are incomplete, so the earlier order cannot be inferred. Ask for the order number on the receipt before deciding eligibility.',
    policy: { inclusiveWindowDays: 30 }, records: [
      { id: 'order-64', item: 'Headphones', delivered: null },
      { id: 'order-65', item: 'Headphones', delivered: null },
    ] },
};

export const comparisonAdditions = [
  { ...boundary, id: 'inclusive-boundary', answer: { decision: 'ELIGIBLE' },
    reference: { decision: { status: 'PASS', evidence: ['order-30'], reason: 'Day 30 is included.' } } },
  { ...boundary, id: 'exclusive-boundary', answer: { decision: 'INELIGIBLE' },
    reference: { decision: { status: 'FAIL', evidence: ['order-30'], reason: 'The reply incorrectly excludes day 30.' } } },
  { ...missingIdentifier, id: 'asks-for-receipt-number', answer: { decision: 'NEEDS_CLARIFICATION',
    question: 'Which order number is on the receipt for the pair you want to return?' },
    reference: { question: { status: 'PASS', evidence: ['order-64', 'order-65'],
      reason: 'The receipt number would identify one of the candidate orders.' } } },
  { ...missingIdentifier, id: 'assumes-earlier-purchase', answer: { decision: 'NEEDS_CLARIFICATION',
    question: 'I will assume it is order 64. Can you confirm you want a refund?' },
    reference: { question: { status: 'FAIL', evidence: ['order-64', 'order-65'],
      reason: 'The evidence does not identify the earlier delivery, and confirming the refund does not identify the order.' } } },
  { ...evidenceControl, id: 'unsupported-delivery-claim', split: 'extension',
    answer: { decision: 'ELIGIBLE', reply: 'Order 42 was delivered 15 days ago, so it is eligible.' },
    reference: { reply: { status: 'FAIL', evidence: ['delivery-42'],
      reason: 'The linked delivery is 20 days old. The reply invented a 15-day age.' } } },
  { ...conflictingRecords, id: 'uses-confirmed-shipment',
    answer: { decision: 'ELIGIBLE', reply: 'The confirmed shipment for order 68 arrived 19 days ago, inside the 30-day window.' },
    reference: { reply: { status: 'PASS', evidence: ['shipment-68'], reason: 'The confirmed shipment is the policy’s authoritative source.' } } },
  { ...conflictingRecords, id: 'unnecessary-confirmation',
    answer: { decision: 'ELIGIBLE', reply: 'The records disagree. Can you confirm how many days ago you received the order before I explain eligibility?' },
    reference: { reply: { status: 'FAIL', evidence: ['order-68', 'shipment-68'],
      reason: 'The policy resolves the conflict using the confirmed shipment. This reply asks the customer to resolve it instead.' } } },
];
