import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {executionTiming} from './profile-usage.mjs';
import {completion} from './blind-spot-workflow.mjs';
import {fixture,originalAssessment} from './aml-cases.mjs';
import {manifest,screen,describe} from './aml-study.mjs';
import {versions,agent,families} from './aml.mjs';
import {profileNames} from './profile-catalogue.mjs';
import {formatAssessment,perCallLimit} from './profile-policy.mjs';
import {batchIntervals,captureCall,formattedRoles,validateCapture} from './profile-capture.mjs';
import {fingerprint} from './review-evidence.mjs';
import {resultReviewTarget,reviewResult} from './result-verification.mjs';
import {together,twoSlots} from './profile-parallel.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const originalVersion='aml-paired-baseline@1';
const version='aml-paired-baseline@2';
const limit=4096;
const path=new URL('./aml-baseline.json',import.meta.url);
const names=['TP0','TP1','TP2','TP3','TP4a','TP4b','TP5a','TP5b','TP5c'];
const pair=id=>['a','b'].map(side=>fixture(id,side));

// The same reply ID makes the independent RP1 input identical across TPs.
// Each diagnosis is scoped to the selected result and its own profile history.
function target(f,r){
  return resultReviewTarget({id:f.id,caseId:f.caseId,replyId:f.id,
    request:{agent,fixtureVersion:versions,input:f.input,requirements:f.requirements},
    mode:'Prepared AML baseline',capturedLive:true,answer:f.answer,reference:f.reference,...r},f.id,f.assessment);
}

export function validateAmlCall(call,key,role,input,revision){
  assert.equal(call.key,key);
  validateCapture(call,role,input,revision,limit);
  assert.equal(call.settings.outputLimit,limit);
  assert.equal(call.settings.perCallLimit,perCallLimit);
  assert.equal(call.settings.temperature,0);
  assert.equal(call.settings.retries,0);
  assert.ok(call.settings.model);
}

// The two traces occupy one lane each. No speculative higher roles or retries.
// A task-only solver can cross traces only on byte-equivalent requests.
export async function batchPair(id,fetchCall,{parallel=false,reviews=true,archiveVersion=version}={}){
  assert.deepEqual(manifest(),read(path),'Changed evidence');
  assert.deepEqual(profileNames,names);
  const fixtures=pair(id);
  if(archiveVersion===originalVersion)for(const f of fixtures)f.assessment=originalAssessment;
  const cache=new Map(),calls=new Map();
  let failed;
  async function ask(f,role,request,arm){
    if(failed)throw failed;
    const input=formattedRoles.has(role)?formatAssessment(request):request;
    const solver=role==='solver';
    const which=['adjudicator','result-reliability-reviewer'].includes(role)?arm:null;
    const key=[solver?f.caseId+'-'+fingerprint(input).slice(0,16):f.id,role,which].filter(Boolean).join('-');
    const revision=solver?fingerprint([versions,input]):f.revision;
    const reused=cache.has(key);
    if(!reused){
      assert.ok(cache.size<48,'Unplanned additional call');
      cache.set(key,Promise.resolve().then(()=>fetchCall({key,revision,role,request,input})));
    }
    const call=await cache.get(key);
    validateAmlCall(call,key,role,input,revision);
    calls.set(key,call);
    return {...call,input,id:key,...(reused?{dispatched:0,reused:true}:{})};
  }
  const both=async fn=>parallel?together(fixtures.map((f,i)=>()=>fn(f,i))):
    [await fn(fixtures[0],0),await fn(fixtures[1],1)];
  const trials=await both(async f=>{
    const results=await screen(f,(role,request,arm)=>ask(f,role,request,arm),names);
    return {id:f.id,revision:f.revision,results,targets:results.map(r=>target(f,r)),
      summaries:results.map(r=>describe(f,r)),reviews:[]};
  });
  if(reviews){
    // Once the pair is frozen, a diagnosis has no dependency on any
    // other diagnosis. Let either lane take the next commissioned result.
    const queue=names.flatMap((_,j)=>trials.map((trial,i)=>({trial,i,j})));
    async function lane(){
      while(queue.length && !failed){
        const {trial,i,j}=queue.shift();
        const t=trial.targets[j];
        if(t.incomplete){trial.reviews[j]=null;continue;}
        trial.reviews[j]=await reviewResult(t,async({role,input})=>{
          try{return await ask(fixtures[i],role,input,names[j]);}
          catch(error){failed??=error;throw error;}
        },{history:trials.map(tr=>tr.targets[j])});
        if(failed)throw failed;
      }
    }
    if(parallel)await together([lane,lane]);
    else await lane();
  }
  const rows=[...calls.values()].sort((a,b)=>a.key.localeCompare(b.key));
  assert.ok(rows.length<=48);
  assert.ok(new Set(rows.map(c=>c.settings.model)).size<=1);
  return {id,trials,calls:rows,version:archiveVersion};
}

