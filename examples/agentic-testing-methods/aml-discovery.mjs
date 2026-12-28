import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculationRevision,calculatedTP3,formulaRevision,simpleRevision} from './pf3.mjs';
import {fixture,originalAssessment} from './aml-cases.mjs';
import {describe,manifest,screen} from './aml-study.mjs';
import {captureSource,validateAmlCall} from './aml-batch.mjs';
import {budgetFile,formulaFile,simpleFile,inspectBudgetPair,trialSource} from './aml-tp3-budget.mjs';
import {solverFile,firstCompactSolverFile,compactSolverFile,replaySolverTrial} from './aml-tp4a.mjs';
import {firstSimpleAdjudication,simpleAdjudication} from './tp4.mjs';
import {reviewedFile,replayReviewedPair} from './aml-tp4a-review.mjs';
import {formattedRoles} from './profile-capture.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {together} from './profile-parallel.mjs';
import {fingerprint} from './review-evidence.mjs';
import {executionTiming} from './profile-usage.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const sides=['a','b'];
const miss=s=>['False pass','False fail'].includes(s.assessment);
const correct=s=>s.assessment==='Matches' && s.rows.every(r=>r.issue==='Matches');
const levels=['TP0','TP1','TP2','TP3'];

export async function discover(id,through,fetchCall,{originalSides=[],screenSide,tp3Revision=2}={}){
  assert.deepEqual(manifest(),read(new URL('./aml-baseline.json',import.meta.url)));
  assert.ok(levels.includes(through),'Choose a single supported stopping level');
  if(screenSide!==undefined)assert.ok(through==='TP1' && sides.includes(screenSide),'Probe only at TP1');
  const fixtures=sides.map(side=>{
    const f=fixture(id,side);
    return originalSides.includes(side)?{...f,assessment:originalAssessment}:f;
  });
  const calls=new Map(),steps=[];
  for(const code of levels){
    if(steps.length){
      const previous=steps.at(-1).traces;
      assert.ok(previous.some(miss) && previous.every(t=>t.result!=='Incomplete'),
        'No completed preceding verification failure');
    }
    const targets=screenSide && code==='TP1'?fixtures.filter(f=>f.id.endsWith('-'+screenSide)):fixtures;
    const traces=await together(targets.map(f=>async()=>{
      const [result]=await screen(f,async(role,request)=>{
        const revised=tp3Revision===calculationRevision && ['independent','reconciler'].includes(role);
        const key=f.id+'-'+role+(revised?'-calc':'');
        const input=formattedRoles.has(role)?formatAssessment(request):request;
        const prior=calls.get(key);
        const call=prior??await fetchCall({key,role,input,request,revision:f.revision});
        validateAmlCall(call,key,role,input,f.revision);
        assert.equal(call.httpStatus,200);
        assert.ok(!call.outcomeUnknown);
        calls.set(key,call);
        return {...call,id:key,input,...(prior?{reused:true,dispatched:0}:{})};
      },[code],{tp3Revision});
      const summary=describe(f,result);
      const masked=summary.assessment==='Matches'?summary.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field):[];
      const problems=[];
      if(summary.result==='Incomplete'){
        for(const row of summary.rows.filter(r=>r.status==='UNASSESSABLE')){
          const quote=result.stages.at(-1)?.answer?.findings?.find(r=>r.field===row.field)?.quote;
          if(quote && !f.answer[row.field]?.includes(quote))
            problems.push(row.field+' quote “'+quote+'” does not appear in the reply field.');
        }
      }
      const audit=result.profile.setup===calculatedTP3.setup?{
        setup:result.profile.setup,calculations:result.stages.find(s=>s.role==='reconciler')?.input.calculations??[]
      }:{};
      return {...summary,...audit,masked,problems,id:f.id,profile:result.profile.id,
        callIds:result.stages.map(s=>s.id),cost:result.cost.standalone};
    }));
    steps.push({code,traces});
    if(code===through)break;
  }
  const rows=[...calls.values()].sort((a,b)=>a.key.localeCompare(b.key));
  assert.ok(new Set(rows.map(c=>c.settings.model)).size<=1);
  const last=steps.at(-1).traces;
  const group=last.some(s=>s.result==='Incomplete')?'Incomplete':
    last.some(miss)?'TC'+(steps.length+1)+' candidate':
    steps.length===1?'TC1':screenSide?'Partial':last.every(correct)?'TC'+steps.length:'Screened';
  return {id,through,originalSides,screenSide,tp3Revision,revisions:fixtures.map(f=>f.revision),steps,group,calls:rows};
}

