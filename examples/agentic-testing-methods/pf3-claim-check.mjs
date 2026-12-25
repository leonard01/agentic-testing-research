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

// A separate evidence experiment uses the original prompts. Only the domain
// renderer knows how to derive the extra evidence from the original input.
export function runWithEvidence(fixture, first, invoke, derive) {
  const evidence = derive(fixture.input);
  return runPF3(fixture, first, (role, request) => invoke(role, { ...request, evidence }));
}
