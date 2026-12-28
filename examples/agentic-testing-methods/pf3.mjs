import { calculationFormat, scanFormat, numericColumns, validCalculation, auditJudge, proposedCalculations } from './profile-calculation.mjs';
import { matchesAssessment } from './profile-policy.mjs';
import { simpleFormulaFormat } from './simple-formula.mjs';
import { evaluatorV4, evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';

export const pf3Id = 'independent-reconciliation-v1';
export const pf3Profile = {
  id: pf3Id, label: 'TP3 · Independent assessment and reconciliation',
  setup: pf3Id + '-r2', evaluator: evaluatorV4, calls: 3,
};

// Opt-in transfer of the TP4 calculator. Historical requests stay on revision 2.
export const calculationRevision = 3;
export const formulaRevision = 4;
export const simpleRevision = 5;
// Matched budget experiment. This setting is only for the TP3 independent
// role, never an instruction in the prompt or a budget for reconciliation.
export const tp3IndependentReasoningLimit = 16_384;
export const calculatedTP3 = Object.freeze({ ...pf3Profile, setup: pf3Id + '-r3-calculation' });
export const formulaTP3 = Object.freeze({ ...pf3Profile, setup: pf3Id + '-r4-formula' });
export const simpleTP3 = Object.freeze({ ...pf3Profile, setup: pf3Id + '-r5-simple' });
export function calculatorProfile(revision) {
  if (revision === simpleRevision) return simpleTP3;
  if (revision === formulaRevision) return formulaTP3;
  if (revision === calculationRevision) return calculatedTP3;
}
const calculationOptions = { scan: true, allowBare: true, nestedColumns: true };
const optionsFor = revision => revision === simpleRevision
  ? {simple:true,allowBare:true,nestedColumns:true} : calculationOptions;

// Keep the language, evaluator and reconciliation unchanged. The example
// illustrates composition over unrelated inputs and never supplies a case rule.
const formulaInstructions = [
  'Write "calculation" FIRST in the response object, then caseId, replyId and findings. Use null when no arithmetic is needed.',
  'For a material numerical claim your job is to write one executable formula. Delegate ALL arithmetic to the calculator. Do not enumerate values by hand, simulate iterations, or try to find the numerical answer yourself.',
  'Use {"field":"one affected requirement field","expression":EXPR} with EXPR replaced by the complete expression. Start with the expression for one item. Wrap it in map over the source items and apply the required aggregation. For independent alternatives, map again over their entire legal domain. Use scan only when a step depends on the preceding result.',
  'Example counting scores below each target: ["map","t",["data","R","targets"],["sum",["map","x",["data","R","scores"],["if",["<","x","t"],1,0]]]].',
  'Use actual source columns, including exact dotted names from nestedColumns. Derive bounds from the records. Check endpoints, units and every variable binding. Every map needs a variable, array and body. Every let needs a name, value and body. No empty arrays or placeholders anywhere.',
  'Mark every finding that depends on this calculation UNCERTAIN. State what the result measures and the condition that decides the finding. Assess unrelated findings normally. Never assume a claimed result is true.',
].join(' ');

const independent = ' Assess each requirement independently. Look for a counterexample to your conclusion. '
  + 'Check whether a missing or ambiguous record permits a different interpretation that changes the verdict.';
const clarification = ' For a clarification intended to identify one candidate, test each permitted customer answer. '
  + 'List which candidates remain possible for that answer. A missing fact is compatible with every value allowed '
  + 'by the evidence. A question fails to distinguish the candidates if a truthful answer still fits more than one. '
  + 'In the rationale give a concrete ambiguous answer, or explain why each answer isolates one candidate.';
const clarify = (requirements, revision) => revision >= 2 && requirements.some(r => r.behaviour === 'clarification')
  ? clarification : '';
const reconcile = ' Resolve only the disputed requirements listed here. Treat the two assessments as fallible evidence. '
  + 'Use the original records and reply to justify each resolution. Return UNCERTAIN if the dispute remains unresolved.';

// The revision covers both routes, including the conditional prompt when there was no dispute.
export function pf3Instructions(fixture) {
  const { instructions } = makeTestingRequest(fixture);
  const extra = clarify(fixture.requirements, 2);
  return [instructions, instructions + independent + extra, instructions + reconcile + extra];
}

export function makeIndependentRequest(fixture, revision = 2) {
  const request = makeTestingRequest(fixture);
  const blind = { ...request, instructions: request.instructions + independent + clarify(fixture.requirements, revision) };
  if (!calculatorProfile(revision)) return blind;
  const columns = numericColumns(request.task.records);
  if (revision === simpleRevision) return { ...blind, ...(columns.length ? { nestedColumns: columns } : {}),
    instructions: blind.instructions + ' ' + simpleFormulaFormat };
  return { ...blind, ...(columns.length ? { nestedColumns: columns } : {}),
    instructions: blind.instructions + (revision === formulaRevision ? ' ' + formulaInstructions + ' '
      : ' Include an additional top-level "calculation" beside findings. Use null if no arithmetic is needed. '
      + 'For a material numerical claim supply {"field":"one affected requirement field","expression":[...]}. '
      + 'Compute independently from the original records. Test the full scope of the claim, including all permissible alternatives. '
      + 'Mark EVERY finding that depends on the pending calculation UNCERTAIN, even when several depend on the same expression. '
      + 'Give the meaning of the result and the decision condition in the rationale. Do not use an asserted result as evidence. '
      + 'For nested properties use the exact dotted column names listed in nestedColumns with data. ')
      + calculationFormat.replaceAll('UNRESOLVED', 'UNCERTAIN') + scanFormat };
}

const assess = (fixture, stage, evaluator = evaluatorV4) =>
  evaluateSavedReply(fixture, stage?.usable ? stage.answer : null, {}, evaluator);
const raw = row => row.methods.agentOnly;
const valid = rows => rows.length > 0 && rows.every(row => raw(row).status !== 'UNASSESSABLE');
const decided = status => status === 'PASS' || status === 'FAIL';

function comparison(fixture, stages, evaluator, revision) {
  let second = stages[1];
  if (calculatorProfile(revision) && second?.usable) {
    const { calculation, ...answer } = second.answer ?? {};
    // Validate the extra property separately. Keep the raw answer in the audit.
    second = validCalculation(fixture, calculation, optionsFor(revision)) ? { ...second, answer } : null;
  }
  const a = assess(fixture, stages[0], evaluator).checks;
  const b = assess(fixture, second, evaluator).checks;
  const usable = valid(a) && valid(b);
  const disputes = usable ? fixture.requirements.filter((_, i) => raw(a[i]).status !== raw(b[i]).status) : [];
  return { a, b, usable, disputes };
}

// A matched trial must check both formulas, even when agreement means
// there is no reconciliation input. This diagnostic never changes a finding.
export function independentCalculation(fixture,stages,revision){
  if(!calculatorProfile(revision))return;
  const {usable}=comparison(fixture,stages,fixture.assessment?.evaluator??evaluatorV4,revision);
  if(usable)return proposedCalculations(makeTestingRequest(fixture),[stages[1]],optionsFor(revision))[0];
}

export function makeReconciliationRequest(fixture, stages, revision = 2) {
  const { a, b, disputes } = comparison(fixture, stages, fixture.assessment?.evaluator ?? evaluatorV4, revision);
  if (!disputes.length) return null;
  const request = makeTestingRequest({ ...fixture, requirements: disputes });
  const fields = new Set(disputes.map(r => r.field));
  const input = { ...request, instructions: request.instructions + reconcile + clarify(disputes, revision),
    assessments: [a, b].map(rows => rows.filter(row => fields.has(row.field)).map(row => row.finding)) };
  return calculatorProfile(revision) ? auditJudge(input, [stages[1]], optionsFor(revision)) : input;
}

export function compatiblePF3(fixture, stages, revision = 2) {
  const [first, second, third] = stages;
  if (stages.length > 3 || first?.role !== 'tester' || !matchesAssessment(first, makeTestingRequest(fixture))) return false;
  if (!second) return !valid(assess(fixture, first).checks);
  if (!valid(assess(fixture, first).checks) || second.role !== 'independent'
      || !matchesAssessment(second, makeIndependentRequest(fixture, revision))) return false;
  const request = makeReconciliationRequest(fixture, stages, revision);
  return request ? third?.role === 'reconciler' && matchesAssessment(third, request) : !third;
}

// Each invocation receives only its own input. Neither the reference nor a previous
// assessment enters the second conversation. Never send agreements to reconciliation.
export async function runPF3(fixture, first, invoke, revision = 2) {
  const stages = [first];
  if (!valid(assess(fixture, first).checks)) return stages;
  stages.push(await invoke('independent', makeIndependentRequest(fixture, revision)));
  const request = makeReconciliationRequest(fixture, stages, revision);
  if (request) stages.push(await invoke('reconciler', request));
  return stages;
}

export function assessPF3(fixture, stages, evaluator = evaluatorV4, revision = 2) {
  const { a, b, usable, disputes } = comparison(fixture, stages, evaluator, revision);
  const resolved = disputes.length ? assess({ ...fixture, requirements: disputes }, stages[2], evaluator).checks : [];
  const checks = a.map((initial, i) => {
    const dispute = resolved.find(row => row.field === initial.field);
    const chosen = dispute ?? initial;
    const independent = [raw(initial), raw(b[i])];
    const complete = usable && decided(raw(chosen).status);
    // An incomplete pair, invalid resolution or abstention cannot be rescued by a fact check.
    const verdict = complete ? chosen.methods.withChecks : {
      status: usable && raw(chosen).status === 'UNCERTAIN' ? 'UNCERTAIN' : 'UNASSESSABLE',
      source: 'pf3', reason: !usable ? 'Two valid independent assessments are required.'
        : 'No conclusive judgment for this requirement after the permitted round.',
    };
    return { ...chosen, independent, disagreement: Boolean(dispute), review: dispute ? raw(dispute) : null,
      methods: { ...chosen.methods, withChecks: verdict }, verdict };
  });
  return { checks, disputedFields: disputes.map(r => r.field) };
}

export function pf3Cost(stages) {
  const totals = list => {
    const sum = read => list.every(s => Number.isFinite(read(s))) ? list.reduce((n, s) => n + read(s), 0) : null;
    return { calls: sum(s => s.reused ? 1 : s.dispatched), tokens: sum(s => s.usage?.total), elapsedMs: sum(s => s.elapsedMs) };
  };
  return { standalone: totals(stages), beyondFirst: totals(stages.slice(1)),
    incremental: totals(stages.filter(s => !s.reused)) };
}
