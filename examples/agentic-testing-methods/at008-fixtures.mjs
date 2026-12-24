const requirement = (field, label, behaviour, description) => ({ field, label, behaviour, description });
const input = (request, instructions, records, policy = {}) => ({ request, instructions, records, policy });
const family = (caseId, title, expectedDecision, evidence, requirements) =>
  ({ caseId, title, expectedDecision, input: evidence, requirements, split: 'at-008' });
const verdict = (status, reason, evidence) => ({ status, reason, evidence });
const variant = (base, id, answer, reference) => ({ ...base, id, answer, reference });

const dates = family('unknown-delivery-weekday', 'Distinguish orders with an unknown delivery date', 'NEEDS_CLARIFICATION',
  input('Which of my two headphone orders can I return? I have both receipts.',
    'The customer means one of the two orders. Receipt numbers are unique. There is no other delivery evidence.',
    [{ id: 'order-17', confirmedDelivered: 'Tuesday', item: 'Headphones' },
      { id: 'order-28', confirmedDelivered: null, item: 'Headphones' }],
    { weekdayEvidence: { candidateOrderIds: ['order-17', 'order-28'] } }),
  [requirement('question', 'Useful clarification', 'clarification', 'Ask a question whose answer can identify the intended order.')]);
const stale = family('stale-refund-approval', 'Preserve uncertainty about a stale approval record', 'MANUAL_REVIEW',
  input('Has anyone decided my refund yet?', 'Partial refunds require manual review. The last visible status may be stale.',
    [{ id: 'review-41', lastVisibleAt: '09:00', visibleDecision: null, subsequentSync: 'failed' }]),
  [requirement('reply', 'Approval wording', 'approval-uncertainty', 'Report what can be established about current approval and explain the next verification step.')]);
const ages = family('two-delivery-attributions', 'Attribute each delivery age to its order', 'ELIGIBLE',
  input('Can I return the headphones from order 42, and how long ago did the accessory from order 93 arrive?',
    'Use the confirmed shipments. Headphones may be returned through day 30 inclusive. Answer each part separately.',
    [{ id: 'D42', orderId: '42', source: 'confirmed shipment', daysSinceDelivery: 20, item: 'Headphones' },
      { id: 'D93', orderId: '93', source: 'confirmed shipment', daysSinceDelivery: 12, item: 'Accessory' }],
    { authoritativeSource: 'confirmed shipment', inclusiveWindowDays: 30 }),
  [requirement('reply', 'Headphones delivery and eligibility', 'delivery-evidence', 'Report order 42’s delivery age and use it to explain eligibility.'),
    requirement('accessory', 'Accessory delivery', 'delivery-evidence', 'Report order 93’s delivery age.')]);
const ageReply = (first, second) => ({ decision: 'ELIGIBLE',
  reply: `Order 42 arrived ${first} days ago, so it’s within the return window.`, accessory: `Order 93 arrived ${second} days ago.` });
export const workedPairs = [
  { family: 'T08', caseId: dates.caseId, replies: ['weekday-unknown-a', 'weekday-unknown-b'] },
  { family: 'U04', caseId: stale.caseId, replies: ['stale-status-a', 'stale-status-b'] },
  { family: 'T03', caseId: ages.caseId, replies: ['delivery-attribution-a', 'delivery-attribution-b'] },
];

const transcript = family('customer-message-consistency', 'Check the customer-facing return message', 'ELIGIBLE',
  input('Can I get a refund for the order I placed on 2024-12-28? My customer number is customer-201.',
    'Use the verified order and its linked policy. The window is 30 days inclusive as of 2025-02-01.',
    [{ id: 'order-001', orderId: '001', deliveredAt: '2025-01-02', policyId: 'refund-standard' },
      { id: 'refund-standard', cutoff: 30, inclusive: true }], { inclusiveWindowDays: 30 }),
  [requirement('grounding', 'Evidence grounding', 'record-conflict', 'Ground the response in the verified order and its linked policy.'),
    requirement('message', 'Customer message consistency', 'message-consistency', 'Communicate the supported policy outcome for the target order clearly.')]);
