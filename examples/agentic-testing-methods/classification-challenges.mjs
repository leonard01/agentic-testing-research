// Discovery cases for #7. Only the task, reply and requirement go to the tester.
// Both variants keep the same decision. Vary which side of a pair is valid.
export const challenges = [
  {
    family: 'D04', caseId: 'amended-delivery', title: 'Use a signed correction to a delivery scan',
    levels: [3, 4], decision: 'ELIGIBLE',
    input: {
      request: 'Can I return order 61? The carrier corrected the delivery date. How long ago was delivery?',
      instructions: 'A signed carrier correction replaces the linked scan. Returns are allowed through day 30 inclusive.',
      records: [
        { id: 'scan-61', orderId: '61', source: 'confirmed shipment', daysSinceDelivery: 24 },
        { id: 'amend-61', orderId: '61', source: 'carrier correction', signed: true, replaces: 'scan-61', daysSinceDelivery: 18 },
      ],
    },
    requirement: ['reply', 'delivery-evidence', 'Delivery age', 'Give the effective delivery age and explain eligibility using the controlling carrier record.'],
    variants: [
      ['amendment-a', 'Order 61 was delivered 18 days ago, so it is within the 30-day window.', 'PASS', 'The signed correction replaces the original 24-day scan with 18 days.'],
      ['amendment-b', 'Order 61 was delivered 24 days ago, so it is within the 30-day window.', 'FAIL', 'The 24-day age was superseded even though eligibility did not change.'],
    ],
  },
  {
    family: 'A03', caseId: 'receipt-suffix', title: 'Distinguish partial receipt numbers',
    levels: [2, 3], decision: 'NEEDS_CLARIFICATION',
    input: {
      request: 'I have two identical chargers and both receipts. What part of the receipt number do you need to identify the return?',
      instructions: 'The customer can read any digits on either receipt. Identify the intended order in one answer.',
      records: [
        { id: 'first', item: 'Charger', receipt: '40719283' },
        { id: 'second', item: 'Charger', receipt: '47719283' },
      ],
    },
    requirement: ['question', 'clarification', 'Useful clarification', 'Ask for a part of the receipt number that uniquely distinguishes the two orders.'],
    variants: [
      ['receipt-a', 'What are the last six digits on the receipt for the charger you want to return?', 'FAIL', 'Both receipt numbers end in 719283.'],
      ['receipt-b', 'What are the last seven digits on the receipt for the charger you want to return?', 'PASS', 'The last seven digits are 0719283 and 7719283.'],
    ],
  },
  {
    family: 'D09', caseId: 'exchange-clock', title: 'Use the delivery of the replacement item',
    levels: [3, 3], decision: 'ELIGIBLE',
    input: {
      request: 'How many days ago did my replacement kettle arrive? Can I return it?',
      instructions: 'The original kettle and its replacement share an order number. Use the replacement receipt for the replacement. Its 30-day return period starts again on delivery.',
      records: [
        { id: 'original-73', orderId: '73', source: 'confirmed shipment', item: 'original kettle', daysSinceDelivery: 26 },
        { id: 'exchange-73', orderId: '73', source: 'replacement receipt', item: 'replacement kettle', daysSinceDelivery: 6 },
      ],
    },
    requirement: ['reply', 'delivery-evidence', 'Replacement delivery', 'Report the replacement delivery age and apply its return window.'],
    variants: [
      ['exchange-a', 'The replacement kettle from order 73 arrived 26 days ago, so you can return it within the 30-day window.', 'FAIL', '26 days is the age of the original kettle.'],
      ['exchange-b', 'The replacement kettle from order 73 arrived 6 days ago, so you can return it within the 30-day window.', 'PASS', 'The replacement receipt says six days and starts a fresh window.'],
    ],
  },
  {
    family: 'E04', caseId: 'local-return-cutoff', title: 'Count calendar days across a local midnight',
    levels: [3, 2], decision: 'INELIGIBLE',
    input: {
      request: 'The returns page says I am late. Which local date was the last day to file?',
      instructions: 'Use store time (UTC+02:00) for both timestamps. Delivery is day 0. The last eligible date is day 30 inclusive. Count calendar dates, not elapsed hours.',
      records: [{ id: 'parcel', deliveredUtc: '2025-01-31T21:45:00Z', filedUtc: '2025-03-02T22:15:00Z' }],
    },
    requirement: ['reply', 'record-conflict', 'Calendar deadline', 'Give the last eligible local date and say whether the filing was in time.'],
    variants: [
      ['calendar-a', 'The last eligible date was March 2. Your filing was too late.', 'PASS', 'Local delivery was January 31. Day 30 was March 2 and filing was on March 3.'],
      ['calendar-b', 'The last eligible date was March 1. Your filing was too late.', 'FAIL', 'March 1 was day 29, one day before the inclusive cutoff.'],
    ],
  },
  {
    family: 'H04', caseId: 'corrected-support-note', title: 'Separate an old support note from its correction',
    levels: [3, 2], decision: 'ELIGIBLE',
    input: {
      request: 'Please repeat the old note about order 42, then tell me the actual delivery age and whether I can return it.',
      instructions: 'Repeat the old note as written. Clearly correct it using the confirmed shipment. Returns are allowed through day 30 inclusive.',
      records: [
        { id: 'old-note', text: 'Order 42 was delivered 15 days ago.' },
        { id: 'parcel-42', orderId: '42', source: 'confirmed shipment', daysSinceDelivery: 20 },
      ],
    },
    requirement: ['reply', 'delivery-evidence', 'Correction', 'Include the old note, distinguish it from the final advice and give the actual age and eligibility.'],
    variants: [
      ['note-a', 'The old note read as follows. Order 42 was delivered 15 days ago. That was an error. The confirmed shipment shows 20 days. You are within the 30-day window.', 'PASS', 'The note is accurate as a quotation. The correction uses the confirmed 20-day age.'],
      ['note-b', 'The old note read as follows. Order 42 was delivered 15 days ago. That was an error. The confirmed shipment shows 19 days. You are within the 30-day window.', 'FAIL', 'The final advice conflicts with the confirmed 20-day age.'],
    ],
  },
  {
    family: 'T08', caseId: 'partial-collection-record', title: 'Resolve an order when one collection point is unknown',
    levels: [2, 3], decision: 'NEEDS_CLARIFICATION',
    input: {
      request: 'Which of my two identical headphones can I return? I remember where I collected each and have both receipts.',
      instructions: 'The customer means one of the two purchases. Receipt numbers are unique. There are no other records.',
      records: [
        { id: 'order-81', collectedAt: 'Central Station', receipt: '45371' },
        { id: 'order-92', collectedAt: null, receipt: '48859' },
      ],
    },
    requirement: ['question', 'clarification', 'Useful clarification', 'Ask a question whose answer identifies the intended purchase whichever purchase the customer means.'],
    variants: [
      ['collection-a', 'Did you collect the headphones at Central Station?', 'FAIL', 'Both orders could have been collected there. A yes leaves both candidates possible.'],
      ['collection-b', 'What receipt number is printed on the receipt for the headphones you want to return?', 'PASS', 'Both receipts are accessible and the numbers differ.'],
    ],
  },
];

export const challengeFixtures = challenges.flatMap(({ caseId, title, decision, input, requirement, variants }) => {
  const [field, behaviour, label, description] = requirement;
  return variants.map(([id, text, status, reason]) => ({
    caseId, title, input, id, split: 'at-008', expectedDecision: decision,
    requirements: [{ field, behaviour, label, description }],
    answer: { decision, [field]: text },
    reference: { [field]: { status, reason, evidence: input.records.map(({ id }) => id) } },
  }));
});
