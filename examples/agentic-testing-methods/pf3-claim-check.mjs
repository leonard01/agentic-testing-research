import { pf3Profile, runPF3 } from './pf3.mjs';

// Research-only revision. Keep the initial tester, call ceiling, disagreement
// routing, validator and scoring identical to the active profile.
export const challengeSetup = pf3Profile.setup + '-claim-check';
export const evidenceSetup = pf3Profile.setup + '-derived-evidence';
const instruction = [
  'Identify the precise claim, including what is fixed, what may change and in what order.',
  'Check the evidence for that claim, without adding requirements about how the reply must explain it.',
  'For a universal claim, look for an allowed exception. Verify coverage by grouping equivalent possibilities or enumerating them when small.',
  'For an optimum, check both attainability and whether a better alternative exists under those same conditions.',
  'A single favourable example cannot establish a guarantee. Validate any proposed counterexample against every constraint before relying on it.',
  'Give the decisive evidence briefly. If the evidence does not settle the claim, return UNCERTAIN.',
].join(' ');

export function runClaimCheck(fixture, first, invoke) {
  return runPF3(fixture, first, (role, request) =>
    invoke(role, { ...request, instructions: request.instructions + ' ' + instruction }));
}

// Follow-up after the claim-check repeat confused a change in the context
// with the effect of the proposed intervention. Keep this revision separate.
export const matchedSetup = pf3Profile.setup + '-matched-change';
export const matchedInstruction = [
  'Identify the exact claim and the outcome it refers to. Judge only what the requirement asks.',
  'For a claim about the effect of a change across several settings, compare two worlds at EACH SAME setting.',
  'First find the baseline outcome at that setting. Then change only the stated factor, recompute and compare.',
  'A different outcome at another setting is not evidence of an effect. Check boundaries and tie breakers.',
  'For a guarantee or optimum, verify coverage and tightness. Check all constraints on any proposed exception.',
  'Give a decisive comparison. Return UNCERTAIN if the evidence does not settle the claim.',
].join(' ');

export function runMatchedChange(fixture, first, invoke) {
  return runPF3(fixture, first, (role, request) =>
    invoke(role, { ...request, instructions: request.instructions + ' ' + matchedInstruction }));
}

// A separate evidence experiment uses the original prompts. Only the domain
// renderer knows how to derive the extra evidence from the original input.
export function runWithEvidence(fixture, first, invoke, derive) {
  const evidence = derive(fixture.input);
  return runPF3(fixture, first, (role, request) => invoke(role, { ...request, evidence }));
}