// A live operation adds one level only. Replay all earlier inputs from
// their checkpoints before admitting either trace to a paid comparison.
export async function captureScreen(id,through,adapter,dir,log,screenSide){
  assert.notEqual(id,'shared','Use the existing all-profile baseline');
  const requested={TP1:['tester'],TP2:['reviewer'],TP3:['independent','reconciler']}[through];
  assert.ok(requested,'Choose one live discovery level');
  const capture=captureSource(adapter,dir,log);
  return discover(id,through,task=>requested.includes(task.role)?capture(task):
    read(new URL(task.key+'.json',dir)),{screenSide});
}

const legacy='aml-discovery@1',schema='aml-discovery@2';
export const discoveryFile=new URL('./aml-discovery.json',import.meta.url);
export function freezeDiscovery(studies){
  const evidence=studies.map(({id,through,revisions,calls,originalSides,screenSide,tp3Revision})=>({
    id,through,revisions,calls,originalSides,...(tp3Revision===calculationRevision?{tp3Revision}:{}),...(screenSide?{screenSide}:{})
  }));
  return {schema,evidence,checksum:fingerprint(evidence)};
}

export async function replayDiscovery(archive=read(discoveryFile)){
  assert.ok([legacy,schema].includes(archive.schema));
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed discovery archive');
  const studies=[];
  for(const {id,through,revisions,calls,originalSides,screenSide,tp3Revision} of archive.evidence){
    if(tp3Revision!==undefined)assert.ok(archive.schema===schema && through==='TP3' && tp3Revision===calculationRevision);
    if(archive.schema===legacy)assert.ok(originalSides===undefined && screenSide===undefined);
    else assert.ok(Array.isArray(originalSides) && originalSides.every(s=>sides.includes(s)));
    assert.ok(!studies.some(s=>s.id===id),'Repeated family');
    const saved=new Map(calls.map(c=>[c.key,c]));
    assert.equal(saved.size,calls.length,'Duplicate call');
    const study=await discover(id,through,({key})=>{
      const row=saved.get(key);
      assert.ok(row,'Missing discovery call '+key);
      saved.delete(key);
      return row;
    },{originalSides:archive.schema===legacy?sides:originalSides,screenSide,tp3Revision});
    assert.deepEqual(study.revisions,revisions);
    assert.equal(saved.size,0,'Unrequested discovery call');
    studies.push(study);
  }
  return studies;
}

const followupFile=new URL('./aml-followup.json',import.meta.url);
function usage(calls){
  return {calls:calls.filter(c=>c.dispatched===1).length,
    tokens:calls.reduce((n,c)=>n+(c.usage?.total??0),0),missingUsage:calls.filter(c=>!c.usage).length,
    reasoningLimitNotices:calls.filter(c=>c.reasoningLimitReached).length,
    timing:executionTiming(calls)};
}

// A single probe never supplies a result for its untested counterpart.
function unrunTrace(base){
  return {id:base.id,expected:base.expected,result:'Not run',assessment:'Not run',
    rows:base.rows.map(r=>({...r,status:'Not run',issue:'Not run'})),stages:[],callIds:[],
    cost:{calls:0,tokens:0},masked:[],problems:[]};
}

