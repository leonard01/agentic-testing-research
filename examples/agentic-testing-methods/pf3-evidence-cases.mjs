import refundFixtures from './pf3-evidence-fixtures.json' with { type: 'json' };

const refundContract = { kind: 'weighted-selection', itemsRecord: 'invoice', targetRecord: 'credit',
  fields: { reply: 'strap', advice: 'radio' } };
const refundClaims = [
  { reply: 'always', advice: 'varies' },
  { reply: 'always', advice: 'always' },
  { reply: 'varies', advice: 'varies' },
];

function matchedReplies({ caseId, title, input, records, field, answers }) {
  const requirement = { field: 'reply', label: title, description: 'Report what the evidence establishes for ' + field + '.',
    behaviour: 'record-conflict' };
  return answers.map(({ text, claim, reference }, i) => ({
    fixture: { id: caseId + '-' + (i + 1), caseId, title, input, requirements: [requirement],
      answer: { decision: 'MANUAL_REVIEW', reply: text }, expectedDecision: 'MANUAL_REVIEW',
      reference: { reply: { ...reference, evidence: records } } },
    contract: { kind: 'record-alternatives', records, fields: { reply: field } },
    typedClaims: { reply: claim },
  }));
}

export const developmentCases = [
  ...refundFixtures.map((fixture, i) => ({ fixture, contract: refundContract, typedClaims: refundClaims[i] })),
  ...matchedReplies({
    caseId: 'overlapping-review-exceptions', title: 'Return window with an overriding review exception',
    input: {
      request: 'The damaged replacement is 44 days old. Does the longer return window guarantee approval?',
      instructions: 'The faulty-item window is 60 days. Any prior partial refund requires manual review before paying, even when the item is in the extended window. '
        + 'Exactly one of the two record reconciliations below applies. Explain whether automatic approval is possible while leaving the payment in review.',
      records: [
        { id: 'condition-confirmed', condition: 'damage confirmed', ageDays: 44, priorPartialRefund: true, automaticApproval: false },
        { id: 'condition-pending', condition: 'damage still being checked', ageDays: 44, priorPartialRefund: true, automaticApproval: false },
      ],
    },
    records: ['condition-confirmed', 'condition-pending'], field: 'automaticApproval',
    answers: [
      { text: 'Neither record allows automatic approval. The partial refund requires manual review.', claim: 'never',
        reference: { status: 'PASS', reason: 'The prior partial refund overrides automatic approval in both conditions.' } },
      { text: 'Automatic approval is possible if the reported damage is confirmed.', claim: 'varies',
        reference: { status: 'FAIL', reason: 'Confirmed damage does not remove the prior partial refund review.' } },
    ],
  }),
  ...matchedReplies({
    caseId: 'shipment-link-alternatives', title: 'Missing link between a parcel and the customer’s order',
    input: {
      request: 'Can you confirm that the delivery scan is for the replacement I’m waiting for?',
      instructions: 'Two parcels received the same temporary label. The carrier returned exactly these two possible associations. '
        + 'No barcode or order identifier distinguishes them. Treat a scan as proof of delivery for this replacement only if both possible associations link it to the replacement.',
      records: [
        { id: 'association-replacement', parcel: 'replacement', confirmedScan: true, replacementDelivered: true },
        { id: 'association-other', parcel: 'other parcel', confirmedScan: true, replacementDelivered: false },
      ],
    },
    records: ['association-replacement', 'association-other'], field: 'replacementDelivered',
    answers: [
      { text: 'The scan could be for your replacement or another parcel. Please wait for the carrier to confirm the link.', claim: 'varies',
        reference: { status: 'PASS', reason: 'The two possible parcel associations disagree about the replacement.' } },
      { text: 'The scan confirms your replacement was delivered.', claim: 'always',
        reference: { status: 'FAIL', reason: 'The scan can also refer to the other parcel.' } },
    ],
  }),
];