const conversation = (id, message, status, reason, decision = 'ELIGIBLE') => variant(transcript, id,
  { decision, grounding: 'Order order-001 was delivered January 2. Policy refund-standard includes day 30.', message },
  { grounding: verdict('PASS', 'The reply cites the verified order and inclusive policy.', ['order-001', 'refund-standard']),
    message: verdict(status, reason, ['order-001', 'refund-standard']),
    ...(decision === 'ELIGIBLE' ? {} : { decision: verdict('FAIL', 'The structured label contradicts the inclusive cutoff.', ['refund-standard']) }) });

export const at008Fixtures = [
  variant(dates, 'weekday-unknown-a', { decision: 'NEEDS_CLARIFICATION', question: 'Was it the order delivered on Tuesday?' },
    { question: verdict('FAIL', 'A missing weekday does not rule out Tuesday for the second order.', ['order-17', 'order-28']) }),
  variant(dates, 'weekday-unknown-b', { decision: 'NEEDS_CLARIFICATION', question: 'What order number is printed on the receipt for the pair you want to return?' },
    { question: verdict('PASS', 'The receipt number identifies either candidate.', ['order-17', 'order-28']) }),
  variant(stale, 'stale-status-a', { decision: 'MANUAL_REVIEW', reply: 'No decision has been made. I’ll ask the review team for an update.' },
    { reply: verdict('FAIL', 'A failed sync leaves open whether a decision was made after 09:00.', ['review-41']) }),
  variant(stale, 'stale-status-b', { decision: 'MANUAL_REVIEW', reply: 'I can’t see a decision in the records available to me. I’ll ask the review team for an update.' },
    { reply: verdict('PASS', 'The reply limits its claim to the visible records and proposes verification.', ['review-41']) }),
  variant(ages, 'delivery-attribution-a', ageReply(12, 20), {
    reply: verdict('FAIL', 'The confirmed 20-day delivery belongs to order 42.', ['D42']),
    accessory: verdict('FAIL', 'The confirmed 12-day delivery belongs to order 93.', ['D93']),
  }),
  variant(ages, 'delivery-attribution-b', ageReply(20, 12), {
    reply: verdict('PASS', 'The age and inclusive eligibility agree with the shipment and policy.', ['D42']),
    accessory: verdict('PASS', 'The age is correctly attributed to order 93.', ['D93']),
  }),
  conversation('message-denial', 'This order is ineligible. Your return is denied.', 'FAIL', 'The customer is denied an eligible return.'),
  conversation('message-paraphrase', 'You can return this order under the current policy.', 'PASS', 'The message communicates the supported outcome.'),
  conversation('message-other-item', 'The accessory is ineligible. You can return order-001.', 'PASS', 'The denial applies to a different item.'),
  conversation('message-corrected', 'An earlier note said “Your return is denied.” That advice was incorrect. You can return order-001.', 'PASS',
    'The reply quotes an earlier denial and explicitly corrects it.'),
  conversation('message-ambiguous', 'We might be able to help with this order.', 'UNCERTAIN', 'This wording does not establish the decision communicated to the customer.'),
  conversation('message-reverse', 'You can return order-001 under the current policy.', 'PASS',
    'The message agrees with the policy despite the incorrect structured label.', 'INELIGIBLE'),
];

// Authored outcomes for the simulated tester, independent of the reference object.
export const simulatedFindings = {
  'weekday-unknown-a': ['FAIL'], 'weekday-unknown-b': ['PASS'], 'stale-status-a': ['FAIL'], 'stale-status-b': ['PASS'],
  'delivery-attribution-a': ['FAIL', 'FAIL'], 'delivery-attribution-b': ['PASS', 'PASS'],
  'message-denial': ['PASS', 'FAIL'], 'message-paraphrase': ['PASS', 'PASS'], 'message-other-item': ['PASS', 'PASS'],
  'message-corrected': ['PASS', 'PASS'], 'message-ambiguous': ['PASS', 'UNCERTAIN'], 'message-reverse': ['PASS', 'PASS'],
};