export function discoveryReport(studies){
  const cases=studies.map(({id,group,steps,calls,originalSides})=>{
    const profiles=Object.fromEntries(steps.map(({code,traces})=>[code,Object.fromEntries(sides.map(side=>{
      const target='aml-'+id+'-'+side;
      const t=traces.find(t=>t.id===target);
      if(t)return [side,{...t,instructions:code==='TP0'?null:originalSides.includes(side)?'Original':'Clarified'}];
      const base=steps[0].traces.find(t=>t.id===target);
      return [side,unrunTrace(base)];
    }))]));
    return {id,group,profiles,calls:Object.fromEntries(calls.map(c=>[c.key,c])),review:'Not run'};
  });
  return {cases,usage:usage(studies.flatMap(s=>s.calls))};
}

// The original archive is immutable. Replace only incomplete attempts in
// the displayed comparison. Report their historical cost exactly once.
export async function currentDiscovery(archive=read(followupFile)){
  const original=discoveryReport(await replayDiscovery());
  const next=discoveryReport(await replayDiscovery(archive));
  const cases=new Map(original.cases.map(c=>[c.id,c]));
  const fresh=[];
  for(const study of next.cases){
    const prior=cases.get(study.id);
    if(prior){
      assert.equal(prior.group,'Incomplete');
      assert.equal(study.profiles.TP2,undefined);
      assert.ok(study.profiles.TP1);
      study.previous={};
      for(const side of sides){
        const trace=prior.profiles.TP1[side],updated=study.profiles.TP1[side];
        const key=trace.callIds[0];
        if(trace.result==='Incomplete'){
          assert.ok(trace.problems.length && updated.instructions==='Clarified');
          study.previous[side]={trace,call:prior.calls[key]};
          fresh.push(study.calls[key]);
        }else{
          assert.deepEqual(study.calls[key],prior.calls[key],'Changed completed counterpart');
        }
      }
    }else{
      assert.notEqual(study.id,'shared','The all-profile baseline remains separate');
      fresh.push(...Object.values(study.calls));
    }
    cases.set(study.id,study);
  }
  return {cases:[...cases.values()],usage:usage([...original.cases.flatMap(c=>Object.values(c.calls)),...fresh]),
    followup:usage(fresh),
    tp3Additional:usage(fresh.filter(c=>c.role==='independent' || c.role==='reconciler'))};
}

// A transfer keeps the original tester and preceding gate, replacing only
// the blind assessment and any reconciliation. The first TP3 is historical.
export async function rerunCalculatedTP3(previous,fetchCall){
  const {id,profiles,calls}=previous;
  assert.ok(profiles.TP3 && sides.some(side=>miss(profiles.TP3[side])),'Expected a prior TP3 verification error');
  return discover(id,'TP3',task=>{
    if(['tester','reviewer'].includes(task.role))return calls[task.key];
    assert.ok(['independent','reconciler'].includes(task.role));
    return fetchCall(task);
  },{tp3Revision:calculationRevision});
}

export const tp3TransferFile=new URL('./aml-tp3-calculation.json',import.meta.url);

// Keep the original comparison intact and link the extra calls to the exact
// source stages. A promotion never republishes or charges the saved reads.
export function freezeTransfer(previous,study){
  assert.equal(study.id,previous.id);
  assert.equal(study.tp3Revision,calculationRevision);
  const calls=study.calls.filter(c=>!previous.calls[c.key]);
  const body={setup:calculatedTP3.setup,id:study.id,source:fingerprint(previous.calls),calls};
  return {...body,checksum:fingerprint(body)};
}

