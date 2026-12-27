import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { discoveryReport } from './inventory-screen.mjs';
import { describeResult } from './inventory-report.mjs';
import { profileNames } from './profile-catalogue.mjs';
import { percentChange } from './profile-timing.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { captureCall } from './tp4-pilot.mjs';
import { fingerprint } from './review-evidence.mjs';
import { batchIntervals, validateInventoryCall } from './inventory-archive.mjs';
import { matchesAssessment, perCallLimit, profileOutputLimit } from './profile-policy.mjs';
import { challenges } from './inventory-discovery.mjs';
import { runTP5, auditedTP5b, auditedTP5c } from './tp5.mjs';
import { replayStudies } from './inventory-tp5.mjs';

const profiles = [auditedTP5b,auditedTP5c];
const answerLimit = 4096;
const read=file=>JSON.parse(readFileSync(file,'utf8'));

export async function auditTrial(source,replyId,arm,fetchCall,format='default') {
  assert.ok(['default','json_object'].includes(format),'Unknown response format');
  const extra=format==='json_object'?{responseFormat:format}:{};
  const profile=profiles.find(p=>p.configuration===arm);
  assert.ok(profile && source?.summary.tp5,'Expected a recorded TP5 study');
  const run=source.runs.find(r=>r.id===replyId);
  const fixture=challenges.find(c=>c.id===source.plan.id).fixtures.find(f=>f.id===replyId);
  assert.ok(fixture && run && fixture.revision===run.revision,'Invalid study trace');
  const original=run.byName[arm];
  assert.equal(original.profile.id,profile.id);
  const roles=arm==='TP5b'?['tester','independent','solver']:['tester','independent'];
  const settings=original.stages[0].settings;
  const basis=fingerprint(original.stages.map(s=>[s.id,s.inputKey,s.settings,s.answer]));
  const added=[];
  const result=await runTP5(fixture,async (role,input)=>{
    const i=roles.indexOf(role);
    if (i>=0) {
      const prior=original.stages[i];
      assert.ok(prior?.role===role && prior.usable && matchesAssessment(prior,input),'Incompatible earlier assessment');
      assert.equal(prior.settings.model,settings.model);
      assert.equal(prior.settings.temperature,settings.temperature);
      validateInventoryCall({...prior,dispatched:1},role,prior.input,
        role==='solver'?source.runs[0].revision:fixture.revision);
      return {...prior,reused:true,dispatched:0};
    }
    const key=[replyId,arm,profile.adjudication,role].join('-')+(format==='default'?'':'-json');
    const row=await fetchCall({key,basis,input,role,revision:run.revision,settings});
    assert.equal(row.key,key);
    assert.equal(row.basis,basis,'Changed source assessments');
    validateInventoryCall(row,role,input,run.revision,answerLimit);
    assert.deepEqual(row.settings,{model:settings.model,temperature:settings.temperature,
      outputLimit:answerLimit,perCallLimit,retries:0,...extra});
    added.push(row);
    return {...row,id:key,input};
  },profile);
  const judge=result.stages.find(s=>s.role==='adjudicator');
  const correct=!result.headline.cannotComplete && result.headline.assessment==='Matches reviewed outcome'
    && result.errors.length===0 && result.checks.every(c=>['PASS','FAIL'].includes(c.methods.agentOnly.status)
      && c.verdict.status===c.reference.status);
  const comparable=judge && !result.headline.cannotComplete && !original.headline.cannotComplete;
  const delta=key=>comparable?percentChange(result.cost.standalone[key],original.cost.standalone[key]):null;
  return {replyId,arm,format,purpose:source.summary.tp5.purpose,correct,added,result,
    calculations:judge?.input.calculations??[],original:original.headline,
    tokenChange:delta('tokens'),timeChange:delta('elapsedMs')};
}

// Checkpoint each dispatch separately. Never retry an uncertain or stopped
// request or pay again for a completed role when resuming a study.
export function captureAudit(source,replyId,arm,adapter,dir,progress=()=>{},format='default') {
  mkdirSync(dir,{recursive:true});
  const stamp=batchIntervals();
  return auditTrial(source,replyId,arm,async ({key,basis,input,role,revision,settings})=>{
    const file=new URL(key+'.json',dir);
    if (existsSync(file)) return read(file);
    if (!adapter?.run) throw Error('Missing saved call '+key);
    const request=adapter.preview(input,answerLimit);
    assert.equal(request.model,settings.model);
    assert.equal(request.temperature,settings.temperature);
    assert.equal(request.max_tokens,answerLimit);
    assert.equal(request.response_format?.type??'default',format,'Adapter format mismatch');
    writeFileSync(new URL(key+'.started',dir),new Date().toISOString(),{flag:'wx'});
    const stage=await completion(adapter,{id:randomUUID(),role,input,outputLimit:answerLimit,timeoutMs:300000});
    const row={key,basis,revision,...captureCall(stage),...stamp(stage),settings:{...stage.settings,
      ...(format==='json_object' && {responseFormat:format})}};
    writeFileSync(file,JSON.stringify(row,null,2)+'\n',{flag:'wx'});
    progress(row);
    return row;
  },format);
}

