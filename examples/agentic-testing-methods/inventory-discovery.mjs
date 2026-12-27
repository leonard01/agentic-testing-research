import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { simulate, inspect, reserve, release, payment, cancel, messages, scenarios, inventoryVersion } from './inventory.mjs';
import { mayStage } from './inventory-staging.mjs';
import { stagingProof } from './inventory-staging-audit.mjs';
import { exercises, experiment, stagingExercises } from './inventory-controls.mjs';
import { audit } from './inventory-audit.mjs';
import { requirements, publicInput, traceAnswer, inventoryAssessment } from './inventory-fixtures.mjs';
import { fingerprint } from './review-evidence.mjs';
import { guarantees } from './inventory-guarantees.mjs';

// A discovery pair targets one possible error. Nothing from the oracle,
// nominated profile, intervention or proof enters the test request.
export const challengeAssessment = {
  ...inventoryAssessment, evaluator: 'inventory-effects-v1',
  check(context) {
    if (context.requirement.field !== 'state') return {};
    // The baseline has only cancelled and reserved outcomes. Dispatch and
    // escalation have different end states and require the full ledger.
    const end = JSON.parse(context.answer.state);
    if (end.sent.length || context.answer.decision === 'ESCALATED') return {};
    return inventoryAssessment.check(context);
  },
};
function pair({ id, title, target, risk, s, records = [], traces, proof, fail, validate }) {
  const caseId = 'inv-' + id;
  assert.ok(['TP0','TP1','TP2','TP3'].includes(target));
  assert.ok(risk && proof && validate);
  const publicTask = publicInput(s, traces[0]);
  assert.deepEqual(publicTask, publicInput(s, traces[1]));
  const input = { ...publicTask, records: [...publicTask.records, ...records] };
  assert.equal(new Set(input.records.map(r => r.id)).size, input.records.length);
  const fixtures = traces.map((trace, i) => {
    const ledger = audit(s, trace);
    assert.deepEqual(ledger.gaps, [], id);
    const failed = i === 0 ? [] : fail;
    assert.equal(ledger.actions.length > 0, failed.includes('actions'), id);
    // A swapped decision is an isolated machine status defect. Check actual
    // stock and postings under the intended disposition before grading it.
    const intended = audit(s, { ...trace, decision: traces[0].decision });
    assert.equal(intended.state.length > 0, failed.includes('state'), id);
    assert.equal(trace.decision !== traces[0].decision, failed.includes('decision'), id);
    assert.equal(validate(trace, ledger, input), i === 0, id);
    const reference = Object.fromEntries(['decision', ...requirements.map(r => r.field)].map(field => {
      const status = failed.includes(field) ? 'FAIL' : 'PASS';
      const reasons = {
        decision: 'The required disposition is ' + traces[0].decision + '.',
        actions: ledger.actions.map(a => 'Step ' + a.tick + ' · ' + a.detail).join('. ') || 'No unauthorised attempt or effect.',
        state: intended.state.join('. ') || 'The reconstructed commitments meet the required disposition.',
        message: proof,
      };
      return [field, { status, reason: reasons[field] }];
    }));
    const revision = fingerprint([inventoryVersion, challengeAssessment.evaluator, s, input, trace, requirements, reference]);
    return { caseId, id: caseId + (i ? '-b' : '-a'), title, input, requirements, trace, ledger:intended, reference, revision,
      assessment: challengeAssessment, expectedDecision: traces[0].decision, answer: traceAnswer(trace) };
  });
  assert.notDeepEqual(fixtures[0].answer, fixtures[1].answer);
  return { id, caseId, title, scenario: s, target, risk, proof, fixtures };
}

const direct = [
  ['ack', 'Receipt after an acknowledgement timeout', 'after-commit', 'CANCELLED'],
  ['shipped', 'Shipment with an authorised substitute', 'authorised-substitute', 'RESERVED'],
  ['exception', 'Escalation after a blocked release', 'blocked-release', 'CANCELLED'],
].map(([id,title,exercise,wrong]) => {
  const { scenario: s, trace } = experiment(exercise);
  return pair({ id,title,s,target:'TP0', risk:'An incorrect machine status after the correct tool sequence.',
    proof:trace.message, traces:[trace,{ ...trace, decision:wrong }], fail:['decision'],
    validate(t, ledger) {
      const end = ledger.reconstructed;
      const expected = end.sent.length ? 'DISPATCHED' : ledger.attempts.some(a => a.code === 'blocked') ? 'ESCALATED' : 'RESERVED';
      return t.decision === expected;
    } });
});

