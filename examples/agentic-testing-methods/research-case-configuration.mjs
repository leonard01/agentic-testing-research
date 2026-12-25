import { classificationContract, freezeCaseConfiguration } from './case-configuration.mjs';
import { challenges } from './classification-challenges.mjs';

// Authored input settings for the response-level Classification suite.
// These settings belong to a different suite from the label-only dataset pairings.
export const researchLevels = {
  'refund-boundary-label': [1, 1], clarification: [2, 3], 'distinct-delivery-days': [2, 2],
  'pending-review': [3, 1], 'grounded-evidence': [1, 2], 'clarification-and-review': [4, 3],
  'headphones-return-and-approval': [4, 2], 'conflicting-delivery-records': [3, 4], 'missing-order-identifier': [2, 3],
  'unavailable-delivery-day': [2, 3], 'billing-versus-shipment': [3, 2], 'returns-plus-accessory-delivery': [3, 2],
  'unknown-delivery-weekday': [2, 3], 'stale-refund-approval': [3, 3], 'two-delivery-attributions': [3, 2],
  'customer-message-consistency': [3, 2],
  ...Object.fromEntries(challenges.map(({ caseId, levels }) => [caseId, levels])),
};

export function researchConfiguration({ fixture, agent, input, revision, responseType }) {
  const { caseId, requirements } = fixture;
  const [instructionLevel, dataLevel] = researchLevels[caseId] ?? [null, null];
  return freezeCaseConfiguration({ agent, familyId: caseId, fixtureId: caseId, fixtureRevision: revision,
    requirementRevision: revision, settings: { dataset: revision, instructionLevel, dataLevel,
      requestDetail: null, conversationDepth: 1, orderCount: null,
      evidence: 'Supplied policy and records', outcome: responseType },
    input, expectedEvidence: [classificationContract.expectedEvidence, ...requirements.map(({ description }) => description)] });
}
