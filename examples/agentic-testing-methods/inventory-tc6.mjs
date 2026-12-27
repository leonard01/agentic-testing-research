import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {batchIntervals,formattedRoles,validateInventoryCall} from './inventory-archive.mjs';
import {compareProfiles,testingProfiles} from './paired-profiles.mjs';
import {runTP4,runTP4b,calculationAdjudication,usableTester,validSolution} from './tp4.mjs';
import {runTP5,auditedTP5b,auditedTP5c,tp5Profiles} from './tp5.mjs';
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

async function assess(f,arm,invoke) {
  if(arm==='TP3') return (await compareProfiles(f,invoke,[testingProfiles[3].id]))[0];
  if(arm==='TP4a'||arm==='TP4b')return (arm==='TP4a'?runTP4:runTP4b)(f,invoke,calculationAdjudication);
  const profile=[auditedTP5b,auditedTP5c,tp5Profiles[0]].find(p=>p.configuration===arm);
  assert.ok(profile,'Unknown profile');
  return runTP5(f,invoke,profile);
}

// A single named path on one trace at a time. Use matching, valid blind reads
// from earlier screens. Only a task-only solver can span opposite replies.
export async function targetedStudy(c,steps,screens,fetchCall) {
  assert.ok(steps.length>0);
  const previous=screens.find(s=>s.plan.id===c.id);
  const settings=screens.flatMap(s=>s.calls).find(x=>x.usable).settings;
  const all=[],calls=[];
  for (const {replyId,arm,delivery} of steps) {
    const f=c.fixtures.find(f=>f.id===replyId);
    assert.ok(f && !previous?.summary.disputed);
    const prior=all.filter(r=>r.replyId===replyId);
    const earlier=prior.find(r=>r.arm===arm);
    if(delivery){
      // A separate format / answer-budget experiment is eligible only when
      // the third role did not produce an assessable report. Never replace
      // a verdict, an uncertainty, a timeout or an unconfirmed dispatch.
      const last=earlier?.result.stages.at(-1);
      assert.ok(arm.startsWith('TP4') && earlier?.result.headline.cannotComplete &&
        earlier.result.stages.length===3 && last.dispatched===1 && !earlier.result.priorAttempts &&
        (['length','invalid-json'].includes(last.stop) ||
          last.role==='challenger' && last.usable && !Array.isArray(last.answer.findings)) &&
        !prior.some(r=>r.arm.startsWith('TP4') && !r.result.headline.cannotComplete && !miss(r.result)),
        'No eligible third-role delivery stop');
    } else assert.ok(!earlier,'Repeated profile on one reply');
    assert.ok(!successful(all).length,'A verified pair ends the search');
    // A disputed but ultimately correct number justifies testing the opposite
    // assertion once. This is a new reply, never a rerun of the first one.
    if(arm==='TP3' && all.length) {
      assert.ok(all.length===1 && correct(all[0].result) &&
        all[0].result.stages.some(s=>s.role==='reconciler'),'No unresolved screening lead');
    }
    const primary=all.find(r=>r.arm==='TP3' && miss(r.result))?.replyId??steps[0].replyId;
    const control=arm!=='TP3' && replyId!==primary;
    if (control) {
      assert.ok(arm.startsWith('TP5') && all.some(r=>r.arm===arm && correct(r.result)),'Unqualified control');
    } else if(arm!=='TP3'){
      assert.ok(prior.some(r=>r.arm==='TP3' && miss(r.result)),'TP3 must miss first');
      if (!delivery) assert.ok(prior.filter(r=>r.arm.startsWith('TP4')).every(r=>
        miss(r.result) || r.result.stages.at(-1)?.stop==='length'),
        'Stop after a TP4 correction or interruption');
      assert.ok(!prior.some(r=>r.arm.startsWith('TP5') && correct(r.result) &&
        !all.some(b=>b.replyId!==replyId && b.arm===r.arm)),'Run the qualified control first');
      if(arm.startsWith('TP5'))assert.ok(['TP4a','TP4b'].every(p=>prior.some(r=>r.arm===p&&miss(r.result))),'Both TP4s must miss first');
    }
    const result=await assess(f,arm,async(role,request)=>{
      const input=formattedRoles.has(role)?formatAssessment(request):request;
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
      const alternate=Boolean(delivery && role===earlier.result.stages[2].role);
      const cap=alternate?8192:outputLimit;
      const key=[replyId,arm,role].join('-')+(alternate?'-default-8192':'');
      if(alternate)assert.ok(matchesAssessment(earlier.result.stages[2],request),'Changed stopped request');
      const row=await fetchCall({key,revision:f.revision,role,request,input,settings,cap,alternate});
      assert.equal(row.key,key);
      validateInventoryCall(row,role,input,f.revision,cap);
      assert.deepEqual(row.settings,{model:settings.model,temperature:settings.temperature,
        ...(formattedRoles.has(role)&&{formatRevision}),outputLimit:cap,perCallLimit,retries:0,responseFormat:alternate?'default':'json_object'});
      calls.push(row);
      return {...row,id:key,input};
    });
    if(earlier){
      result.priorAttempts=[earlier.result.stages[2]];
      earlier.result=result;
    } else all.push({replyId,arm,result});
  }
  return {id:c.id,steps,calls,all,revisions:c.fixtures.map(f=>f.revision)};
}

