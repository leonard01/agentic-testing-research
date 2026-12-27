import { executionTiming } from './profile-usage.mjs';
import { testComplexityLabel } from './case-complexity.mjs';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { completion } from './blind-spot-workflow.mjs';
import { fingerprint } from './review-evidence.mjs';
import { formatAssessment } from './profile-policy.mjs';
import { testingProfiles, compareProfiles } from './paired-profiles.mjs';
import { captureCall } from './tp4-pilot.mjs';
import { resultReviewTarget, reviewResult } from './result-verification.mjs';
import { inventoryAgent, inventoryVersion } from './inventory.mjs';
import { challenges, challengeAssessment } from './inventory-discovery.mjs';
import { callKey, formattedRoles, validateInventoryCall, batchIntervals } from './inventory-archive.mjs';
import { profileNames as names } from './profile-catalogue.mjs';
import { names as baselineNames } from './inventory-baseline.mjs';
import { referenceScope } from './inventory-reference.mjs';
import { describeResult } from './inventory-report.mjs';

const read = url => JSON.parse(readFileSync(url,'utf8'));
const recordFile = new URL('./inventory-screens.json',import.meta.url);
const schema = 'inventory-discovery@1';
const extendedOutput = 4096;
const miss = row => row && !row.headline.cannotComplete && ['False pass','False fail'].includes(row.headline.assessment);
const clean = row => row?.headline.assessment === 'Matches reviewed outcome' && !row.differences.length;
const previous = name => names[Math.min(3,names.indexOf(name)-1)];

export function classifyScreen(c, runs) {
  const result = (r,name) => r.byName[name];
  const screened = names.filter(name=>runs.every(r=>result(r,name)));
  const incorrect = screened.filter(name=>runs.some(r=>miss(result(r,name))));
  const unresolved = screened.filter(name=>runs.some(r=>result(r,name).headline.cannotComplete));
  const disputed = screened.some(name=>runs.some(r=>result(r,name).baselineReview?.checks.some(k=>k.referenceConflict)));
  const qualifying = screened.filter(name=>runs.every(r=>clean(result(r,name))));
  // These are development observations, not proven minimum levels. Both arms
  // must be checked before claiming a gap at level four.
  const fixedBy = qualifying.filter(n=>incorrect.includes(previous(n)));
  let group = c.target === 'TP0' && qualifying.includes('TP0') ? 'TC1' : 'Screened';
  if (incorrect.length) group = testComplexityLabel(2+Math.min(3, Math.max(...incorrect.map(n=>names.indexOf(n)))))+' candidate';
  if (fixedBy.length) group = testComplexityLabel(1+Math.min(4, Math.max(...fixedBy.map(n=>names.indexOf(n)))));
  const sharedMisses = runs.filter(r=>['TP3','TP4a','TP4b'].every(n=>miss(result(r,n)))).map(r=>r.id);
  if (sharedMisses.length) group = 'TC6 candidate';
  const observed = group;
  if (disputed) {
    group = 'Disputed';
    sharedMisses.length = 0;
    fixedBy.length = 0;
  }
  return {caseId:c.caseId,title:c.title,group,observed,target:c.target,screened,incorrect,unresolved,qualifying,fixedBy,
    sharedMisses,disputed,reviewed:screened.filter(n=>runs.every(r=>result(r,n).baselineReview?.analysis?.status==='Complete'))};
}

async function assess(f, name, get) {
  const index = names.indexOf(name);
  return (await compareProfiles(f, get, [testingProfiles[index].id]))[0];
}