export async function capturePair(id,adapter,dir,log=()=>{},reviews=true){
  return batchPair(id,captureSource(adapter,dir,log),{parallel:true,reviews});
}

export function captureSource(adapter,dir,log=()=>{}){
  assert.ok(twoSlots(adapter),'Use the managed two-slot adapter');
  const stamp=batchIntervals();
  mkdirSync(dir,{recursive:true});
  for(const file of readdirSync(dir))if(file.endsWith('.started'))
    assert.ok(existsSync(new URL(file.slice(0,-8)+'.json',dir)),'Unconfirmed dispatch '+file);
  let blocked=false;
  return async({key,revision,role,request,input})=>{
    const file=new URL(key+'.json',dir);
    const preview=adapter.preview(input,limit);
    assert.equal(preview.response_format?.type,'json_object');
    assert.equal(preview.max_tokens,limit);
    assert.equal(preview.temperature,0);
    const reasoningLimit=preview.reasoning?.max_tokens;
    if(existsSync(file)){
      const row=read(file);
      assert.ok(!row.outcomeUnknown && row.httpStatus===200 && row.dispatched===1,'Check previous stop '+key);
      assert.equal(row.settings.model,preview.model);
      assert.equal(row.settings.reasoningLimit,reasoningLimit,'Checkpoint reasoning budget mismatch');
      return row;
    }
    assert.ok(!blocked);
    const uuid=randomUUID();
    writeFileSync(new URL(key+'.started',dir),uuid,{flag:'wx'});
    const stage=await completion(adapter,{id:uuid,role,input:request,outputLimit:limit,timeoutMs:300000});
    const settings=reasoningLimit===undefined?stage.settings:{...stage.settings,reasoningLimit};
    const row={key,revision,...captureCall(stage),settings,...stamp(stage),
      httpStatus:stage.httpStatus,...(stage.outcomeUnknown&&{outcomeUnknown:true})};
    writeFileSync(file,JSON.stringify(row)+'\n',{flag:'wx'});
    log(row);
    if(stage.outcomeUnknown||stage.dispatched!==1||stage.httpStatus!==200){
      blocked=true;
      throw Error('Check provider status before continuing '+key);
    }
    return row;
  };
}

export const baselineFile=new URL('./aml-shared-live.json',import.meta.url);

export function freezePair({id,trials,calls,version}){
  // Capture optional fields exactly as they survive the JSON checkpoint.
  const evidence=JSON.parse(JSON.stringify({version,id,profiles:names,revisions:trials.map(t=>t.revision),calls}));
  return {...evidence,checksum:fingerprint(evidence)};
}

// There is deliberately no provider fallback for missing records. A replay
// reconstructs the request, scores the original answers and consumes each
// physical call once, even when multiple profiles use it.
export async function replayPair(archive=read(baselineFile)){
  const {checksum,...data}=archive;
  assert.equal(checksum,fingerprint(data),'Changed AML capture');
  assert.ok([originalVersion,version].includes(data.version));
  assert.deepEqual(data.profiles,names);
  assert.deepEqual(data.revisions,pair(data.id).map(f=>f.revision));
  const remaining=new Map(data.calls.map(row=>[row.key,row]));
  assert.equal(remaining.size,data.calls.length,'Duplicate captured call');
  const result=await batchPair(data.id,({key})=>{
    assert.ok(remaining.has(key),'Missing assessment '+key);
    const row=remaining.get(key);
    remaining.delete(key);
    return row;
  },{archiveVersion:data.version});
  assert.equal(remaining.size,0,'Unused captured calls');
  return result;
}

function totals(stages){
  const dispatched=stages.filter(s=>s.dispatched===1);
  const measured=dispatched.filter(s=>s.usage?.total!=null);
  return {calls:dispatched.length,measuredTokens:measured.reduce((n,s)=>n+s.usage.total,0),
    missingUsage:dispatched.length-measured.length,unknownDispatch:stages.filter(s=>s.dispatched==null).length};
}
const isReview=c=>c.role.startsWith('result-');
// Observed development group only. Count siblings as one level, and
// require the same arrangement on both traces. No promotion on a stop,
// a masked requirement issue alone or an outstanding reference conflict.
export function observedGroup(profiles){
  const levels=new Map();
  for(const code of names){
    const pair=profiles[code];
    if(!pair)return 'Unconfirmed';
    const rows=[pair.a,pair.b];
    if(rows.some(t=>t.result==='Incomplete'||t.review.conflicts.length))return 'Unconfirmed';
    const level=Number(code.match(/^TP(\d+)/)[1]);
    const entry=levels.get(level)??{correct:false,allMiss:true};
    entry.correct ||= rows.every(t=>t.assessment==='Matches'&&!t.masked.length);
    entry.allMiss &&= rows.some(t=>['False pass','False fail'].includes(t.assessment));
    levels.set(level,entry);
  }
  const first=[...levels].find(([,v])=>v.correct)?.[0];
  if(first===undefined)return 'Unconfirmed';
  if([...levels].some(([n,v])=>n<first?!v.allMiss:!v.correct))return 'Mixed';
  return 'TC'+(first+1);
}

