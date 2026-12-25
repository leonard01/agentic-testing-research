import { isDeepStrictEqual } from 'node:util';
import { evaluatorV3, evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';

export const pf3Id = 'independent-reconciliation-v1';
export const pf3Profile = {
  id: pf3Id, label: 'PF3 · Independent assessment and reconciliation',
  setup: pf3Id, evaluator: evaluatorV3, calls: 3,
};

const independent = ' Assess each requirement independently. Look for a counterexample to your conclusion. '
  + 'Check whether a missing or ambiguous record permits a different interpretation that changes the verdict.';
const reconcile = ' Resolve only the disputed requirements listed here. Treat the two assessments as fallible evidence. '
  + 'Use the original records and reply to justify each resolution. Return UNCERTAIN if the dispute remains unresolved.';

// The revision covers both routes, including the conditional prompt when there was no dispute.
export function pf3Instructions(fixture) {
  const { instructions } = makeTestingRequest(fixture);
  return [instructions, instructions + independent, instructions + reconcile];
}

export function makeIndependentRequest(fixture) {
  const request = makeTestingRequest(fixture);
  return { ...request, instructions: request.instructions + independent };
}

const assess = (fixture, stage) => evaluateSavedReply(fixture, stage?.usable ? stage.answer : null, {}, evaluatorV3);
const raw = row => row.methods.agentOnly;
const valid = rows => rows.length > 0 && rows.every(row => raw(row).status !== 'UNASSESSABLE');
const decided = status => status === 'PASS' || status === 'FAIL';

function comparison(fixture, stages) {
  const [a, b] = [0, 1].map(i => assess(fixture, stages[i]).checks);
  const usable = valid(a) && valid(b);
  const disputes = usable ? fixture.requirements.filter((_, i) => raw(a[i]).status !== raw(b[i]).status) : [];
  return { a, b, usable, disputes };
}

export function makeReconciliationRequest(fixture, stages) {
  const { a, b, disputes } = comparison(fixture, stages);
  if (!disputes.length) return null;
  const request = makeTestingRequest({ ...fixture, requirements: disputes });
  const fields = new Set(disputes.map(r => r.field));
  return { ...request, instructions: request.instructions + reconcile,
    assessments: [a, b].map(rows => rows.filter(row => fields.has(row.field)).map(row => row.finding)) };
}

export function compatiblePF3(fixture, stages) {
  const [first, second, third] = stages;
  if (stages.length > 3 || first?.role !== 'tester' || !isDeepStrictEqual(first.input, makeTestingRequest(fixture))) return false;
  if (!second) return !valid(assess(fixture, first).checks);
  if (!valid(assess(fixture, first).checks) || second.role !== 'independent'
      || !isDeepStrictEqual(second.input, makeIndependentRequest(fixture))) return false;
  const request = makeReconciliationRequest(fixture, stages);
  return request ? third?.role === 'reconciler' && isDeepStrictEqual(third.input, request) : !third;
}

// Each invocation receives only its own input. Neither the reference nor a previous
// assessment enters the second conversation. Never send agreements to reconciliation.
export async function runPF3(fixture, first, invoke) {
  const stages = [first];
  if (!valid(assess(fixture, first).checks)) return stages;
  stages.push(await invoke('independent', makeIndependentRequest(fixture)));
  const request = makeReconciliationRequest(fixture, stages);
  if (request) stages.push(await invoke('reconciler', request));
  return stages;
}

export function assessPF3(fixture, stages) {
  const { a, b, usable, disputes } = comparison(fixture, stages);
  const resolved = disputes.length ? assess({ ...fixture, requirements: disputes }, stages[2]).checks : [];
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