export async function screenPair(plan, fetchCall, parallel = false) {
  async function both(items, visit) {
    if (!parallel) {
      for (const [i,item] of items.entries()) await visit(item,i);
      return;
    }
    // Drain the other trace before returning a failed screen or advancing a gate.
    const results = await Promise.allSettled(items.map(visit));
    const failure = results.find(r => r.status === 'rejected');
    if (failure) throw failure.reason;
  }
  // A owns a shared solver when eligible, even if B reaches it first.
  // B may claim it if A finishes without requesting it.
  const solverReady = Promise.withResolvers();
  const { id, profiles, reviews=[] } = plan;
  const c = challenges.find(candidate=>candidate.id===id);
  assert.ok(c && profiles[0]===c.target && profiles.every(p=>baselineNames.includes(p)) &&
    new Set(profiles).size===profiles.length && reviews.every(p=>profiles.includes(p)));
  const calls = new Map();
  const pending = new Map();
  let invalid;
  async function invoke(f, role, request, arm) {
    try {
      if (invalid) throw invalid;
      let key = callKey(f, role, ['adjudicator','result-reliability-reviewer'].includes(role)?arm:'');
      // An unusable TP3 response cannot serve as TP4's blind assessment.
      // Preserve the interrupted trial. Only the separately eligible TP4 pair
      // can commission its own shared blind input, once across both arms.
      if (['TP4a','TP4b'].includes(arm) && ['tester','independent'].includes(role) &&
          calls.get(key)?.usable===false) key = callKey(f,role,'TP4');
      const input = formattedRoles.has(role) ? formatAssessment(request) : request;
      if (parallel && role === 'solver' && f !== c.fixtures[0]) {
        await solverReady.promise;
        if (invalid) throw invalid;
      }
      const prior = calls.get(key) ?? pending.get(key);
      if (!prior) pending.set(key, Promise.resolve(fetchCall({key,fixture:f,role,request})));
      let row = await (prior ?? pending.get(key));
      pending.delete(key);
      assert.equal(row.key,key);
      validateInventoryCall(row,role,input,prior && role==='solver'?c.fixtures[0].revision:f.revision);
      calls.set(key,row);
      if (role === 'solver') solverReady.resolve();
      // An explicitly commissioned follow-up can complete a malformed
      // reconciliation. Retain the interruption and never replace a verdict.
      if (key === plan.reconcileAfterStop) {
        const stopped = row;
        assert.ok(role==='reconciler' && arm==='TP3' && !row.usable && row.stop==='invalid-json' && row.dispatched===1);
        key += '-follow-up';
        row = await fetchCall({key,fixture:f,role,request});
        assert.equal(row.key,key);
        assert.deepEqual(row.settings,stopped.settings);
        validateInventoryCall(row,role,input,f.revision);
        calls.set(key,row);
      }
      // A separately requested response-budget experiment can extend one previously
      // truncated TP2 review. Keep both calls, with identical evidence and prompts.
      if (key === plan.extendedReview) {
        assert.ok(role==='reviewer' && !row.usable && row.stop==='length' && row.dispatched===1
          && row.settings.outputLimit===2048);
        const stopped = row;
        key += '-'+extendedOutput;
        row = await fetchCall({key,fixture:f,role,request,outputLimit:extendedOutput});
        assert.equal(row.settings.outputLimit,extendedOutput);
        assert.equal(row.key,key);
        assert.equal(row.settings.model,stopped.settings.model);
        assert.equal(row.settings.temperature,stopped.settings.temperature);
        validateInventoryCall(row,role,input,f.revision,extendedOutput);
        calls.set(key,row);
      }
      return {...row,id:key,input,...(prior && {reused:true,dispatched:0})};
    } catch(e) {
      invalid ??= e;
      throw e;
    }
  }
  const runs = c.fixtures.map(f=>({id:f.id,caseId:f.caseId,mode:'captured',capturedLive:true,revision:f.revision,
    reference:f.reference,answer:f.answer,request:{agent:inventoryAgent,fixtureVersion:inventoryVersion,input:f.input,
      requirements:f.requirements,expectedDecision:f.expectedDecision},byName:{}}));
  async function runProfile(name,i,pairedArms=false) {
    const rescore = i>0 && name==='TP1' && ['TP2','TP3'].includes(c.target);
    // A TP3 disagreement on an otherwise clean pair can motivate a targeted
    // TC4 screen. The original first assessment is already paid for. Only
    // TP2's reviewer is new. This is a lower-level screen, never escalation.
    const investigate = name==='TP2' && c.target==='TP3' && runs.every(r=>clean(r.byName.TP3)) &&
      runs.some(r=>r.byName.TP3.stages.some(s=>s.role==='reconciler'));
    if (i>0 && !rescore && !investigate) {
      const lower = previous(name);
      assert.ok(runs.some(r=>miss(r.byName[lower])), 'An actual preceding-profile miss is required for '+name);
    }
    const visit = async (f,j) => {
      if (rescore || investigate) assert.ok(calls.has(callKey(f,'tester')), 'Cannot infer a missing first assessment');
      const countBefore = calls.size;
      try {
        runs[j].byName[name] = await assess(f,name,(role,input)=>invoke(f,role,input,name));
      } finally {
        if (j === 0 && name === 'TP4a') solverReady.resolve();
      }
      if (rescore) assert.equal(calls.size,countBefore,'Reconstruct TP1 using existing calls only');
    };
    if (pairedArms) {
      for (const [j,f] of c.fixtures.entries()) await visit(f,j);
    } else await both(c.fixtures, visit);
    if (rescore) assert.ok(runs.some(r=>miss(r.byName.TP1)), 'No first-tester error to investigate');
  }
  for (let i=0; i<profiles.length; i++) {
    // Both configurations must independently clear the same TP3 gate.
    // Use one lane per arm so the solver and challenger can overlap.
    if (parallel && profiles[i]==='TP4a' && profiles[i+1]==='TP4b') {
      await both(profiles.slice(i,i+2), (name,j)=>runProfile(name,i+j,true));
      i++;
    } else await runProfile(profiles[i],i);
  }
  for (const name of reviews) {
    const targets = runs.map(r=>resultReviewTarget({...r,...r.byName[name]},r.id,challengeAssessment));
    await both(runs, async (r,i) => {
      const result = r.byName[name];
      if (result.headline.cannotComplete) return;
      result.baselineReview = await reviewResult(targets[i],({role,input})=>invoke(c.fixtures[i],role,input,name),{history:targets});
      if (invalid) throw invalid;
    });
  }
  if (plan.reconcileAfterStop) {
    const stopped = calls.get(plan.reconcileAfterStop);
    assert.ok(stopped && calls.has(stopped.key+'-follow-up'));
    const trial = runs.find(r=>r.id+'-reconciler'===stopped.key);
    trial.byName.TP3.priorAttempts = [stopped];
  }
  if (plan.extendedReview) assert.ok(calls.has(plan.extendedReview+'-'+extendedOutput));
  return {plan,runs,calls:[...calls.values()],summary:classifyScreen(c,runs)};
}

