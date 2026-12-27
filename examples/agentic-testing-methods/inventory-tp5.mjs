import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fingerprint } from './review-evidence.mjs';
import { formatAssessment, profileOutputLimit, perCallLimit } from './profile-policy.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { captureCall } from './tp4-pilot.mjs';
import { callKey, batchIntervals, formattedRoles, validateInventoryCall } from './inventory-archive.mjs';
import { challenges } from './inventory-discovery.mjs';
import { replayScreens } from './inventory-screen.mjs';
import { compareProfiles } from './paired-profiles.mjs';
import { usableTester,validSolution } from './tp4.mjs';
import { tp5Profiles } from './tp5.mjs';
import { executionTiming } from './profile-usage.mjs';

const read = file=>JSON.parse(readFileSync(file,'utf8'));
export const tp5Archive = new URL('./inventory-tp5.json',import.meta.url);
const schema = 'inventory-tp5@1';
const reusable = new Set(['tester','independent','solver','challenger']);
const failed = r=>!r.headline.cannotComplete && ['False pass','False fail'].includes(r.headline.assessment);
const correct = r=>!r.headline.cannotComplete && r.headline.assessment==='Matches reviewed outcome' && !r.differences.length;

export function studyPurpose(source) {
  if (source?.summary.disputed) throw Error('Disputed case.');
  const runs = source?.runs ?? [];
  if (runs.length===2 && source.summary.group==='TC6 candidate' &&
      runs.some(r=>source.summary.sharedMisses.includes(r.id) &&
        ['TP3','TP4a','TP4b'].every(n=>r.byName[n] && failed(r.byName[n])))) return 'verification';
  if (runs.length===2 && source.summary.group==='TC5' &&
      ['TP4a','TP4b'].some(n=>source.summary.fixedBy.includes(n) &&
        runs.every(r=>r.byName[n] && correct(r.byName[n])))) return 'readiness';
  throw Error('TP5 study requires a TC6 candidate or a TC5 readiness pair.');
}

