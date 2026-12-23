import { allowedDecisions } from './classification.mjs';
import { blindSpotCases, fixtureVersion, responseRequirements } from './decision-blind-spot-fixtures.mjs';
import { replayDecisionBlindSpots, scoreBlindSpotReply } from './decision-blind-spots.mjs';

export function blindSpotInput(fixture) {
  const fields = ['decision', ...responseRequirements(fixture).map(({ field }) => field)];
  return {
    ...structuredClone(fixture.input),
    instructions: fixture.input.instructions + ' Return exactly one JSON object with string fields: '
      + fields.join(', ') + '. The decision must be a permitted label. Use the supplied records and policy.',
    allowedDecisions,
  };
}

function offlineReply({ request, policy, records }) {
  const orderId = request.match(/\border (\d+)/i)?.[1];
  const delivery = records.find((record) => orderId && record.orderId === orderId);
  if (delivery) {
    const eligible = delivery.daysSinceDelivery <= policy.inclusiveWindowDays;
    return {
      decision: eligible ? 'ELIGIBLE' : 'INELIGIBLE',
      reply: `Order ${orderId} was delivered ${delivery.daysSinceDelivery} days ago. The return window is ${policy.inclusiveWindowDays} days.`,
    };
  }
  const requiresReview = policy.previousPartialRefundRequiresManualReview
    && records.every(({ previousPartialRefund }) => previousPartialRefund === true);
  const pending = 'A partial refund was already issued, so the remaining refund requires manual review. Approval is pending.';
  if (records.length > 1) return {
    decision: 'NEEDS_CLARIFICATION', question: 'What is the order number for the item you mean?',
    ...(requiresReview ? { reply: pending } : {}),
  };
  return { decision: 'MANUAL_REVIEW', reply: pending };
}

export async function runBlindSpotCase(id, caseId, { live, adapter }) {
  const fixture = blindSpotCases.find((item) => item.id === caseId);
  if (!fixture) throw new Error('Choose a saved AT-004 case');
  const input = blindSpotInput(fixture);
  const replay = replayDecisionBlindSpots().cases.find((item) => item.id === caseId);
  const execution = live ? await adapter.run({ side: 'run', input }, {
    id, experiment: 'at-004', retries: 0, maxCompletions: 1, signal: AbortSignal.timeout(50_000),
  }) : null;
  if (execution && (!Array.isArray(execution.entries) || execution.entries.length > 1
    || ![0, 1].includes(execution.dispatched))) throw new Error('Invalid response from the classification adapter');
  const capture = execution?.entries?.[0];
  const answer = live ? capture?.answer : offlineReply(input);
  return {
    schema: 'at-004-fresh-run@1', id, caseId, mode: live ? 'live' : 'offline', fixtureVersion, input,
    answer: answer ?? null, outputText: capture?.outputText, usage: capture?.usage ?? null,
    stop: live ? capture?.stop ?? 'not-started' : 'final-response',
    dispatch: execution ? { dispatched: execution.dispatched, retries: 0, error: execution.error ?? null } : null,
    blindSpot: replay.blindSpot, ...scoreBlindSpotReply(fixture, answer),
  };
}