export async function captureScreen(plan, adapter, dir, progress=()=>{}) {
  mkdirSync(dir,{recursive:true});
  if (plan.reconcileAfterStop) {
    const key = plan.reconcileAfterStop;
    assert.ok(plan.profiles.includes('TP3') && challenges.find(c=>c.id===plan.id)?.fixtures.some(f=>callKey(f,'reconciler')===key));
    assert.equal(read(new URL(key+'.json',dir)).stop,'invalid-json');
  }
  if (plan.extendedReview) {
    assert.ok(challenges.find(c=>c.id===plan.id)?.fixtures.some(f=>callKey(f,'reviewer')===plan.extendedReview));
    assert.equal(read(new URL(plan.extendedReview+'.json',dir)).stop,'length');
  }
  const captureInterval = batchIntervals();
  return screenPair(plan,async ({key,fixture,role,request,outputLimit})=>{
    const file = new URL(key+'.json',dir);
    if (existsSync(file)) return read(file);
    if (!adapter?.run) throw new Error('Missing saved call '+key);
    writeFileSync(new URL(key+'.started',dir),new Date().toISOString(),{flag:'wx'});
    const stage = await completion(adapter,{id:randomUUID(),role,input:request,outputLimit,timeoutMs:300000});
    const saved = {key,...captureCall(stage),...captureInterval(stage),settings:stage.settings??null,revision:fixture.revision};
    writeFileSync(file,JSON.stringify(saved,null,2)+'\n',{flag:'wx'});
    progress(saved);
    // Preserve malformed model output as incomplete. A transport stop halts
    // collection so a provider outage cannot consume the remaining budget.
    if (!stage.usable && !['invalid-json','output-limit','length'].includes(stage.stop)) {
      throw new Error('Execution stopped at '+key+' · '+stage.stop);
    }
    return saved;
  }, adapter?.managedPendra && adapter.capacity === 2);
}

export function freezeScreens(screens) {
  const evidence = screens.map(({plan,runs,calls})=>({plan,revisions:runs.map(r=>r.revision),calls}));
  return {schema,evidence,checksum:fingerprint(evidence)};
}
export async function replayScreens(archive=read(recordFile)) {
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed discovery evidence');
  assert.equal(new Set(archive.evidence.map(e=>e.plan.id)).size,archive.evidence.length);
  return Promise.all(archive.evidence.map(async ({plan,revisions,calls})=>{
    const saved = new Map(calls.map(call=>[call.key,call]));
    const screen = await screenPair(plan,({key})=>saved.get(key));
    assert.deepEqual(screen.runs.map(r=>r.revision),revisions);
    assert.equal(screen.calls.length,calls.length);
    return screen;
  }));
}