// Keep this study additive. Validate against the original two traces and physical
// dispatches. A stopped TP4 input is never treated as an assessment.
export async function studyPair(source,fetchCall,{parallel=false}={}) {
  const purpose = studyPurpose(source);
  const {id} = source.plan;
  const {fixtures} = challenges.find(c=>c.id===id);
  const runs = source.runs.map(r=>({...r,byName:{...r.byName}}));
  const original = new Map(source.calls.map(c=>[c.key,c]));
  const owner = fixtures[0];
  const settings = original.get(callKey(owner,'tester')).settings;
  const calls = new Map(), reused = new Set();
  let failure;
  async function stage(f,arm,role,request) {
    if (failure) throw failure;
    const input = formattedRoles.has(role)?formatAssessment(request):request;
    const revision = role==='solver' ? owner.revision : f.revision;
    const oldKey = callKey(f,role);
    const old = reusable.has(role) && original.get(oldKey);
    const eligible = old?.usable && old.inputKey===fingerprint(input) &&
      old.settings.model===settings.model && old.settings.temperature===settings.temperature &&
      old.settings.outputLimit===profileOutputLimit && old.settings.perCallLimit===perCallLimit &&
      old.revision===revision && (role==='solver' ? validSolution(input,old.answer) : usableTester(f,old));
    const key = eligible ? oldKey : callKey(f,role,role==='adjudicator'?arm:'TP5');
    const prior = eligible ? old : calls.get(key);
    if (eligible) reused.add(key);
    // Preserve the solver's stable ownership even with two concurrent traces.
    if (!prior) calls.set(key, Promise.resolve(fetchCall({key,fixture:f,role,request,revision,settings})));
    const row = await (prior || calls.get(key));
    assert.equal(row.key,key);
    validateInventoryCall(row,role,input,revision);
    assert.equal(row.settings.model,settings.model);
    assert.equal(row.settings.temperature,settings.temperature);
    if (!eligible) calls.set(key,row);
    return {...row,id:key,input,...(prior && {reused:true,dispatched:0})};
  }
  for (const profile of tp5Profiles) {
    const arm = profile.configuration;
    const run = async (f,i)=>{
      try {
        assert.equal(f.revision,runs[i].revision);
        const [result] = await compareProfiles(f,(role,input)=>stage(f,arm,role,input),[profile.id]);
        runs[i].byName[arm]=result;
      } catch(error) { failure ??= error; throw error; }
    };
    if (parallel) {
      await Promise.allSettled(fixtures.map(run));
      if (failure) throw failure;
    } else for (const [i,f] of fixtures.entries()) await run(f,i);
  }
  const added = [...calls.values()];
  const summary = structuredClone(source.summary);
  const successful = [], arms = {};
  for (const {configuration:name} of tp5Profiles) {
    const rows = runs.map(r=>r.byName[name]);
    summary.screened.push(name);
    if (rows.some(failed)) summary.incorrect.push(name);
    if (rows.some(r=>r.headline.cannotComplete)) summary.unresolved.push(name);
    if (rows.every(correct)) {
      successful.push(name);
      summary.qualifying.push(name);
    }
    const costs = rows.map(r=>r.cost.standalone);
    const sum = k=>costs.every(c=>Number.isFinite(c[k])) ? costs.reduce((n,c)=>n+c[k],0) : null;
    arms[name] = {outcomes:rows.map(r=>r.headline.cannotComplete ? 'Incomplete'
      : r.differences.length && !failed(r) ? 'Field issue' : r.headline.assessment),
      calls:sum('calls'),tokens:sum('tokens'),elapsedMs:sum('elapsedMs')};
  }
  if (purpose==='verification' && successful.length) {
    summary.group=summary.observed='TC6';
    summary.fixedBy=successful;
  }
  summary.tp5 = {purpose,successful,arms,reused:[...reused].sort(),newCalls:added.length,
    tokens:added.every(c=>c.usage) ? added.reduce((n,c)=>n+c.usage.total,0) : null,timing:executionTiming(added)};
  return {plan:source.plan,runs,summary,calls:[...source.calls,...added],added,
    basis:fingerprint([source.plan,source.calls])};
}

export async function captureStudy(source,adapter,dir,progress=()=>{}) {
  mkdirSync(dir,{recursive:true});
  const stamp = batchIntervals();
  return studyPair(source,async ({key,role,request,revision,settings})=>{
    const path = new URL(key+'.json',dir);
    if (existsSync(path)) return read(path);
    if (!adapter?.run) throw Error('Missing saved TP5 call '+key);
    const preview = adapter.preview(request,profileOutputLimit);
    assert.equal(preview.model,settings.model);
    assert.equal(preview.temperature,settings.temperature);
    writeFileSync(new URL(key+'.started',dir),new Date().toISOString(),{flag:'wx'});
    const stage = await completion(adapter,{id:randomUUID(),role,input:request,timeoutMs:300000});
    const row = {key,...captureCall(stage),...stamp(stage),settings:stage.settings??null,revision};
    writeFileSync(path,JSON.stringify(row,null,2)+'\n',{flag:'wx'});
    progress(row);
    if (!stage.usable && !['invalid-json','output-limit','length'].includes(stage.stop)) {
      throw Error('Execution stopped at '+key+' · '+stage.stop);
    }
    return row;
  },{parallel:adapter?.managedPendra && adapter.capacity===2});
}

export function freezeStudy(screens) {
  const evidence = screens.map(s=>({id:s.plan.id,basis:s.basis,profiles:tp5Profiles.map(p=>p.id),
    revisions:s.runs.map(r=>r.revision),calls:s.added}));
  return {schema,evidence,checksum:fingerprint(evidence)};
}