function successful(rows) {
  return rows.filter(r=>r.arm.startsWith('TP5') && correct(r.result) &&
    rows.some(other=>other.replyId!==r.replyId && other.arm===r.arm && correct(other.result))).slice(0,1).map(r=>r.arm);
}

export async function captureTarget(c,steps,screens,adapter,dir,log=()=>{},alternateAdapter) {
  mkdirSync(dir,{recursive:true});
  const stamp=batchIntervals();
  return targetedStudy(c,steps,screens,async({key,revision,role,request,input,settings,cap,alternate})=>{
    const file=new URL(key+'.json',dir);
    if(existsSync(file))return read(file);
    const provider=alternate?alternateAdapter:adapter;
    if(!provider?.run)throw Error('Missing call '+key);
    const preview=provider.preview(input,cap);
    assert.equal(preview.model,settings.model);
    assert.equal(preview.temperature,settings.temperature);
    assert.equal(preview.max_tokens,cap);
    const responseFormat=preview.response_format?.type??'default';
    assert.equal(responseFormat,alternate?'default':'json_object');
    writeFileSync(new URL(key+'.started',dir),new Date().toISOString(),{flag:'wx'});
    const stage=await completion(provider,{id:randomUUID(),role,input:request,outputLimit:cap,timeoutMs:300000});
    const row={key,revision,...captureCall(stage),...stamp(stage),settings:{...stage.settings,responseFormat}};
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
  for(const {id,steps,revisions,calls} of archive.evidence){
    assert.ok(!studies.some(s=>successful(s.all).length),'A verified pair ends the search');
    const c=probes[studies.length];
    assert.equal(c?.id,id,'Unexpected probe order');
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
  return studies;
}

export function targetSummary(studies) {
  const rows=studies.flatMap(({all})=>all.map(({replyId,arm,result:r})=>({
    replyId,arm,revision:r.profile.adjudication??r.profile.setup,
    outcome:r.headline.cannotComplete?'Incomplete':correct(r)?'Correct':miss(r)?r.headline.assessment:'Field issue',
    problem:r.problem??null,fields:r.errors??r.differences,
    priorStops:r.priorAttempts?.map(s=>({role:s.role,stop:s.usable?'missing findings':s.stop,tokens:s.usage?.total,calls:s.dispatched}))??[],
    reused:r.stages.filter(s=>s.reused).map(s=>s.id),
    incremental:r.cost.incremental,standalone:r.cost.standalone
  })));
  const calls=studies.flatMap(s=>s.calls);
  const missingUsage=calls.filter(c=>!c.usage && c.dispatched!==0).length;
  const measuredTokens=calls.reduce((n,c)=>n+(c.usage?.total??0),0);
  return {rows,usage:{calls:calls.filter(c=>c.dispatched===1).length,measuredTokens,missingUsage,
    tokens:missingUsage?null:measuredTokens},cases:studies.map(({id,all})=>{
      const verified=successful(all);
      const missed=arm=>all.some(r=>r.arm===arm && miss(r.result));
      const candidate=all.some(t=>['TP3','TP4a','TP4b'].every(arm=>
        all.some(r=>r.replyId===t.replyId && r.arm===arm && miss(r.result))));
      return {id,verified,candidate,group:verified.length?'TC6':candidate?'TC6 candidate':missed('TP3')?'TC5 candidate':'Screened'};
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
      incorrect:profilesWhere(miss),unresolved:profilesWhere(r=>r.headline.cannotComplete),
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
