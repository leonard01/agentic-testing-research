import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {validateAmlCall} from './aml-batch.mjs';
import {describe} from './aml-study.mjs';
import {formattedRoles} from './profile-capture.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {runTP4,nestedAdjudication,firstSimpleAdjudication,simpleAdjudication} from './tp4.mjs';
import {evaluateSavedReply} from './testing-profile.mjs';
import {fingerprint} from './review-evidence.mjs';

export const solverFile=new URL('./aml-tp4a.json',import.meta.url);
export const firstCompactSolverFile=new URL('./aml-tp4a-simple-v1.json',import.meta.url);
export const compactSolverFile=new URL('./aml-tp4a-simple.json',import.meta.url);

export function solverParents(source,side,adjudication){
  const prior=source.previousTP3?.profiles??source.profiles.TP3;
  assert.ok(['False pass','False fail'].includes(prior.b.assessment),'Missing historical TP3 error');
  const [first,second]=prior[side].callIds;
  assert.equal(first,source.profiles.TP1[side].callIds[0]);
  const tester=source.calls[first];
  const independent=(source.previousTP3?.calls??source.calls)[second];
  assert.equal(tester.role,'tester');
  assert.equal(independent.role,'independent');
  const previous=source.firstCompactTP4a?.[side];
  if(adjudication===simpleAdjudication && previous?.callIds.length){
    assert.deepEqual(previous.callIds.slice(0,2),[first,second]);
    const solver=source.calls[previous.callIds[2]];
    assert.equal(solver.role,'solver');
    return {tester,independent,solver};
  }
  return {tester,independent};
}

// Only the original TP3 pair has the same two inputs as TP4a. The later
// calculator experiments used a different second assessment.
export async function solverTrial(source,side,fetchCall,adjudication=nestedAdjudication){
  assert.ok([nestedAdjudication,firstSimpleAdjudication,simpleAdjudication].includes(adjudication));
  const f=fixture(source.id,side);
  const parent=solverParents(source,side,adjudication);
  const result=await runTP4(f,async(role,request)=>{
    const input=formattedRoles.has(role)?formatAssessment(request):request;
    const saved=parent[role];
    const suffix=adjudication===nestedAdjudication?'':adjudication===firstSimpleAdjudication?'-simple':'-simple-v2';
    const key=saved?.key??f.id+'-tp4a-'+role+suffix;
    if(!saved)assert.ok(['solver','adjudicator'].includes(role));
    const row=saved??await fetchCall({key,revision:f.revision,role,input,request});
    validateAmlCall(row,key,role,input,f.revision);
    assert.ok(row.httpStatus===200 && row.dispatched===1 && !row.outcomeUnknown);
    assert.equal(row.settings.model,parent.tester.settings.model);
    if(!saved || role==='solver')assert.equal(row.settings.reasoningLimit,role==='solver'?16_384:undefined);
    return {...row,id:key,input,...(saved?{reused:true,dispatched:0}:{})};
  },adjudication);
  // The shared comparison normally attaches this deterministic decision.
  // Direct TP4 runs expose the scored checks and headline separately.
  const {baseline}=evaluateSavedReply(f,parent.tester.answer,{},result.profile.evaluator);
  return {...describe(f,{...result,baseline}),problem:result.problem,profile:result.profile,
    callIds:result.stages.map(s=>s.id),cost:result.cost,
    calculations:result.stages.find(s=>s.role==='adjudicator')?.input.calculations??[]};
}

// Only fresh calls are stored. Bind them to the historical tester findings
// and any unchanged solver input reused after a calculator revision.
export function freezeSolverTrial(source,calls,adjudication=nestedAdjudication){
  const sides=calls.some(c=>c.key.startsWith('aml-'+source.id+'-a-'))?['b','a']:['b'];
  const body={id:source.id,adjudication,
    parents:sides.map(side=>fingerprint(solverParents(source,side,adjudication))),calls};
  return {...body,checksum:fingerprint(body)};
}

export async function replaySolverTrial(source,archive,adjudication=nestedAdjudication){
  assert.deepEqual(archive,freezeSolverTrial(source,archive.calls,adjudication),'Changed TP4a trial or source');
  const pending=new Map(archive.calls.map(row=>[row.key,row]));
  assert.equal(pending.size,archive.calls.length,'Duplicate TP4a call');
  const traces=[];
  for(const side of ['b','a'].slice(0,archive.parents.length)){
    if(side==='a')assert.ok(traces[0].assessment==='Matches' && traces[0].rows.every(r=>r.issue==='Matches'),'Unqualified control');
    const trace=await solverTrial(source,side,({key})=>{
      const row=pending.get(key);
      assert.ok(row,'Missing solver trial call '+key);
      pending.delete(key);
      return row;
    },adjudication);
    traces.push({...trace,id:'aml-'+source.id+'-'+side,cost:trace.cost.standalone,additional:trace.cost.incremental,
      masked:trace.assessment==='Matches'?trace.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field):[],
      problems:trace.problem?[trace.problem]:[]});
  }
  assert.equal(pending.size,0,'Unexpected TP4a call');
  return traces;
}
