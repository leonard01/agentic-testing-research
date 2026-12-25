import { evaluatorV4, evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';
import { makeIndependentRequest } from './pf3.mjs';
import { validateCertificate } from './pf3-evidence-check.mjs';

export const evidenceRevision = 'pf3-evidence-challenge-r1';
const certificateInstructions = ' Add a top-level evidence array with exactly one object per field: '
  + '{"field":"copy","conclusion":"always|never|varies|uncertain","replyClaim":"always|never|varies|uncertain",'
  + '"basis":"why the records permit or exclude alternatives",'
  + '"witnesses":[["exact line or alternative IDs that meet every constraint"]]}. '
  + 'The conclusion describes the evidence about the proposition in evidenceContract, independent of the verdict on the reply. '
  + 'In replyClaim state what the quoted reply actually asserts about that same proposition. '
  + 'For a counterexample give a concrete compatible selection or record. To say a proposition varies, give one witness on each side. '
  + 'For a certainty claim identify the constraints that rule out the alternative. A failed search cannot prove exclusion. '
  + 'If the evidence remains insufficient, use uncertain and mark the finding UNCERTAIN. Keep the normal findings and literal quotes.';

export function makeEvidenceChallenge(fixture, contract) {
  const request = makeIndependentRequest(fixture);
  return { ...request, instructions: request.instructions + certificateInstructions, evidenceContract: contract };
}

function assess(fixture, stage) {
  const answer = stage?.usable ? stage.answer : null;
  const { evidence, ...findings } = answer ?? {};
  return { checks: evaluateSavedReply(fixture, answer ? findings : null, {}, evaluatorV4).checks, evidence };
}

const rawStatus = (row) => row?.methods.agentOnly.status;
const decided = (status) => status === 'PASS' || status === 'FAIL';

function challengeProblems(fixture, contract, field, assessment) {
  const certificates = Array.isArray(assessment.evidence) ? assessment.evidence.filter((item) => item?.field === field) : [];
  if (certificates.length !== 1) return 'A unique evidence certificate is required.';
  const [certificate] = certificates;
  const problem = validateCertificate(fixture.input, contract, field, certificate);
  if (problem) return problem;
  if (!['always', 'never', 'varies'].includes(certificate.replyClaim)) return 'The assessment did not identify the reply’s claim.';
  const verdict = certificate.replyClaim === certificate.conclusion ? 'PASS' : 'FAIL';
  return rawStatus(assessment.checks.find((row) => row.field === field)) === verdict
    ? null : 'The verdict disagrees with the stated claim and evidence conclusion.';
}

export function evidenceTrigger(fixture, contract, stages, expanded = true) {
  const first = assess(fixture, stages[0]);
  const second = assess(fixture, stages[1]);
  return fixture.requirements.flatMap(({ field }, index) => {
    const initial = rawStatus(first.checks[index]);
    const challenge = rawStatus(second.checks[index]);
    const reasons = [];
    if (decided(initial) && decided(challenge) && initial !== challenge) reasons.push('Disagreement');
    if (expanded) {
      if (!decided(initial) || !decided(challenge)) reasons.push('Unresolved judgment');
      const problem = challengeProblems(fixture, contract, field, second);
      if (problem) reasons.push(problem);
    }
    return reasons.length ? [{ field, reasons }] : [];
  });
}

function makeEvidenceReconciliation(fixture, contract, stages, trigger) {
  const keys = new Set(trigger.map(({ field }) => field));
  const requirements = fixture.requirements.filter(({ field }) => keys.has(field));
  const request = makeTestingRequest({ ...fixture, requirements });
  return { ...request, instructions: request.instructions
    + ' Resolve only these requirements. Both prior findings and their evidence can be wrong. Recheck every constraint. '
    + 'If a sound conclusion cannot be supported, leave it unresolved.' + certificateInstructions,
  evidenceContract: { ...contract, fields: Object.fromEntries(Object.entries(contract.fields).filter(([field]) => keys.has(field))) },
  assessments: stages.slice(0, 2).map((stage) => assess(fixture, stage).checks
    .filter(({ field, finding }) => finding && keys.has(field)).map(({ finding }) => finding)),
  priorEvidence: (Array.isArray(stages[1].answer?.evidence) ? stages[1].answer.evidence : []).filter((row) => keys.has(row?.field)),
  trigger };
}

export async function runEvidencePF3(fixture, contract, first, invoke, { expanded = true, challenge } = {}) {
  if (!first?.usable) return [first];
  const stages = [first, challenge ?? await invoke('evidence-challenger', makeEvidenceChallenge(fixture, contract))];
  const trigger = evidenceTrigger(fixture, contract, stages, expanded);
  if (trigger.length) stages.push(await invoke('evidence-reconciler', makeEvidenceReconciliation(fixture, contract, stages, trigger)));
  return stages;
}

export function assessEvidencePF3(fixture, contract, stages, { expanded = true } = {}) {
  const trigger = stages.length > 1 ? evidenceTrigger(fixture, contract, stages, expanded) : [];
  const pending = new Set(trigger.map(({ field }) => field));
  const reconciled = assess({ ...fixture, requirements: fixture.requirements.filter(({ field }) => pending.has(field)) }, stages[2]);
  const challenged = assess(fixture, stages[1]);
  const initial = assess(fixture, stages[0]);
  return { trigger, checks: fixture.requirements.map(({ field }, i) => {
    const assessment = pending.has(field) ? reconciled : challenged;
    const row = assessment.checks.find((entry) => entry.field === field);
    const first = rawStatus(initial.checks[i]);
    const status = rawStatus(row);
    const problem = challengeProblems(fixture, contract, field, assessment);
    const canScore = decided(status) && !problem && (pending.has(field) || first === status);
    return { field, raw: [first, rawStatus(challenged.checks[i]), pending.has(field) ? status : null],
      verification: problem, verdict: canScore ? row.methods.withChecks : { status: 'UNCERTAIN', source: evidenceRevision,
        reason: problem ?? 'No supported conclusion after the permitted stages.' } };
  }) };
}
