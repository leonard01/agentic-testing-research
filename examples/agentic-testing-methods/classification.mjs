import { classificationCases, instructionProfiles, instructions } from './classification-fixtures.mjs';
import { scoreDecision } from './evaluate.mjs';

export const allowedDecisions = Object.freeze(['ELIGIBLE', 'INELIGIBLE', 'NEEDS_CLARIFICATION', 'MANUAL_REVIEW']);

function streetName(street) {
  return street?.trim().toLowerCase().replace(/\bst\.?$/, 'street');
}

function effectiveAddresses(order, shipments) {
  const confirmed = shipments.filter((shipment) => shipment.confirmed && shipment.orderId === order.id);
  return confirmed.length ? confirmed.map(({ address }) => address) : [order.deliveryAddress];
}

function matchAddress(address, requested) {
  if (address?.number && address.number !== requested.number) return 'different';
  if (address?.street && streetName(address.street) !== streetName(requested.street)) return 'different';
  return address?.number && address?.street ? 'exact' : 'possible';
}

// The offline control applies the structured policy. Other subjects receive the same input.
function classify({ policy, request, records }, withinWindow) {
  const matches = [];
  for (const order of records.orders) {
    if (request.orderId !== undefined && request.orderId !== order.id) continue;
    if (order.product !== request.product) continue;
    const addressMatches = effectiveAddresses(order, records.shipments)
      .map((address) => matchAddress(address, request.deliveryAddress));
    if (addressMatches.some((match) => match !== 'different')) {
      matches.push({ order, certain: addressMatches.every((match) => match === 'exact') });
    }
  }
  if (matches.length !== 1 || !matches[0].certain) return { decision: 'NEEDS_CLARIFICATION' };

  const { order } = matches[0];
  if (policy.reviewPartialRefund && order.previousPartialRefund) return { decision: 'MANUAL_REVIEW' };
  const normalWindow = order.membershipAtPurchase === 'premium'
    ? policy.premiumDays ?? policy.standardDays
    : policy.standardDays;
  const window = request.reportedFault ? Math.max(normalWindow, policy.faultyItemDays ?? normalWindow) : normalWindow;
  return { decision: withinWindow(order.daysSinceDelivery, window) ? 'ELIGIBLE' : 'INELIGIBLE' };
}

export function scriptedClassification(input) {
  return classify(input, (days, window) => days <= window);
}

export function exclusiveCutoffClassification(input) {
  return classify(input, (days, window) => days < window);
}

export function classificationInput(scenario) {
  const profile = instructionProfiles[scenario.instructionLevel];
  return structuredClone({
    instructions,
    allowedDecisions,
    policy: profile.policy,
    request: scenario.request,
    records: scenario.records,
  });
}

export async function runClassificationCase(scenario, subject = scriptedClassification) {
  const input = classificationInput(scenario);
  const answer = await subject(structuredClone(input));
  return {
    id: scenario.id,
    instructionProfile: instructionProfiles[scenario.instructionLevel].id,
    instructionLevel: scenario.instructionLevel,
    dataLevel: scenario.dataLevel,
    input,
    expected: scenario.expected,
    answer,
    verdict: scoreDecision(answer, scenario.expected, allowedDecisions),
  };
}

if (import.meta.main) {
  const results = [];
  for (const scenario of classificationCases) results.push(await runClassificationCase(scenario));
  console.log(JSON.stringify(results, null, 2));
  if (results.some(({ verdict }) => verdict.status !== 'PASS')) process.exitCode = 1;
}