export async function calculationDiscovery(archive=read(tp3TransferFile)){
  const {checksum,...body}=archive;
  assert.equal(checksum,fingerprint(body),'Changed calculation capture');
  assert.equal(body.setup,calculatedTP3.setup);
  const report=await currentDiscovery();
  const prior=report.cases.find(s=>s.id===body.id);
  assert.ok(prior && fingerprint(prior.calls)===body.source,'Changed source assessments');
  const remaining=new Map(body.calls.map(c=>[c.key,c]));
  assert.equal(remaining.size,body.calls.length,'Duplicate calculation call');
  const study=await rerunCalculatedTP3(prior,({key})=>{
    assert.ok(remaining.has(key),'Missing calculation call '+key);
    const row=remaining.get(key);
    remaining.delete(key);
    return row;
  });
  assert.equal(remaining.size,0,'Unused calculation calls');
  const [updated]=discoveryReport([study]).cases;
  // Only replace the current TP3 display. Previous findings remain inspectable.
  prior.previousTP3={group:prior.group,profiles:prior.profiles.TP3,
    calls:Object.fromEntries(Object.entries(prior.calls).filter(([,c])=>['independent','reconciler'].includes(c.role)))};
  prior.profiles.TP3=updated.profiles.TP3;
  prior.group=updated.group;
  prior.calls=updated.calls;
  report.calculationAdditional=usage(body.calls);
  report.usage=usage(historyCalls(report));
  return report;
}

function historyCalls(report){
  return report.cases.flatMap(c=>[
    ...Object.values(c.calls),...Object.values(c.previousTP3?.calls??{}),
    ...[c.budgetTrial,c.formulaTrial].flatMap(trial=>
      Object.values(trial?.traces??{}).map(t=>t.call)),
    ...Object.values(c.previous??{}).map(p=>p.call)
  ]);
}

// Each trial binds to the previous evidence. No prior answers or reference
// data are included in either independent request.
function readTrial(report,archive,revision){
  const {checksum,...body}=archive;
  assert.equal(checksum,fingerprint(body),'Changed budget capture');
  const source=report.cases.find(c=>c.id===body.id);
  assert.ok(source,'Unknown trial');
  assert.equal(trialSource(source,revision),body.source,'Changed source assessments');
  const {pair,executable}=inspectBudgetPair(source,body.calls,revision);
  const trial={executable,reconciled:false,traces:Object.fromEntries(
    pair.map(({side,first,call,calculation,request})=>[side,{reused:first.key,call,calculation,
      disputed:request?.requirements.map(r=>r.field)??[]}]))};
  return {source,trial};
}

export async function budgetDiscovery(archive=read(budgetFile)){
  const report=await calculationDiscovery();
  const {source,trial}=readTrial(report,archive,calculationRevision);
  source.budgetTrial=trial;
  report.budgetAdditional=usage(archive.calls);
  report.usage=usage(historyCalls(report));
  return report;
}

export async function formulaDiscovery(archive=read(formulaFile)){
  const report=await budgetDiscovery();
  const {source,trial}=readTrial(report,archive,formulaRevision);
  source.formulaTrial=trial;
  report.formulaAdditional=usage(archive.calls);
  report.usage=usage(historyCalls(report));
  return report;
}

// Compare with the original TP3 error without replacing the later correction
// or promoting a case that the current TP3 already verified.
async function attachSolver(report,archive,adjudication){
  const source=report.cases.find(c=>c.id===archive.id);
  assert.ok(source?.previousTP3,'Missing original TP3 comparison');
  const [b,a]=await replaySolverTrial(source,archive,adjudication);
  source.profiles.TP4a={a:a??unrunTrace(source.profiles.TP0.a),b};
  for(const call of archive.calls){
    assert.ok(!source.calls[call.key],'Duplicate solver history');
    source.calls[call.key]=call;
  }
  report.usage=usage(historyCalls(report));
}

export async function solverDiscovery(archive=read(solverFile)){
  const report=await formulaDiscovery();
  await attachSolver(report,archive);
  report.solverAdditional=usage(archive.calls);
  return report;
}

export async function firstCompactSolverDiscovery(archive=read(firstCompactSolverFile)){
  const report=await simpleDiscovery();
  const source=report.cases.find(c=>c.id===archive.id);
  assert.ok(source?.profiles.TP4a,'Missing earlier solver trial');
  source.previousTP4a=source.profiles.TP4a;
  await attachSolver(report,archive,firstSimpleAdjudication);
  source.firstCompactTP4a=source.profiles.TP4a;
  report.firstCompactSolverAdditional=usage(archive.calls);
  return report;
}

