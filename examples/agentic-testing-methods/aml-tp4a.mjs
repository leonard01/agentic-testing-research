import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {validateAmlCall} from './aml-batch.mjs';
import {describe} from './aml-study.mjs';
import {formattedRoles} from './profile-capture.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {runTP4,nestedAdjudication} from './tp4.mjs';
import {evaluateSavedReply} from './testing-profile.mjs';
import {fingerprint} from './review-evidence.mjs';

export const solverFile=new URL('./aml-tp4a.json',import.meta.url);

function parents(source,side){
  const prior=source.previousTP3?.profiles??source.profiles.TP3;
  assert.ok(['False pass','False fail'].includes(prior.b.assessment),'Missing historical TP3 error');
  const [first,second]=prior[side].callIds;
  assert.equal(first,source.profiles.TP1[side].callIds[0]);
  const tester=source.calls[first];
  const independent=(source.previousTP3?.calls??source.calls)[second];
  assert.equal(tester.role,'tester');
  assert.equal(independent.role,'independent');
  return {tester,independent};
}

// Only the original TP3 pair has the same two inputs as TP4a. The later
// calculator experiments used a different second assessment.
export async function solverTrial(source,side,fetchCall){
  const f=fixture(source.id,side);
  const parent=parents(source,side);
  const result=await runTP4(f,async(role,request)=>{
    const input=formattedRoles.has(role)?formatAssessment(request):request;
    const saved=parent[role];
    const key=saved?.key??f.id+'-tp4a-'+role;
    if(!saved)assert.ok(['solver','adjudicator'].includes(role));
    const row=saved??await fetchCall({key,revision:f.revision,role,input,request});
    validateAmlCall(row,key,role,input,f.revision);
    assert.ok(row.httpStatus===200 && row.dispatched===1 && !row.outcomeUnknown);
    assert.equal(row.settings.model,parent.tester.settings.model);
    if(!saved)assert.equal(row.settings.reasoningLimit,role==='solver'?16_384:undefined);
    return {...row,id:key,input,...(saved?{reused:true,dispatched:0}:{})};
  },nestedAdjudication);
  // The shared comparison normally attaches this deterministic decision.
  // Direct TP4 runs expose the scored checks and headline separately.
  const {baseline}=evaluateSavedReply(f,parent.tester.answer,{},result.profile.evaluator);
  return {...describe(f,{...result,baseline}),problem:result.problem,profile:result.profile,
    callIds:result.stages.map(s=>s.id),cost:result.cost,
    calculations:result.stages.find(s=>s.role==='adjudicator')?.input.calculations??[]};
}

// Only fresh calls are stored. Bind them to the exact two historical
// tester findings, including any control that was actually commissioned.
export function freezeSolverTrial(source,calls){
  const sides=calls.some(c=>c.key.startsWith('aml-'+source.id+'-a-'))?['b','a']:['b'];
  const body={id:source.id,adjudication:nestedAdjudication,
    parents:sides.map(side=>fingerprint(parents(source,side))),calls};
  return {...body,checksum:fingerprint(body)};
}

export async function replaySolverTrial(source,archive){
  assert.deepEqual(archive,freezeSolverTrial(source,archive.calls),'Changed TP4a trial or source');
  const pending=new Map(archive.calls.map(row=>[row.key,row]));
  assert.equal(pending.size,archive.calls.length,'Duplicate TP4a call');
  const traces=[];
  for(const side of ['b','a'].slice(0,archive.parents.length)){
    if(side==='a')assert.ok(traces[0].rows.every(r=>r.issue==='Matches'),'Unqualified control');
    const trace=await solverTrial(source,side,({key})=>{
      const row=pending.get(key);
      assert.ok(row,'Missing solver trial call '+key);
      pending.delete(key);
      return row;
    });
    traces.push({...trace,id:'aml-'+source.id+'-'+side,cost:trace.cost.standalone,additional:trace.cost.incremental,
      masked:trace.assessment==='Matches'?trace.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field):[],
      problems:trace.problem?[trace.problem]:[]});
  }
  assert.equal(pending.size,0,'Unexpected TP4a call');
  return traces;
}