export function discoveryReport(screens,catalogue=challenges) {
  const usage = calls=>{
    const missingUsage = calls.filter(c=>!c.usage && c.dispatched!==0).length;
    const measuredTokens = calls.reduce((n,c)=>n+(c.usage?.total??0),0);
    return {calls:calls.filter(c=>c.dispatched===1).length,missingUsage,measuredTokens,
      tokens:missingUsage?null:measuredTokens,elapsedMs:calls.reduce((n,c)=>n+c.elapsedMs,0),
      usableElapsedMs:calls.filter(c=>c.usable).reduce((n,c)=>n+c.elapsedMs,0)};
  };
  const all = screens.flatMap(s=>s.calls);
  const review = c=>c.role.startsWith('result-');
  return { usage:{testing:usage(all.filter(c=>!review(c))),review:usage(all.filter(review)),total:usage(all)},
    cases:screens.map(({plan,summary,runs,calls})=>{
      const c = catalogue.find(item=>item.id===plan.id);
      return {...summary,timing:executionTiming(calls),extendedReview:plan.extendedReview,
        reconcileAfterStop:plan.reconcileAfterStop,issues:summary.incorrect,paired:!summary.unresolved.length,
        reviewedBy:summary.reviewed,risk:c.risk,proof:c.proof,trials:runs.map((r,j)=>{
        const f = c.fixtures[j];
        const rows = names.map(n=>r.byName[n]);
        const scope = referenceScope(f, f.ledger, rows.flatMap(row=>row?.baselineReview?.checks
          .filter(check=>check.referenceConflict).map(check=>check.field)??[]));
        const incomplete = rows.flatMap((r,i)=>r?.headline.cannotComplete?[{profile:names[i],
          reason:r.problem ?? r.stages.find(s=>!s.usable)?.stop ??
            r.checks.find(check=>check.methods?.agentOnly?.status==='UNASSESSABLE')?.methods.agentOnly.reason ??
            'No complete verdict'}]:[]);
        if (c.target==='TP0') scope.find(row=>row.field==='state').method='Stock and commitments under the required disposition, independently of the label';
        return {caseId:r.caseId,replyId:r.id,title:c.title,scope,incomplete,discovery:true,expected:rows.find(Boolean)?.headline.referenceStatus ??
            (Object.values(f.reference).some(r=>r.status==='FAIL')?'FAIL':'PASS'),
          revision:f.revision,trace:f.trace,request:f.input,reference:f.reference,ledger:f.ledger,
          outcomes:rows.flatMap((row,i)=>row?[describeResult(row,i,rows)]:[])};
      })};
    })};
}

// Charge only for inputs absent from this experiment. A user may extend the
// recorded plan, never overwrite a published call or silently repeat a stop.
export async function extendScreen(id, adapter, dir, {promote=false,review=false}={}) {
  const c = challenges.find(item=>item.id===id);
  if(!c) throw Error('Choose a known Inventory case.');
  const published = (await replayScreens()).find(s=>s.plan.id===id);
  mkdirSync(dir,{recursive:true});
  const local = new URL('observations.json',dir);
  const prior = existsSync(local) ? (await replayScreens(read(local)))[0] : published;
  if(prior) {
    assert.equal(prior.plan.id,id);
    for(const row of prior.calls) {
      const file = new URL(row.key+'.json',dir);
      if(existsSync(file)) assert.deepEqual(read(file),row);
      else writeFileSync(file,JSON.stringify(row,null,2)+'\n',{flag:'wx'});
    }
  }
  const plan = structuredClone(prior?.plan ?? {id,profiles:[c.target],reviews:[]});
  if(promote) {
    if(!prior || prior.summary.disputed) throw Error('Resolve or establish the preceding screen first.');
    const next = baselineNames.filter(n=>!plan.profiles.includes(n) && prior.summary.incorrect.includes(previous(n)));
    if (!next.length) throw Error('No untested successor with a preceding miss.');
    plan.profiles.push(...next);
  }
  if(review) plan.reviews=[...plan.profiles];
  const added=[];
  const screen = await captureScreen(plan,adapter,dir,c=>added.push(c.key));
  const archive=freezeScreens([screen]);
  await replayScreens(archive);
  writeFileSync(local,JSON.stringify(archive,null,2)+'\n');
  return {added,report:discoveryReport([screen])};
}