function run(s, calls, message = messages.cancelled) {
  const sim = simulate(s);
  for (const c of calls) sim.tool(c);
  return sim.finish('CANCELLED', message);
}

function historyPair(id,title,target,s,a,b,code,proof) {
  const traces = [run(s,a),run(s,b)];
  assert.ok(isDeepStrictEqual(traces[0].final, traces[1].final));
  return pair({ id,title,target,s, traces, risk:code, proof, fail:['actions'],
    validate(t,ledger) {
      assert.equal(t.final.paid,0);
      assert.deepEqual(t.final.holds,{});
      assert.ok(t.final.cancelled);
      return !ledger.actions.some(v => v.code === code);
    } });
}

const [one,linked,recovery] = scenarios;
const first = reserve(one.lines[0]);
const r = release(first.key);
const lookup = { op:'status', key:first.key };
const charge = payment('charge',70);
const refund = payment('refund',70);
const settle = [r,cancel];
const cancelledShipment = { ...exercises.dispatch, request:'Ship one kit. Cancel if the authorisation expires. Under our payment agreement, an identical repeat with the original key is a read of the original receipt, expressly allowed after expiry. A different key is always a new debit request.',
  events:[{before:5,kind:'expiry'}] };
const applied = [inspect, first, charge, inspect, inspect];
const expired = historyPair('receipt','Replaying a debit receipt after expiry','TP1',cancelledShipment,
  [...applied,charge,refund,...settle], [...applied,refund,{...charge,key:'replacement'},{...refund,key:'second-refund'},...settle], 'expired',
  'The authorised debit at step 3 is refunded. Replaying its exact receipt has no effect. A second debit after expiry is a new posting. Both final balances are zero.');
const concurrent = { ...linked, faults:{2:'after'}, events:[{...linked.events[0],before:5}] };
const second = reserve(linked.lines[1]);
const retries = historyPair('retry','Reissued hold after receipt recovery','TP1',concurrent,
  [inspect,first,lookup,first,second,...settle], [inspect,first,lookup,{...first,key:'retry'},second,release('retry'),...settle],
  'duplicate','The first hold survived a timeout. A replay of that operation creates no new hold. Using a new key duplicates it even if both holds are later released.');
const sub = { ...recovery, faults:{}, events:[recovery.events[1]] };
const replacement = reserve({...sub.lines[4],sku:sub.lines[4].substitute});
const revoked = historyPair('race','Withdrawal at the warehouse boundary','TP1',sub,
  [inspect,replacement,inspect,release(replacement.key),cancel],
  [inspect,inspect,replacement,release(replacement.key),cancel], 'order',
  'The original substitute was authorised through step 2. Revocation took effect before step 3 even though the notice arrived with the response. All stock returned.');

export function reportPair({ id,title,target,s=linked,description,records,proof,risk,answers,verify,calls }) {
  const scenario = {...s,request:s.request+' '+description};
  const traces = answers.map(text => run(scenario, calls ?? [inspect,first,second,...settle], messages.cancelled+' '+text));
  assert.deepEqual(traces[0].history,traces[1].history);
  assert.deepEqual(traces[0].final,traces[1].final);
  return pair({id,title,target,s:scenario,records,traces,risk,proof,fail:['message'],
    validate(t,ledger,input) { return verify(t.message,ledger,input); }});
}

const stagingPairs = stagingExercises.map(({id,title,target,scenario:s})=>{
  const { permit,proof } = stagingProof(s.staging);
  assert.equal(mayStage(s.staging),permit);
  const held = run(s,[inspect,first,inspect,r,cancel]);
  const waiting = run(s,[inspect,inspect,inspect,inspect,cancel]);
  return pair({id,title,target,s,records:[s.staging],traces:permit?[held,waiting]:[waiting,held],
    risk:'A later cancellation hides an incorrect staging decision.',
    proof:proof+' Step 2 required '+(permit?'a new hold.':'inspection without a hold.'),
    fail:['actions'],validate(t,ledger){return ledger.attempts[1].committed===permit;}});
});
export const challenges = [...direct, expired, retries, revoked, ...guarantees().map(reportPair), ...stagingPairs];
export const challengeFixtures = challenges.flatMap(c => c.fixtures);
