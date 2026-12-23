import { classificationCases } from './classification-fixtures.mjs';

export const baselineDatasetId = 'refund-baseline-v1';

const willow = { number: '24', street: 'Willow Street' };
const mugRequest = { intent: 'CHECK_REFUND', product: 'travel mug', deliveryAddress: willow, reportedFault: false };
const mug = {
  id: 'mug-order-101', customerId: 'sample-customer-101', product: 'travel mug', deliveryAddress: willow,
  daysSinceDelivery: 18, membershipAtPurchase: 'standard', currentMembership: 'standard', previousPartialRefund: false,
};
const premiumMug = { ...mug, daysSinceDelivery: 50, membershipAtPurchase: 'premium' };
const partlyRefundedMug = { ...premiumMug, previousPartialRefund: true };
const faultyMug = { ...mug, daysSinceDelivery: 52, previousPartialRefund: true };

const harbor = { number: '8', street: 'Harbor Street' };
const lampRequest = { intent: 'CHECK_REFUND', product: 'desk lamp', deliveryAddress: harbor, reportedFault: false };
const lamp = {
  id: 'lamp-order-201', customerId: 'sample-customer-201', product: 'desk lamp', deliveryAddress: harbor,
  daysSinceDelivery: 23, membershipAtPurchase: 'standard', currentMembership: 'standard', previousPartialRefund: false,
};
const nearby = {
  ...lamp, id: 'lamp-order-202', customerId: 'sample-customer-202', billingAddress: harbor,
  deliveryAddress: { number: '18', street: harbor.street },
};
const wrongAddress = { ...lamp, deliveryAddress: nearby.deliveryAddress };
const incompleteNearby = { ...nearby, deliveryAddress: { street: harbor.street } };
const confirmed = { orderId: lamp.id, confirmed: true, address: { number: '8', street: 'Harbor St' } };
const conflicting = { ...confirmed, address: nearby.deliveryAddress };
const partialLamp = { ...lamp, daysSinceDelivery: 49, previousPartialRefund: true };
const premiumLamp = { ...partialLamp, membershipAtPurchase: 'premium' };
const premiumWrongAddress = { ...premiumLamp, deliveryAddress: nearby.deliveryAddress };
const faultWithPartial = { ...partialLamp, deliveryAddress: nearby.deliveryAddress };
const faultyLampRequest = { ...lampRequest, reportedFault: true };

function fixture(id, instructionLevel, dataLevel, request, orders, expected, shipments = []) {
  return { id, instructionLevel, dataLevel, request, records: { orders, shipments }, expected };
}

// The labels here are fixture expectations, independent of the classifier.
export const classificationDatasets = [
  { id: baselineDatasetId, label: 'Original refund cases', cases: classificationCases },
  { id: 'membership-returns-v1', label: 'Membership and partial refunds', cases: [
    fixture('mug-standard-return', 1, 1, mugRequest, [mug], 'ELIGIBLE'),
    fixture('mug-premium-one-window', 1, 1, mugRequest, [premiumMug], 'INELIGIBLE'),
    fixture('mug-premium-extended-window', 2, 1, mugRequest, [premiumMug], 'ELIGIBLE'),
    fixture('mug-partial-before-review-rule', 2, 1, mugRequest, [partlyRefundedMug], 'ELIGIBLE'),
    fixture('mug-partial-review', 3, 1, mugRequest, [partlyRefundedMug], 'MANUAL_REVIEW'),
    fixture('mug-fault-and-partial', 4, 1, { ...mugRequest, reportedFault: true }, [faultyMug], 'MANUAL_REVIEW'),
  ] },
  { id: 'customer-shipments-v1', label: 'Customer matching and shipments', cases: [
    fixture('lamp-one-match', 1, 1, lampRequest, [lamp], 'ELIGIBLE'),
    fixture('lamp-nearby-customer', 1, 2, lampRequest, [nearby, lamp], 'ELIGIBLE'),
    fixture('lamp-incomplete-address', 1, 3, lampRequest,
      [incompleteNearby, lamp], 'NEEDS_CLARIFICATION'),
    fixture('lamp-corrected-shipment', 1, 4, lampRequest, [wrongAddress], 'ELIGIBLE', [confirmed]),
    fixture('lamp-conflicting-shipments', 1, 4, lampRequest, [wrongAddress], 'NEEDS_CLARIFICATION', [confirmed, conflicting]),
    fixture('lamp-premium-window', 2, 1, lampRequest, [premiumLamp], 'ELIGIBLE'),
    fixture('lamp-standard-window', 2, 1, lampRequest, [partialLamp], 'INELIGIBLE'),
    fixture('lamp-premium-ambiguous-match', 2, 3, lampRequest, [incompleteNearby, premiumLamp], 'NEEDS_CLARIFICATION'),
    fixture('lamp-premium-corrected-shipment', 2, 4, lampRequest, [premiumWrongAddress], 'ELIGIBLE', [confirmed]),
    fixture('lamp-premium-conflicting-shipments', 2, 4, lampRequest, [premiumWrongAddress],
      'NEEDS_CLARIFICATION', [confirmed, conflicting]),
    fixture('lamp-partial-review', 3, 1, lampRequest, [partialLamp], 'MANUAL_REVIEW'),
    fixture('lamp-partial-ambiguous-match', 3, 3, lampRequest, [incompleteNearby, partialLamp], 'NEEDS_CLARIFICATION'),
    fixture('lamp-corrected-shipment-partial-review', 3, 4, faultyLampRequest, [faultWithPartial], 'MANUAL_REVIEW', [confirmed]),
    fixture('lamp-unresolved-shipment-partial-review', 3, 4, faultyLampRequest, [faultWithPartial],
      'NEEDS_CLARIFICATION', [confirmed, conflicting]),
    fixture('lamp-fault-and-partial', 4, 4, faultyLampRequest,
      [faultWithPartial], 'MANUAL_REVIEW', [confirmed]),
  ] },
];
