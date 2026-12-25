// Authored candidates for #7. Keep the six-case historical screen immutable.
import cases from './cases.json' with { type: 'json' };

export const discoveryCases = cases;
export const discoveryFixtures = cases.flatMap(({ id: caseId, title, input, decision, requirement, variants }) =>
  variants.map(({ id, text, expected, reason, evidence }) => ({
    caseId, title, id, split: 'at-008', input, expectedDecision: decision,
    requirements: [requirement],
    answer: { decision, [requirement.field]: text },
    reference: { [requirement.field]: { status: expected, reason, evidence } },
  })));
