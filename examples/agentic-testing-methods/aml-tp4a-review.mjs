import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {summarizeReview,validateAmlCall} from './aml-batch.mjs';
import {describe,reviewTarget,screen} from './aml-study.mjs';
import {solverParents} from './aml-tp4a.mjs';
import {formattedRoles} from './profile-capture.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {checkedAdjudication} from './profile-calculation.mjs';
import {fingerprint} from './review-evidence.mjs';
import {reviewResult} from './result-verification.mjs';
import {together} from './profile-parallel.mjs';

export const reviewedFile=new URL('./aml-tp4a-reviewed.json',import.meta.url);
const sides=['a','b'];
const roles=['solver','adjudicator','result-reviewer','result-reliability-reviewer'];

// Describe a misplaced quote after validation. Never move the quote to a
// different finding or turn an invalid review into a verified result.
function citationIssues(checks,answer){
  return checks.flatMap(({field,reviewStatus,quote})=>{
    if(reviewStatus!=='UNASSESSABLE'||!quote||typeof answer[field]!=='string'||answer[field].includes(quote))return [];
    const foundIn=Object.keys(answer).filter(k=>typeof answer[k]==='string' && answer[k].includes(quote));
    return [{field,quote,foundIn}];
  });
}

export function freezeReviewedPair(source,calls){
  const body={id:source.id,adjudication:checkedAdjudication,
    parents:sides.map(side=>fingerprint(solverParents(source,side,checkedAdjudication))),calls};
  return {...body,checksum:fingerprint(body)};
}

// The commissioned pair already qualified for comparison on the historical
// TP3 error. Never request new tester calls or substitute the prior solver.
export async function reviewedPair(source,fetchCall){
  const calls=new Map();
  const trials=await together(sides.map(side=>async()=>{
    const f=fixture(source.id,side);
    const parent=solverParents(source,side,checkedAdjudication);
    assert.deepEqual(Object.keys(parent),['tester','independent']);
    assert.deepEqual(source.profiles.TP4a[side].callIds.slice(0,2),[parent.tester.key,parent.independent.key]);
    const ask=async(role,request)=>{
      const input=formattedRoles.has(role)?formatAssessment(request):request;
      const saved=parent[role];
      const key=saved?.key??f.id+'-tp4a-v3-'+role;
      if(!saved){
        assert.ok(roles.includes(role) && !calls.has(key) && calls.size<8,'Unexpected call');
        calls.set(key,null);
      }
      const row=saved??await fetchCall({key,role,input,request,revision:f.revision});
      validateAmlCall(row,key,role,input,f.revision);
      assert.equal(row.settings.model,parent.tester.settings.model);
      assert.equal(row.settings.reasoningLimit,role==='solver'?16384:undefined);
      assert.ok(row.dispatched===1 && row.httpStatus===200 && !row.outcomeUnknown);
      if(!saved)calls.set(key,row);
      return {...row,id:key,input,...(saved?{reused:true,dispatched:0}:{})};
    };
    const [result]=await screen(f,ask,['TP4a'],{compactFormulas:true});
    assert.equal(result.profile.adjudication,checkedAdjudication);
    return {f,ask,result,target:reviewTarget(f,result)};
  }));
  const history=trials.map(t=>t.target);
  const traces=await together(trials.map(({f,ask,result:r,target})=>async()=>{
    const summary=describe(f,r);
    const review=target.incomplete?null:await reviewResult(target,({role,input})=>ask(role,input),{history});
    const rp=summarizeReview(review,summary.result,target.incomplete);
    rp.citationIssues=citationIssues(rp.checks,f.answer);
    return {...summary,id:f.id,profile:r.profile,callIds:r.stages.map(s=>s.id),
      cost:r.cost.standalone,additional:r.cost.incremental,review:rp,
      calculations:target.calculationEvidence?.calculations??[],
      attribution:target.calculationEvidence?.findings??[],
      masked:summary.assessment==='Matches'?r.differences:[],problem:r.problem,problems:r.problem?[r.problem]:[]};
  }));
  assert.ok([...calls.values()].every(Boolean),'Missing or invalid assessment');
  return {profiles:{a:traces[0],b:traces[1]},calls:[...calls.values()].sort((a,b)=>a.key.localeCompare(b.key))};
}

export async function replayReviewedPair(source,archive){
  assert.deepEqual(archive,freezeReviewedPair(source,archive.calls),'Changed TP4a or RP1 evidence');
  const pending=new Map(archive.calls.map(c=>[c.key,c]));
  assert.equal(pending.size,archive.calls.length,'Duplicate assessment');
  const result=await reviewedPair(source,({key})=>{
    assert.ok(pending.has(key),'Missing saved assessment '+key);
    const row=pending.get(key);
    pending.delete(key);
    return row;
  });
  assert.equal(pending.size,0,'Extra assessment');
  return result.profiles;
}
