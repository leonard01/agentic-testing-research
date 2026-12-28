import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {twoSlots} from './profile-parallel.mjs';
import {readdirSync,readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {batchIntervals,formattedRoles,validateInventoryCall} from './inventory-archive.mjs';
import {compareProfiles,testingProfiles} from './paired-profiles.mjs';
import {runTP4,runTP4b,scanAdjudication,calculationAdjudication,usableTester,validSolution} from './tp4.mjs';
import {validCalculation} from './profile-calculation.mjs';
import {runTP5,scanTP5b,scanTP5c,scanListTP5c,auditedTP5b,auditedTP5c,calculationTP5a,tp5Profiles} from './tp5.mjs';
import {completion} from './blind-spot-workflow.mjs';
import {captureCall} from './tp4-pilot.mjs';
import {formatAssessment,formatRevision,perCallLimit,matchesAssessment} from './profile-policy.mjs';
import {fingerprint} from './review-evidence.mjs';
import {replayStudies} from './inventory-tp5.mjs';
import {probes} from './inventory-tc6-cases.mjs';
import {discoveryReport} from './inventory-screen.mjs';
import {profileNames} from './profile-catalogue.mjs';

const outputLimit=4096;
export const targetArchive=new URL('./inventory-tc6.json',import.meta.url);
const schema='inventory-tc6-search@1';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
export const miss=r=>!r.headline.cannotComplete && ['False pass','False fail'].includes(r.headline.assessment);
export const correct=r=>!r.headline.cannotComplete && r.headline.assessment==='Matches reviewed outcome'
  && r.checks.every(c=>['PASS','FAIL'].includes(c.methods.agentOnly.status) && c.verdict.status===c.reference.status);

async function assess(f,arm,invoke,original,scan,bare) {
  if(arm==='TP3') return (await compareProfiles(f,invoke,[testingProfiles[3].id]))[0];
  if(arm==='TP4a'||arm==='TP4b')return (arm==='TP4a'?runTP4:runTP4b)(f,invoke,scan?scanAdjudication:calculationAdjudication);
  if(scan)return runTP5(f,invoke,bare?scanListTP5c:arm==='TP5c'?scanTP5c:scanTP5b);
  const profile=(original?tp5Profiles:[auditedTP5b,auditedTP5c,calculationTP5a]).find(p=>p.configuration===arm);
  assert.ok(profile,'Unknown profile');
  return runTP5(f,invoke,profile);
}

// Preserve the original two misses on one reply. A transfer that fixes
// that reply must see the opposite control before ruling out a simpler pair.
// A stopped control leaves the wider minimum comparison open.
function transferChecked(rows){
  return rows.some(t=>t.arm==='TP3' && miss(t.result) && ['TP4a','TP4b'].every(arm=>{
    const primary=rows.find(r=>r.replyId===t.replyId && r.arm===arm && r.scan);
    if(!primary || !previouslyMissed(primary.result))return false;
    if(!correct(primary.result))return true;
    return rows.some(r=>r.replyId!==t.replyId && r.scan && r.arm===arm && !correct(r.result));
  }));
}

function checkScan({arm,scan,bare,original,deep,delivery,extended},all,prior,earlier){
  assert.ok(scan && !original && !deep && !extended && !delivery);
  if(bare){
    assert.equal(arm,'TP5c');
    if(earlier){
      const stop=earlier.result.stages.find(s=>['support','opposition'].includes(s.role) &&
        s.usable && Array.isArray(s.answer.calculation));
      assert.ok(earlier.scan && !earlier.bare && earlier.result.headline.cannotComplete &&
        stop,'No unlabelled report');
    } else assert.ok(transferChecked(all),'Test the transferable calculator at both TP4s first');
    return;
  }
  assert.ok(!earlier?.scan);
  if(arm==='TP4a'||arm==='TP4b'){
    if(earlier)assert.ok(miss(earlier.result) && prior.some(r=>r.scan && r.arm.startsWith('TP5') && correct(r.result)),
      'No scan correction to transfer');
    else assert.ok(all.some(r=>r.scan && r.arm===arm && correct(r.result)),'No transferable correction to check');
    return;
  }
  assert.ok(['TP5b','TP5c'].includes(arm));
  if(earlier)assert.ok(miss(earlier.result) && ['TP5a','TP5b','TP5c'].every(p=>
    prior.some(r=>r.arm===p && miss(r.scan?r.result.previousRevision:r.result))),'Scan requires a persistent gap');
  else assert.ok(transferChecked(all),'Test the transferable calculator at both TP4s first');
}

// A completed sibling may follow a stopped report in a parallel trace.
function reportProblem(stage){
  if(!stage.usable)return stage.stop;
  if(!validCalculation(stage.input,stage.answer?.calculation))return 'invalid calculation format';
  if(!Array.isArray(stage.role==='challenger'?stage.answer.findings:stage.answer.evidence))return 'missing findings';
  return null;
}

// A single named path on one trace at a time. Use matching, valid blind reads
// from earlier screens. Only a task-only solver can span opposite replies.
export async function targetedStudy(c,steps,screens,fetchCall) {
  assert.ok(steps.length>0);
  const previous=screens.find(s=>s.plan.id===c.id);
  const settings=screens.flatMap(s=>s.calls).find(x=>x.usable).settings;
  const all=[],calls=[];
  for (const step of steps) {
    const {replyId,arm,delivery,extended,original,deep,scan,bare}=step;
    const f=c.fixtures.find(f=>f.id===replyId);
    assert.ok(f && !previous?.summary.disputed);
    const prior=all.filter(r=>r.replyId===replyId);
    const earlier=prior.find(r=>r.arm===arm);
    assert.ok(!earlier?.deep,'Extended comparison already recorded');
    if(extended)assert.ok(!delivery && [true,'json'].includes(extended) && arm.startsWith('TP4'),'Extended calculation report expected');
    let deliveryStop;
    const transfer=scan && arm.startsWith('TP4');
    if(bare || (scan && !delivery)){
      checkScan(step,all,prior,earlier);
    } else if(deep) {
      assert.ok(!delivery && !extended && !original && arm==='TP5a');
      if(earlier)assert.ok(earlier.original && miss(earlier.result) &&
        earlier.result.previousRevision?.stages.at(-1).reasoningLimitReached,'Missing completed budget comparison');
      else assert.ok(all.some(r=>r.arm===arm && r.deep && correct(r.result)),'No qualifying extended judge');
    } else if(original) {
      assert.ok(!delivery && !extended && ['TP5a','TP5b','TP5c'].includes(arm) && !earlier?.original);
      if(earlier) assert.ok((miss(earlier.result) || (arm==='TP5c' && earlier.result.headline.cannotComplete)) &&
        ['TP5a','TP5b','TP5c'].every(p=>prior.some(r=>r.arm===p && !correct(r.result))),
        'Original comparison requires an open candidate after all three assisted configurations');
      else assert.ok(all.some(r=>r.arm===arm && r.original && correct(r.result)),'No qualifying original configuration');
    } else if(delivery){
      // A separate format / answer-budget experiment is eligible only when
      // a calculation role did not produce an assessable report. Never replace
      // a verdict, an uncertainty, a timeout or an unconfirmed dispatch.
      assert.ok(!!scan===!!earlier?.scan && !earlier?.delivery,'Incompatible delivery trial');
      const reporting=arm.startsWith('TP4')?['solver','challenger']:arm==='TP5c'?['support','opposition']:[];
      const failed=earlier?.result.stages.filter(s=>reporting.includes(s.role) && reportProblem(s));
      assert.ok(failed?.length===1 && earlier.result.headline.cannotComplete &&
        !earlier.result.stages.some(s=>s.role==='adjudicator') &&
        failed[0].dispatched===1 && !earlier.result.priorAttempts &&
        (['length','invalid-json'].includes(failed[0].stop) || failed[0].usable) &&
        !prior.some(r=>r.arm.startsWith('TP4') && !r.result.headline.cannotComplete && !miss(r.result)),
        'No eligible third-role delivery stop');
      [deliveryStop]=failed;
    } else assert.ok(!earlier,'Repeated profile on one reply');
    assert.ok(!successful(all).length && !simplerPair(all).length,'A verified pair ends the search');
    // A disputed but ultimately correct number justifies testing the opposite
    // assertion once. This is a new reply, never a rerun of the first one.
    if(arm==='TP3' && all.length) {
      assert.ok(all.length===1 && correct(all[0].result) &&
        all[0].result.stages.some(s=>s.role==='reconciler'),'No unresolved screening lead');
    }
    const primary=all.find(r=>r.arm==='TP3' && miss(r.result))?.replyId??steps[0].replyId;
    const control=arm!=='TP3' && replyId!==primary;
    if (control) {
      assert.ok((transfer || arm.startsWith('TP5')) && all.some(r=>r.arm===arm && !!r.bare===!!bare && !!r.scan===!!scan && !!r.original===!!original && !!r.deep===!!deep && correct(r.result)),'Unqualified control');
    } else if(arm!=='TP3'){
      assert.ok(prior.some(r=>r.arm==='TP3' && miss(r.result)),'TP3 must miss first');
      if (!delivery) assert.ok(prior.filter(r=>r.arm.startsWith('TP4')).every(r=>
        miss(r.result) || (transfer && r.scan && miss(lastVerdict(r.result))) || r.result.stages.at(-1)?.stop==='length'),
        'Stop after a TP4 correction or interruption');
      if(!transfer) assert.ok(!prior.some(r=>r.arm.startsWith('TP5') && correct(r.result) &&
        !all.some(b=>b.replyId!==replyId && b.arm===r.arm)),'Run the qualified control first');
      if(arm.startsWith('TP5'))assert.ok(['TP4a','TP4b'].every(p=>prior.some(r=>r.arm===p&&miss(r.result))),'Both TP4s must miss first');
    }
    const invoke=async(role,request)=>{
      const input=formattedRoles.has(role)?formatAssessment(request):request;
      if(bare && earlier && role!=='adjudicator'){
        const stage=earlier.result.stages.find(s=>s.role===role);
        assert.ok(stage?.usable && matchesAssessment(stage,request),'Changed assessment before format change');
        return {...stage,reused:true,dispatched:0};
      }
      const priorStage=earlier?.result.stages.find(s=>s.role===role);
      const keep=delivery ? priorStage!==deliveryStop : (deep || (original && arm==='TP5a')) && role!=='adjudicator';
      if(keep && priorStage){
        assert.ok(priorStage.usable && matchesAssessment(priorStage,request),'Changed earlier role');
        return {...priorStage,reused:true,dispatched:0};
      }
      if(['tester','independent','solver'].includes(role)){
        const sources=previous?.runs.find(r=>r.id===replyId);
        if(sources)assert.equal(sources.revision,f.revision);
        const pool=[...all.flatMap(r=>r.result.stages),...Object.values(sources?.byName??{}).flatMap(r=>r.stages)];
        const stage=pool.find(s=>s.role===role && s.usable && s.settings.model===settings.model &&
          s.settings.temperature===settings.temperature && matchesAssessment(s,request) &&
          (role==='solver'?validSolution(request,s.answer):usableTester(f,s)));
        if(stage){
          validateInventoryCall({...stage,dispatched:1},role,input,role==='solver'?stage.revision:f.revision,stage.settings.outputLimit);
          return {...stage,reused:true,dispatched:0};
        }
      }
      // Select the earlier delivery experiment's larger answer budget up
      // front. A format change is only available for a stopped third role.
      const changed=role===deliveryStop?.role;
      const longReport=Boolean(extended && ['solver','challenger'].includes(role));
      const alternate=(longReport && extended!=='json') || (changed && deliveryStop.settings.responseFormat==='json_object');
      const deepJudge=Boolean(deep && role==='adjudicator');
      const cap=deepJudge?2048:changed||longReport?8192:outputLimit;
      const key=[replyId,arm,role].join('-')+(bare?'-scan-v3.1':scan?'-scan-v3':original?'-v1':deepJudge?'-judge-16384':'')+(alternate?'-default-8192':(changed||longReport)?'-json-8192':'');
      if(changed)assert.ok(matchesAssessment(deliveryStop,request),'Changed stopped request');
      // Allocate the evidence index before awaiting either sibling.
      const index=calls.length;
      calls.push(null);
      const row=await fetchCall({key,revision:f.revision,role,request,input,settings,cap,alternate,deepJudge,step});
      assert.equal(row.key,key);
      validateInventoryCall(row,role,input,f.revision,cap);
      assert.deepEqual(row.settings,{model:settings.model,temperature:settings.temperature,
        ...(formattedRoles.has(role)&&{formatRevision}),outputLimit:cap,perCallLimit,retries:0,...(deepJudge && {reasoningLimit:16384}),responseFormat:alternate||deepJudge?'default':'json_object'});
      calls[index]=row;
      return {...row,id:key,input};
    };
    invoke.concurrent=step.parallel===true;
    const result=await assess(f,arm,invoke,original,scan,bare);
    if(earlier && (original||deep||scan)){
      earlier.delivery=!!delivery;
      earlier.bare=!!bare;
      earlier.scan=!!scan;
      result.previousRevision=earlier.result;
      earlier.result=result;
      earlier.original=!!original;
      earlier.deep=!!deep;
    } else if(earlier){
      result.priorAttempts=earlier.result.stages.filter(s=>!s.reused);
      earlier.result=result;
    } else all.push({replyId,arm,result,...(original&&{original}),...(deep&&{deep}),...(scan&&{scan}),...(bare&&{bare})});
  }
  return {id:c.id,steps,calls,all,revisions:c.fixtures.map(f=>f.revision)};
}

function simplerPair(rows) {
  return rows.filter(r=>r.scan && r.arm.startsWith('TP4') && correct(r.result) &&
    rows.some(s=>s.replyId!==r.replyId && s.arm===r.arm && s.scan && correct(s.result)))
    .slice(0,1).map(r=>r.arm);
}

function successful(rows) {
  return rows.filter(r=>r.arm.startsWith('TP5') && correct(r.result) &&
    rows.some(other=>other.replyId!==r.replyId && other.arm===r.arm && other.result.profile.adjudication===r.result.profile.adjudication &&
      other.result.stages.at(-1).settings.reasoningLimit===r.result.stages.at(-1).settings.reasoningLimit && correct(other.result))).slice(0,1).map(r=>r.arm);
}

export async function captureTarget(c,steps,screens,adapter,dir,log=()=>{},alternateAdapter,judgeAdapter) {
  mkdirSync(dir,{recursive:true});
  const stamp=batchIntervals();
  // Retain the original schedule on resume. A historical serial failure
  // must never trigger an extra paid sibling just because capacity changed.
  const files=new Set(readdirSync(dir));
  const scheduled=steps.map(step=>{
    const prefix=step.replyId+'-'+step.arm+'-';
    const saved=[...files].filter(name=>name.startsWith(prefix));
    for(const name of saved)if(name.endsWith('.started'))
      assert.ok(files.has(name.slice(0,-8)+'.json'),'Unconfirmed dispatch '+name);
    const {parallel,...plan}=step;
    const existing=saved.filter(name=>name.endsWith('.json')).map(name=>read(new URL(name,dir)));
    const previous=existing.find(row=>row.stepId===fingerprint(plan));
    const legacy=existing.some(row=>!row.stepId);
    const concurrent=previous?previous.parallel:!legacy && twoSlots(adapter);
    return concurrent?{...plan,parallel:true}:plan;
  });
  return targetedStudy(c,scheduled,screens,async({key,revision,role,request,input,settings,cap,alternate,deepJudge,step})=>{
    const file=new URL(key+'.json',dir);
    if(existsSync(file))return read(file);
    const provider=deepJudge?judgeAdapter:alternate?alternateAdapter:adapter;
    if(!provider?.run)throw Error('Missing call '+key);
    const preview=provider.preview(input,cap);
    assert.equal(preview.model,settings.model);
    assert.equal(preview.temperature,settings.temperature);
    assert.equal(preview.max_tokens,cap);
    const responseFormat=preview.response_format?.type??'default';
    assert.equal(responseFormat,alternate||deepJudge?'default':'json_object');
    if(deepJudge)assert.equal(preview.reasoning.max_tokens,16384);
    writeFileSync(new URL(key+'.started',dir),new Date().toISOString(),{flag:'wx'});
    const stage=await completion(provider,{id:randomUUID(),role,input:request,outputLimit:cap,timeoutMs:300000});
    const {parallel=false,...plan}=step;
    const row={key,revision,stepId:fingerprint(plan),parallel,...captureCall(stage),...stamp(stage),settings:{...stage.settings,responseFormat,...(deepJudge && {reasoningLimit:16384})}};
    writeFileSync(file,JSON.stringify(row,null,2)+'\n',{flag:'wx'});
    log(row);
    return row;
  });
}

export function freezeTargets(studies) {
  const evidence=studies.map(({id,steps,revisions,calls})=>({id,steps,revisions,calls}));
  return {schema,evidence,checksum:fingerprint(evidence)};
}

export async function replayTargets(archive=read(targetArchive),sources) {
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed TC6 study');
  const screens=sources??await replayStudies();
  const studies=[];
  archive.evidence.forEach(({id},i)=>assert.equal(probes[i]?.id,id,'Unexpected probe order'));
  // All first screens preceded the later, opt-in scan comparison.
  const resumed=entry=>entry.steps.some(s=>s.scan);
  for(const {id,steps,revisions,calls} of [...archive.evidence].sort((a,b)=>Number(resumed(a))-Number(resumed(b)))){
    assert.ok(!studies.some(s=>successful(s.all).length),'A verified pair ends the search');
    const c=probes.find(p=>p.id===id);
    assert.deepEqual(c.fixtures.map(f=>f.revision),revisions,'Changed probe');
    const saved=new Map(calls.map(row=>[row.key,row]));
    const study=await targetedStudy(c,steps,screens,({key})=>{
      assert.ok(saved.has(key),'Missing assessment '+key);
      const row=saved.get(key);
      saved.delete(key);
      return row;
    });
    assert.equal(saved.size,0);
    assert.equal(study.calls.length,calls.length);
    studies.push(study);
  }
  return archive.evidence.map(e=>studies.find(s=>s.id===e.id));
}

function priorReports(result) {
  const attempts=[];
  for(let r=result;r;r=r.previousRevision) if(r.priorAttempts)attempts.unshift(r.priorAttempts);
  return attempts.flatMap(list=>list.map(s=>({role:s.role,stop:reportProblem(s)??'retained',
    tokens:s.usage?.total,calls:s.dispatched})));
}

function historyOf(result){
  const trials=[];
  for(let prev=result.previousRevision;prev;prev=prev.previousRevision) {
    trials.unshift({revision:prev.profile.adjudication,assessment:prev.headline.cannotComplete?'Incomplete':prev.headline.assessment,
      problem:prev.problem??null,
      incremental:prev.cost.incremental,limit:prev.stages.at(-1).settings.reasoningLimit??null});
  }
  return trials;
}

// A stopped revision cannot erase a completed miss or serve as a new one.
// Only the current, completed revisions may qualify a matched control.
function previouslyMissed(r){
  for(let trial=r;trial;trial=trial.previousRevision)if(miss(trial))return true;
  return false;
}

function lastVerdict(r){
  while(r?.headline.cannotComplete && r.previousRevision)r=r.previousRevision;
  return r;
}

export function targetSummary(studies) {
  const rows=studies.flatMap(({all})=>all.map(({replyId,arm,result:r})=>({
    replyId,arm,revision:r.profile.adjudication??r.profile.setup,
    outcome:r.headline.cannotComplete?'Incomplete':correct(r)?'Correct':miss(r)?r.headline.assessment:'Field issue',
    problem:r.problem??null,fields:r.errors??r.differences,
    history:historyOf(r),reasoningLimit:r.stages.at(-1).settings.reasoningLimit??null,
    priorStops:priorReports(r),
    reused:r.stages.filter(s=>s.reused).map(s=>s.id),
    incremental:r.cost.incremental,standalone:r.cost.standalone
  })));
  const calls=studies.flatMap(s=>s.calls);
  const missingUsage=calls.filter(c=>!c.usage && c.dispatched!==0).length;
  const measuredTokens=calls.reduce((n,c)=>n+(c.usage?.total??0),0);
  return {rows,usage:{calls:calls.filter(c=>c.dispatched===1).length,measuredTokens,missingUsage,
    tokens:missingUsage?null:measuredTokens},cases:studies.map(({id,all})=>{
      const simpler=simplerPair(all);
      const verified=simpler.length?simpler:successful(all);
      const missed=arm=>all.some(r=>r.arm===arm && miss(r.result));
      const candidate=!simpler.length && all.some(t=>['TP3','TP4a','TP4b'].every(arm=>
        all.some(r=>r.replyId===t.replyId && r.arm===arm && previouslyMissed(r.result))));
      return {id,verified,candidate,group:simpler.length?'TC5':verified.length?'TC6':candidate?'TC6 candidate':missed('TP3')?'TC5 candidate':'Screened'};
    })};
}

// Overlay only the new profile rows. An untested control has no results.
// Keep the original TP2 trial and its interruption accessible independently.
export function targetRuns(study,screens) {
  const c=probes.find(c=>c.id===study.id);
  const saved=screens.find(s=>s.plan.id===c.id);
  return c.fixtures.map(f=>{
    const prior=saved?.runs.find(r=>r.id===f.id);
    const byName={...prior?.byName};
    for(const {arm,result} of study.all.filter(r=>r.replyId===f.id)){
      assert.ok(!byName[arm],'Cannot replace an existing assessment');
      byName[arm]={...result,differences:result.differences??result.errors};
    }
    return {id:f.id,caseId:c.caseId,revision:f.revision,reference:f.reference,answer:f.answer,...prior,byName};
  });
}

export function withTargets(report,studies,screens) {
  const {cases,rows,usage}=targetSummary(studies);
  const merged=report.cases.slice();
  for(const study of studies) {
    const c=probes.find(c=>c.id===study.id);
    const runs=targetRuns(study,screens);
    const {group,verified}=cases.find(entry=>entry.id===c.id);
    const screened=profileNames.filter(arm=>runs.some(r=>r.byName[arm]));
    const profilesWhere=predicate=>screened.filter(arm=>runs.some(r=>r.byName[arm] && predicate(r.byName[arm])));
    const summary={caseId:c.caseId,group,observed:group,title:c.title,target:'TP3',screened,reviewed:[],fixedBy:verified,
      incorrect:profilesWhere(r=>miss(lastVerdict(r))),unresolved:profilesWhere(r=>r.headline.cannotComplete),
      qualifying:screened.filter(arm=>runs.every(r=>r.byName[arm] && correct(r.byName[arm]))),
      search:rows.filter(row=>runs.some(r=>r.id===row.replyId)),disputed:false};
    const item=discoveryReport([{plan:{id:c.id},summary,runs,calls:study.calls}],probes).cases[0];
    item.paired=screened.every(arm=>runs.every(r=>r.byName[arm] && !r.byName[arm].headline.cannotComplete));
    const index=merged.findIndex(row=>row.caseId===c.caseId);
    if(index<0)merged.push(item);
    else merged[index]=item;
  }
  return {...report,cases:merged,searchUsage:usage};
}