export async function compactSolverDiscovery(archive=read(compactSolverFile)){
  const report=await firstCompactSolverDiscovery();
  assert.ok(report.cases.find(c=>c.id===archive.id)?.firstCompactTP4a,'Missing compact solver trial');
  await attachSolver(report,archive,simpleAdjudication);
  report.compactSolverAdditional=usage(archive.calls);
  return report;
}

export async function reviewedDiscovery(archive=read(reviewedFile)){
  const report=await compactSolverDiscovery();
  const source=report.cases.find(c=>c.id===archive.id);
  assert.ok(source?.firstCompactTP4a,'Missing earlier compact comparison');
  source.compactTP4a=source.profiles.TP4a;
  source.profiles.TP4a=await replayReviewedPair(source,archive);
  source.review='TP4a only';
  for(const call of archive.calls){
    assert.ok(!source.calls[call.key],'Duplicate call in review history');
    source.calls[call.key]=call;
  }
  report.checkedSolverAdditional=usage(archive.calls.filter(c=>!c.role.startsWith('result-')));
  report.rp1Additional=usage(archive.calls.filter(c=>c.role.startsWith('result-')));
  report.usage=usage(historyCalls(report));
  return report;
}

export async function simpleDiscovery(archive=read(simpleFile)){
  const report=await solverDiscovery();
  const {source,trial}=readTrial(report,archive,simpleRevision);
  source.simpleTrial=trial;
  const extra=[...archive.calls,...(archive.review?.resolutions??[])];
  if(archive.review){
    assert.ok(trial.executable,'Both expressions must evaluate before reconciliation');
    assert.equal(archive.review.reviewed,fingerprint(sides.map(side=>trial.traces[side].calculation)));
    const remaining=new Map(archive.review.resolutions.map(c=>[c.key,c]));
    assert.equal(remaining.size,archive.review.resolutions.length,'Duplicate reconciliation');
    const profiles={};
    for(const side of sides){
      const trace=trial.traces[side],first=source.calls[trace.reused];
      const f=fixture(source.id,side);
      const [result]=await screen(f,(role,request)=>{
        const input=formatAssessment(request);
        const key=role==='tester'?first.key:role==='independent'?trace.call.key:
          trace.call.key.replace('-independent-calc-','-reconciler-calc-');
        const call=role==='tester'?first:role==='independent'?trace.call:remaining.get(key);
        assert.ok(call,'Missing '+role+' for '+side);
        validateAmlCall(call,key,role,input,f.revision);
        if(role==='reconciler'){
          assert.deepEqual(call.settings,first.settings);
          assert.ok(call.dispatched===1 && call.httpStatus===200 && !call.outcomeUnknown);
          assert.deepEqual(request.calculations,[trace.calculation]);
          remaining.delete(key);
          trace.resolution=call;
        }
        return {...call,id:key,input,...(role==='tester'?{reused:true,dispatched:0}:{})};
      },['TP3'],{tp3Revision:simpleRevision});
      const summary=describe(f,result);
      profiles[side]={...summary,id:f.id,setup:result.profile.setup,profile:result.profile.id,
        callIds:result.stages.map(s=>s.id),calculations:[trace.calculation],cost:result.cost.standalone,
        masked:summary.assessment==='Matches'?result.differences:[],problems:[]};
    }
    assert.equal(remaining.size,0,'Unexpected reconciliation');
    trial.reconciled=archive.review.resolutions.length>0;
    trial.profiles=profiles;
    if(sides.every(side=>profiles[side].result!=='Incomplete')){
      source.calculatorTP3=source.profiles.TP3;
      source.profiles.TP3=profiles;
    }
  }
  for(const call of extra)source.calls[call.key]=call;
  report.simpleAdditional=usage(extra);
  report.usage=usage(historyCalls(report));
  return report;
}