export const auditArchive = new URL('./inventory-tp5bc.json',import.meta.url);
const schema='inventory-tp5bc@1';
export function freezeAudits(rows) {
  const evidence=rows.map(({replyId,arm,added,format})=>({replyId,arm,format,calls:added}));
  return {schema,evidence,checksum:fingerprint(evidence)};
}

export async function replayAudits(archive=read(auditArchive),sources) {
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed TP5b/c evidence');
  const screens=sources ?? await replayStudies();
  const labels=new Set();
  const results=[];
  for (const {replyId,arm,format,calls} of archive.evidence) {
    const source=screens.find(s=>s.runs.some(r=>r.id===replyId));
    assert.ok(['default','json_object'].includes(format));
    const tag=replyId+'-'+arm+'-'+format;
    assert.ok(!labels.has(tag),'Duplicate revised result');
    labels.add(tag);
    const saved=new Map(calls.map(c=>[c.key,c]));
    const trial=await auditTrial(source,replyId,arm,({key})=>{
      assert.ok(saved.has(key),'Missing revised role');
      const row=saved.get(key);
      saved.delete(key);
      return row;
    },format);
    assert.equal(trial.added.length,calls.length);
    assert.equal(saved.size,0);
    if (format==='json_object') {
      const prior=results.find(r=>r.replyId===replyId && r.arm===arm && r.format==='default');
      if (prior) {
        assert.ok(prior.result.headline.cannotComplete && prior.added.length===1 && prior.added[0].stop==='invalid-json',
          'Only an invalid initial reviewer can have a format follow-up');
        assert.equal(prior.added[0].inputKey,trial.added[0].inputKey);
      }
    }
    if (format==='default') assert.ok(!labels.has(replyId+'-'+arm+'-json_object'),'Format follow-up must follow its source');
    results.push(trial);
  }
  return results;
}

export function auditSummary(rows) {
  const comparisons=rows.map(({replyId,arm,format,purpose,result,original,correct,calculations,tokenChange,timeChange})=>{
    const judge=result.stages.find(s=>s.role==='adjudicator');
    const label=h=>h.cannotComplete?'Incomplete':h.assessment==='Matches reviewed outcome'?'Correct':h.assessment;
    return {replyId,arm,format,purpose,original:label(original),correct,tokenChange,timeChange,
      revised:!correct && label(result.headline)==='Correct'?'Field issue':label(result.headline),
      problem:result.problem,differences:result.errors,calculations,
      reused:result.stages.filter(s=>s.reused).map(s=>s.id),
      incremental:result.cost.incremental,standalone:result.cost.standalone,
      findings:judge?.answer?.findings};
  });
  const calls=rows.flatMap(t=>t.added);
  const reused=new Set(comparisons.flatMap(c=>c.reused));
  const sum=f=>calls.every(c=>Number.isFinite(f(c))) ? calls.reduce((s,c)=>s+f(c),0) : null;
  return {comparisons,reused:reused.size,newCalls:sum(c=>c.dispatched),tokens:sum(c=>c.usage?.total),
    measuredTokens:calls.reduce((n,c)=>n+(c.usage?.total??0),0),
    missingUsage:calls.filter(c=>c.dispatched!==0 && !c.usage).length};
}

// Keep original profile trials and costs available for direct comparison.
// Only a single revision on both replies can close a TC6 candidate.
export function discoveryWithAudits(screens,rows) {
  const report=discoveryReport(screens);
  const {comparisons,...cost}=auditSummary(rows);
  report.auditUsage=cost;
  for(const item of report.cases) {
    const source=screens.find(s=>s.summary.caseId===item.caseId);
    const applicable=comparisons.filter(c=>item.trials.some(t=>t.replyId===c.replyId));
    if(!applicable.length)continue;
    item.audits={};
    const corrections=[];
    for(const {configuration:arm} of profiles) {
      const trials=applicable.filter(c=>c.arm===arm);
      if (!trials.length)continue;
      const pair=item.trials.map(t=>trials.findLast(c=>c.replyId===t.replyId));
      const complete=pair.every(r=>r?.correct);
      item.audits[arm]={complete,mixedFormat:complete && pair[0].format!==pair[1].format,issue:pair.some(r=>r?.revised.startsWith('False')),
        outcomes:pair.map(r=>r?.revised??'Not run')};
      if(complete && !item.disputed && item.group==='TC6 candidate' && item.tp5.purpose==='verification')
        corrections.push(arm+' v2');
    }
    if(corrections.length){
      item.originalGroup=item.group;
      item.group=item.observed='TC6';
      item.fixedBy=corrections;
    }
    for(const [index,trial] of item.trials.entries()){
      const original=source.runs[index].byName;
      trial.audits=applicable.filter(c=>c.replyId===trial.replyId).map(c=>{
        const r=rows.find(row=>row.arm===c.arm && row.replyId===c.replyId && row.format===c.format).result;
        const description=describeResult({...r,differences:r.errors},profileNames.indexOf(c.arm),
          profileNames.map(name=>original[name]));
        return {...c,description};
      });
    }
  }
  return report;
}
