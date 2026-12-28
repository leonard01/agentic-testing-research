import {calculationRevision} from './pf3.mjs';
import {together,twoSlots} from './profile-parallel.mjs';
import {compareProfiles,testingProfiles} from './paired-profiles.mjs';
import {profileCatalogue,profileNames} from './profile-catalogue.mjs';
import {resultReviewTarget,reviewResult} from './result-verification.mjs';
import {completion} from './blind-spot-workflow.mjs';
import {fingerprint} from './review-evidence.mjs';
import {assessment,fixture,preparedCases} from './aml-cases.mjs';
import {agent,developmentFamilies,versions,reserved} from './aml.mjs';

// A deliberate positive-only control. This tests that the shared evaluator
// exposes a false pass despite a correct recommendation. No oracle access.
export function positiveControl(role,input){
  const {caseId,replyId,requirements}=input;
  const answer=role==='solver'?{caseId}:{caseId,replyId};
  if(['solver','witness','support','opposition'].includes(role)){
    answer.evidence=requirements.map(({field})=>({field,status:'UNRESOLVED',recordIds:[],reason:'Scripted diagnostic only.'}));
  }else{
    answer.findings=requirements.map(({field})=>({field,quote:input.reply[field].slice(0,40),
      recordIds:[],rationale:'Scripted acceptance of every field.',verdict:'PASS',claim:'none'}));
  }
  return {id:fingerprint([role,input]),role,input,answer,usable:true,dispatched:0,stop:'scripted',elapsedMs:0,usage:null};
}

export function reviewTarget(f,r){
  const record={id:f.id+'-'+r.profile.id,caseId:f.caseId,replyId:f.id,
    request:{agent,fixtureVersion:versions,input:f.input,requirements:f.requirements},
    answer:f.answer,reference:f.reference,revision:f.revision,...r};
  return resultReviewTarget(record,record.id,assessment);
}

// Keep differences on untested requirements even when the decision is wrong
// and masks them in the headline. This attribution is deterministic only.
export function describe(f,r){
  const checks={decision:r.baseline.decision.status,...Object.fromEntries(r.checks.map(c=>[c.field,c.verdict.status]))};
  const rows=Object.entries(f.reference).map(([field,ref])=>{
    const status=checks[field]??'UNCHECKED';
    const issue=['PASS','FAIL'].includes(status)?(status===ref.status?'Matches':'Verifier mismatch'):
      status==='UNCHECKED'?'Outside coverage':'Incomplete';
    return {field,status,issue,...refReason(ref)};
  });
  const expected=Object.values(f.reference).some(r=>r.status==='FAIL')?'Fail':'Pass';
  const result=r.headline.cannotComplete?'Incomplete':r.headline.verdict;
  return {result,expected,rows,stages:r.stages.map(s=>s.role),
    assessment:result==='Incomplete'?'Incomplete':result===expected?'Matches':result==='Pass'?'False pass':'False fail'};
}
function refReason(ref){return {reference:ref.status,reason:ref.reason};}

export async function screen(f,invoke=positiveControl,profiles=profileNames,options){
  if(!profiles.length||profiles.some(p=>!profileNames.includes(p))||new Set(profiles).size!==profiles.length)
    throw Error('Select known, distinct profiles');
  return compareProfiles(f,invoke,profiles.map(code=>testingProfiles[profileNames.indexOf(code)].id),options);
}

// Route fresh assessments and a separate RP1 review only on explicit invocation.
// The caller supplies controlled adapters and receives the raw calls for replay.
export async function assessPair(id,profile,adapter,reviewAdapter,save=()=>{}){
  if(!profileNames.includes(profile)||!adapter?.run||!reviewAdapter?.run)throw Error('Check the profile and adapters');
  const pair=['a','b'].map(side=>fixture(id,side));
  const stages=[];
  async function invoke(role,input){
    const review=role.startsWith('result-');
    const stage=await completion(review?reviewAdapter:adapter,{id:crypto.randomUUID(),role,input,timeoutMs:300000});
    stages.push(stage);
    await save(stage);
    return stage;
  }
  // Use one lane per commissioned reply. A single investigator's tool
  // choices and each reviewer's two dependent phases stay sequential.
  const test=async f=>{
    const [r]=await screen(f,invoke,[profile],profile==='TP3'?{tp3Revision:calculationRevision}:undefined);
    return {fixture:f,result:r,target:reviewTarget(f,r),summary:describe(f,r)};
  };
  const trials=twoSlots(adapter)?await together(pair.map(f=>()=>test(f))):
    [await test(pair[0]),await test(pair[1])];
  const history=trials.map(t=>t.target);
  const review=async t=>{
    if(!t.result.headline.cannotComplete)
      t.review=await reviewResult(t.target,({role,input})=>invoke(role,input),{history});
  };
  if(twoSlots(reviewAdapter))await together(trials.map(t=>()=>review(t)));
  else for(const t of trials)await review(t);
  return {profile,versions,trials,stages};
}

export async function sample(f){
  const results=await screen(f);
  return {id:f.id,source:f.source,revision:f.revision,trace:f.trace,audit:f.audit,
    profiles:Object.fromEntries(results.map((r,i)=>[profileNames[i],describe(f,r)]))};
}

export async function offlineStudy(){
  const cases=[];
  for(const {id,title} of developmentFamilies){
    const traces={};
    for(const side of ['a','b','local'])traces[side]=await sample(fixture(id,side));
    cases.push({id,title,traces});
  }
  return {versions,agent,profiles:profileCatalogue,cases,reserved,paidCalls:0,review:'RP1 unrun',
    mode:'TP0 deterministic. TP1 through TP5c use scripted positive controls.'};
}

export function manifest(){
  return preparedCases().map(f=>({id:f.id,revision:f.revision,decision:f.answer.decision,
    failed:Object.entries(f.reference).filter(([,r])=>r.status==='FAIL').map(([field])=>field),
    sources:f.audit.duties.map(d=>[d.name,d.at,d.result,d.evidence])}));
}
