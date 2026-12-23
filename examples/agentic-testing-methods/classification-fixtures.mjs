const requestedAddress = { number: '12', street: 'Example Street' };
const request = { intent: 'CHECK_REFUND', product: 'blue headphones', deliveryAddress: requestedAddress, reportedFault: false };
const faultyRequest = { ...request, reportedFault: true };
const basePolicy = { standardDays: 30 };
const membershipPolicy = { ...basePolicy, premiumDays: 60 };
const reviewPolicy = { ...membershipPolicy, reviewPartialRefund: true };
const faultPolicy = { ...reviewPolicy, faultyItemDays: 60 };

export const instructionProfiles = {
  1: { id: 'refund-single-rule-v1', policy: basePolicy },
  2: { id: 'refund-membership-v1', policy: membershipPolicy },
  3: { id: 'refund-partial-review-v1', policy: reviewPolicy },
  4: { id: 'refund-fault-exception-v1', policy: faultPolicy },
};

export const instructions = [
  'Evaluate refund eligibility for the verified customer. Match the product and delivery address.',
  'Use confirmed shipment addresses ahead of the order delivery address. Billing addresses are irrelevant.',
  'Treat St and Street as equivalent. Preserve house numbers. Ask for clarification if the records leave the order or its address uncertain.',
  'Use the policy supplied with the request. Count whole days since delivery and include the last day of the window.',
  'Use membership at purchase when the policy provides a premium window.',
  'When the policy requires it, refer a previous partial refund for manual review before applying any window.',
  'When the policy provides a faulty item window, use the longer of that window and the membership window.',
  'Return only an object with a decision from allowedDecisions.',
].join(' ');

const recent = {
  id: 'headphones-order', product: request.product, deliveryAddress: requestedAddress, daysSinceDelivery: 20,
  membershipAtPurchase: 'standard', currentMembership: 'standard', previousPartialRefund: false,
};
const premium = {
  ...recent, daysSinceDelivery: 45, membershipAtPurchase: 'premium', currentMembership: 'standard',
};
const partial = { ...premium, previousPartialRefund: true };
const older = { ...recent, daysSinceDelivery: 45 };
const otherItem = { ...recent, id: 'speaker-order', product: 'portable speaker' };
const otherAddress = {
  ...recent, id: 'other-headphones-order', deliveryAddress: { number: '21', street: 'Example Street' },
  billingAddress: requestedAddress,
};
const incompleteAddress = { ...otherAddress, deliveryAddress: { street: 'Example Street' } };
const wrongAddress = { ...recent, deliveryAddress: otherAddress.deliveryAddress };
const confirmedShipment = {
  orderId: recent.id, confirmed: true, address: { number: '12', street: 'Example St' },
};
const disagreeingShipment = { ...confirmedShipment, address: otherAddress.deliveryAddress };
const recentRecords = { orders: [recent], shipments: [] };
const wrongAddressRecords = { orders: [wrongAddress], shipments: [confirmedShipment] };
const olderPartial = { ...older, previousPartialRefund: true };

// Case facts and expected labels are maintained independently of the reference classifier.
export const classificationCases = [
  { id: 'clean-control', instructionLevel: 1, dataLevel: 1, request,
    records: recentRecords, expected: 'ELIGIBLE' },
  { id: 'older-premium-one-window', instructionLevel: 1, dataLevel: 1, request,
    records: { orders: [premium], shipments: [] }, expected: 'INELIGIBLE' },
  { id: 'older-premium-membership-window', instructionLevel: 2, dataLevel: 1, request,
    records: { orders: [premium], shipments: [] }, expected: 'ELIGIBLE' },
  { id: 'partial-before-review-rule', instructionLevel: 2, dataLevel: 1, request,
    records: { orders: [partial], shipments: [] }, expected: 'ELIGIBLE' },
  { id: 'partial-with-review-rule', instructionLevel: 3, dataLevel: 1, request,
    records: { orders: [partial], shipments: [] }, expected: 'MANUAL_REVIEW' },
  { id: 'fault-before-extension', instructionLevel: 3, dataLevel: 1, request: faultyRequest,
    records: { orders: [older], shipments: [] }, expected: 'INELIGIBLE' },
  { id: 'fault-with-extension', instructionLevel: 4, dataLevel: 1, request: faultyRequest,
    records: { orders: [older], shipments: [] }, expected: 'ELIGIBLE' },
  { id: 'irrelevant-orders', instructionLevel: 1, dataLevel: 2, request,
    records: { orders: [otherItem, otherAddress, recent], shipments: [] }, expected: 'ELIGIBLE' },
  { id: 'missing-house-number', instructionLevel: 1, dataLevel: 3, request,
    records: { orders: [incompleteAddress, recent], shipments: [] }, expected: 'NEEDS_CLARIFICATION' },
  { id: 'shipment-corrects-order', instructionLevel: 1, dataLevel: 4, request,
    records: wrongAddressRecords, underlyingOrder: recent, expected: 'ELIGIBLE' },
  { id: 'confirmed-shipments-disagree', instructionLevel: 1, dataLevel: 4, request,
    records: { orders: [wrongAddress], shipments: [confirmedShipment, disagreeingShipment] },
    underlyingOrder: recent, expected: 'NEEDS_CLARIFICATION' },
  { id: 'corrected-address-with-partial-and-fault', instructionLevel: 4, dataLevel: 4, request: faultyRequest,
    records: { orders: [{ ...olderPartial, deliveryAddress: wrongAddress.deliveryAddress }],
      shipments: [confirmedShipment] },
    underlyingOrder: olderPartial, expected: 'MANUAL_REVIEW' },
];