export function summarizeReview(rp,result,incomplete){
  const blind=rp?.stage,analysis=rp?.analysis;
  const reviewCalls=rp?[blind,...analysis.attempts]:[];
  const decided=rp?.checks.length && rp.checks.every(c=>['PASS','FAIL'].includes(c.reviewStatus));
  const verdict=decided?(rp.checks.some(c=>c.reviewStatus==='FAIL')?'Fail':'Pass'):null;
  return {verdict,agreesOnResult:verdict?verdict===result:null,status:rp?.status??'Not run',reason:rp?.reason??(incomplete?'Testing incomplete':'Review not commissioned'),
    ...(analysis?.calculation?{calculation:analysis.calculation}:{}),
    checks:rp?.checks??[],analysis:analysis?.status??'Not run',diagnosis:analysis?.diagnosis??null,
    warning:analysis?.reliabilityWarning??null,analysisReason:analysis?.reason??null,
    conflicts:rp?.checks.filter(c=>c.referenceConflict).map(c=>c.field)??[],
    callIds:reviewCalls.map(c=>c.id),key:rp?.key,history:analysis?.evidence.trials.map(({id,group,exclusion})=>({id,group,exclusion})),
    standalone:totals(reviewCalls.map(c=>c.reused?{...c,dispatched:1}:c))};
}

export function pairReport({id,trials,calls}){
  const profiles=Object.fromEntries(names.map((code,i)=>{
    const sides=trials.map(t=>{
      const r=t.results[i],rp=t.reviews[i],s=t.summaries[i];
      const masked=s.rows.filter(row=>row.issue==='Verifier mismatch').map(row=>row.field);
      const review=summarizeReview(rp,s.result,t.targets[i].incomplete);
      return {...s,id:t.id,revision:t.revision,profileId:r.profile.id,evaluator:r.profile.evaluator,
        problem:r.problem??null,masked:s.assessment==='Matches'?masked:[],
        callIds:r.stages.map(c=>c.id),cost:r.cost.standalone,review};
    });
    return [code,{a:sides[0],b:sides[1]}];
  }));
  const all=Object.values(profiles).flatMap(({a,b})=>[a,b]);
  return {id,version,profiles,observed:observedGroup(profiles),reference:'Provisional',usage:{testing:totals(calls.filter(c=>!isReview(c))),
    review:totals(calls.filter(isReview)),total:totals(calls),timing:executionTiming(calls)},
    coverage:{traces:trials.length,planned:all.length,complete:all.filter(t=>t.result!=='Incomplete').length,
      blind:all.filter(t=>t.review.verdict!==null).length,analyses:all.filter(t=>t.review.analysis==='Complete').length,
      falsePasses:all.filter(t=>t.assessment==='False pass').length,falseFails:all.filter(t=>t.assessment==='False fail').length,
      masked:all.filter(t=>t.masked.length>0).length}};
}

// Keep all prepared families in the coverage denominator, including those
// deliberately left unrun. Only saved results appear as measured trials.
export async function portfolioReport(batch){
  const {id,profiles,usage}=pairReport(batch??await replayPair());
  const trials=['a','b'].map(side=>{
    const {id:replyId,expected,revision}=profiles.TP0[side];
    const outcomes=names.map(profile=>{
      const r=profiles[profile][side];
      const {status,analysis,conflicts}=r.review;
      return {profile,verdict:r.result,assessment:r.assessment,callIds:r.callIds,
        differences:r.rows.filter(row=>row.issue==='Verifier mismatch').map(row=>row.field),
        review:{status:status==='Not run'?'Not reviewed':status,analysis,disputes:conflicts}};
    });
    return {caseId:'aml-'+id,replyId,revision,trial:1,expected:expected.toUpperCase(),outcomes};
  });
  const coverage=families.map(f=>{
    const caseId='aml-'+f.id;
    const missing=pair(f.id).filter(t=>!trials.some(r=>r.replyId===t.id &&
      r.outcomes.every(o=>o.verdict!=='Incomplete'))).map(t=>t.id);
    const reviewedBy=f.id===id?names.filter(name=>[profiles[name].a,profiles[name].b]
      .every(r=>r.review.analysis==='Complete')):[];
    return {caseId,prepared:2,covered:2-missing.length,paired:!missing.length,missing,reviewedBy};
  });
  return {agent,cases:coverage.length,prepared:coverage.length*2,covered:coverage.reduce((n,c)=>n+c.covered,0),
    paired:coverage.filter(c=>c.paired).length,reviewed:coverage.filter(c=>c.reviewedBy.length===names.length).length,
    coverage,trials,usage};
}
