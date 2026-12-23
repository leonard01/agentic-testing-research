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
