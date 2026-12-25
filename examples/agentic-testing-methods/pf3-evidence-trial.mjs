import { evaluateSavedReply, evaluatorV4, makeTestingRequest } from './testing-profile.mjs';
import { assessTesterReview, makeReviewerRequest } from './tester-reviewer.mjs';
import { assessPF3, runPF3 } from './pf3.mjs';
import { assessEvidencePF3, evidenceTrigger, runEvidencePF3 } from './pf3-evidence-revision.mjs';
import { scoreTypedClaims } from './pf3-evidence-check.mjs';

export function summarizeTrial(fixture, stages) {
  const [first, reviewer] = stages.baselinePair;
  const initial = evaluateSavedReply(fixture, first?.usable ? first.answer : null, {}, evaluatorV4);
  const pf2 = assessTesterReview(fixture, first, reviewer, evaluatorV4);
  const pf3 = assessPF3(fixture, stages.frozenPF3);
  return fixture.requirements.map(({ field }, i) => ({
    field, expected: fixture.reference[field]?.status ?? null,
    PF1: initial.checks[i].methods.withChecks.status,
    PF2: pf2.checks[i].methods.withChecks.status,
    frozenPF3: pf3.checks[i].verdict.status,
    raw: { PF1: initial.checks[i].methods.agentOnly.status, PF2: pf2.checks[i].methods.agentOnly.status,
      frozenPF3: pf3.checks[i].independent.map(({ status }) => status) },
    reconciliation: pf3.disputedFields.includes(field),
  }));
}

export async function runFrozenTrial(fixture, invoke) {
  const first = await invoke('tester', makeTestingRequest(fixture));
  const baselinePair = [first];
  const valid = first.usable && evaluateSavedReply(fixture, first.answer, {}, evaluatorV4).checks
    .every(({ methods }) => methods.agentOnly.status !== 'UNASSESSABLE');
  if (valid) baselinePair.push(await invoke('reviewer', makeReviewerRequest(fixture, first.answer)));
  const frozenPF3 = await runPF3(fixture, first, invoke);
  return { baselinePair, frozenPF3 };
}

export async function runEvidenceComparison({ fixture, contract, typedClaims }, invoke, frozen) {
  const stages = frozen ?? await runFrozenTrial(fixture, invoke);
  const first = stages.baselinePair[0];
  const revised = await runEvidencePF3(fixture, contract, first, invoke);
  const trigger = (expanded) => evidenceTrigger(fixture, contract, revised, expanded).map(({ field }) => field);
  const ordinary = revised.length > 1 ? trigger(false) : [];
  const instructionOnly = ordinary.length && JSON.stringify(ordinary) !== JSON.stringify(trigger(true))
    ? await runEvidencePF3(fixture, contract, first, invoke, { expanded: false, challenge: revised[1] })
    : ordinary.length ? revised : revised.slice(0, 2);
  const improved = assessEvidencePF3(fixture, contract, revised);
  const instructions = assessEvidencePF3(fixture, contract, instructionOnly, { expanded: false });
  const deterministic = scoreTypedClaims(fixture.input, contract, typedClaims);
  const checks = summarizeTrial(fixture, stages).map((row, index) => ({
    ...row, instructionOnly: instructions.checks[index].verdict.status, revisedPF3: improved.checks[index].verdict.status,
    deterministic: deterministic[index].verdict, revisedRaw: improved.checks[index].raw,
    evidenceIssue: improved.checks[index].verification,
    customerConsequence: row.expected === 'PASS' ? 'A valid explanation can be rejected, causing unnecessary escalation.'
      : 'An unsupported customer-facing conclusion can be accepted.',
  }));
  return { ...stages, revised, instructionOnly, checks, deterministic, trigger: improved.trigger };
}