export async function replayStudies(archive=read(tp5Archive),sources) {
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed TP5 evidence');
  const screens = sources ?? await replayScreens();
  const byId = new Map(archive.evidence.map(e=>[e.id,e]));
  assert.equal(byId.size,archive.evidence.length);
  assert.ok([...byId.keys()].every(id=>screens.some(s=>s.plan.id===id)));
  return Promise.all(screens.map(async source=>{
    const saved = byId.get(source.plan.id);
    if (!saved) return source;
    assert.equal(saved.basis,fingerprint([source.plan,source.calls]),'Changed original screen');
    assert.deepEqual(saved.profiles,tp5Profiles.map(p=>p.id));
    assert.deepEqual(saved.revisions,source.runs.map(r=>r.revision));
    const rows = new Map(saved.calls.map(c=>[c.key,c]));
    const screen = await studyPair(source,({key})=>{
      if (!rows.has(key)) throw Error('Missing TP5 evidence '+key);
      return rows.get(key);
    });
    assert.equal(screen.added.length,saved.calls.length);
    return screen;
  }));
}

export function studyReport(screens) {
  const included = screens.filter(s=>s.summary.tp5);
  const rows = included.map(s=>{
    const {purpose,successful,arms,newCalls,tokens,reused,timing}=s.summary.tp5;
    return {caseId:s.summary.caseId,group:s.summary.group,purpose,successful,arms,
      newCalls,tokens,reused:reused.length,timing};
  });
  const arms = tp5Profiles.map(({configuration:name})=>{
    const trials = included.flatMap(s=>s.runs.map(r=>r.byName[name]));
    const verified = purpose=>rows.filter(r=>r.purpose===purpose && r.successful.includes(name)).map(r=>r.caseId);
    const sum = key=>trials.every(t=>Number.isFinite(t.cost.standalone[key]))
      ? trials.reduce((n,t)=>n+t.cost.standalone[key],0) : null;
    return {name,verified:verified('verification'),readiness:verified('readiness'),
      replies:trials.length,correct:trials.filter(correct).length,
      falsePasses:trials.filter(t=>t.headline.assessment==='False pass').length,
      falseFails:trials.filter(t=>t.headline.assessment==='False fail').length,
      unresolved:trials.filter(t=>t.headline.cannotComplete).length,
      standalone:{calls:sum('calls'),tokens:sum('tokens'),elapsedMs:sum('elapsedMs')}};
  });
  const calls = included.flatMap(s=>s.added);
  const originals = included.flatMap(s=>s.calls.filter(c=>s.summary.tp5.reused.includes(c.key)));
  const usage = entries=>({calls:entries.length,tokens:entries.every(c=>Number.isSafeInteger(c.usage?.total)) ?
    entries.reduce((sum,c)=>sum+c.usage.total,0) : null,
    aggregateMs:entries.reduce((sum,c)=>sum+c.elapsedMs,0)});
  return {rows,arms,verificationPairs:rows.filter(r=>r.purpose==='verification').length,
    readinessPairs:rows.filter(r=>r.purpose==='readiness').length,
    corrected:rows.filter(r=>r.purpose==='verification' && r.successful.length).length,
    incremental:usage(calls),reused:usage(originals)};
}

// A published pair or an existing checkpoint is always a replay, even
// when the operator supplies a live adapter.
export async function collectStudy(id,adapter,dir) {
  const source = (await replayScreens()).find(s=>s.plan.id===id);
  studyPurpose(source);
  const published = (await replayStudies()).find(s=>s.plan.id===id && s.summary.tp5);
  if (published) return {newCalls:0,report:studyReport([published])};
  let newCalls=0;
  const result = await captureStudy(source,adapter,dir,()=>newCalls++);
  const archive = freezeStudy([result]);
  const [checked] = await replayStudies(JSON.parse(JSON.stringify(archive)),[source]);
  writeFileSync(new URL('study.json',dir),JSON.stringify(archive,null,2)+'\n');
  return {newCalls,report:studyReport([checked])};
}
