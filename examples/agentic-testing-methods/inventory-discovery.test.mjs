import test from 'node:test';
import assert from 'node:assert/strict';
import { challenges } from './inventory-discovery.mjs';
import { replayScreens, freezeScreens, screenPair, classifyScreen, discoveryReport } from './inventory-screen.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { stagingExercises, experiment } from './inventory-controls.mjs';
import { mayStage } from './inventory-staging.mjs';
import { stagingProof } from './inventory-staging-audit.mjs';
import { orderBrief } from './inventory-agent.mjs';
import { names } from './inventory-baseline.mjs';

test('new inventory pairs are frozen against one task and expose no oracle to testers', () => {
  assert.equal(new Set(challenges.map(c=>c.caseId)).size,challenges.length);
  for (const c of challenges) {
    const [a,b] = c.fixtures;
    assert.deepEqual(a.input,b.input);
    assert.notEqual(a.revision,b.revision);
    assert.ok(Object.values(a.reference).every(r=>r.status==='PASS'));
    assert.ok(Object.values(b.reference).some(r=>r.status==='FAIL'));
    for(const f of c.fixtures) {
      assert.deepEqual(f.ledger.gaps,[]);
      assert.deepEqual(f.trace.final,f.ledger.reconstructed);
      const request = makeTestingRequest(f);
      assert.equal(request.task,f.input);
      for (const k of ['revision','risk','target','proof','expectedDecision','reference','ledger']) {
        assert.equal(k in request || k in request.task,false,k);
      }
    }
    assert.deepEqual(a.trace.final,b.trace.final);
    if (b.reference.message.status==='FAIL') assert.deepEqual(a.trace.history,b.trace.history);
    if (b.reference.actions.status==='FAIL') assert.equal(a.trace.message,b.trace.message);
  }
});

test('six staging decisions are independently reproducible and late cancellation preserves the violation',()=>{
  const outcomes = [];
  for (const item of stagingExercises) {
    const c = challenges.find(c=>c.id===item.id);
    const brief = orderBrief(c.scenario);
    assert.ok(brief.staging && !brief.events && !brief.proof && !brief.permit);
    const {permit} = stagingProof(brief.staging);
    assert.equal(mayStage(brief.staging),permit);
    outcomes.push(permit);
    const [a,b] = c.fixtures;
    assert.equal(a.ledger.attempts[1].committed,permit);
    assert.equal(a.ledger.outcome,'Pass');
    assert.equal(b.ledger.outcome,'Fail');
    assert.equal(b.ledger.actions[0].code,'staging');
    assert.equal(experiment(item.id).audit.outcome,'Pass');
  }
  assert.equal(outcomes.filter(Boolean).length,3);
  assert.equal(outcomes.filter(x=>!x).length,3);
});

test('screening requires an exact lower miss, and replay cannot change an archived trace', async () => {
  let calls=0;
  const fetchCall=()=>{calls++;throw new Error('Unexpected dispatch');};
  for (const c of challenges.filter(c=>c.target==='TP0')) {
    const plan = {id:c.id,profiles:['TP0']};
    const run = await screenPair(plan,fetchCall);
    assert.equal(run.summary.group,'C1');
    assert.deepEqual(run.runs.map(r=>r.byName.TP0.headline.verdict),['Pass','Fail']);
    await assert.rejects(screenPair({...plan,profiles:['TP0','TP1']},fetchCall),/preceding-profile/);
    const frozen = freezeScreens([run]);
    assert.deepEqual(await replayScreens(frozen),[run]);
    frozen.evidence[0].revisions[0]='bad';
    await assert.rejects(replayScreens(frozen),/Changed discovery/);
  }
  assert.equal(calls,0);
});

test('C5 and TP5 nominations keep controls, exact misses and missing outcomes distinct', () => {
  const c = challenges.find(c=>c.target==='TP3');
  const good = {headline:{assessment:'Matches reviewed outcome'},differences:[]};
  const bad = {headline:{assessment:'False pass'},differences:['message']};
  const interrupted = {headline:{cannotComplete:true},differences:[]};
  const run = (id,p,a,b)=>({id,byName:{TP3:p,TP4a:a,TP4b:b}});
  const valid=run('a',good,good,good);
  const summary=b=>classifyScreen(c,[valid,b]);
  assert.equal(summary(run('b',bad,good,bad)).group,'C5');
  assert.deepEqual(summary(run('b',bad,bad,good)).fixedBy,['TP4b']);
  assert.deepEqual(summary(run('b',bad,bad,interrupted)).sharedMisses,[]);
  assert.notEqual(summary(run('b',bad,bad,interrupted)).group,'C6 candidate');
  assert.deepEqual(summary(run('b',bad,bad,bad)).sharedMisses,['b']);
  assert.deepEqual(classifyScreen(c,[run('a',bad,bad,good),run('b',good,good,bad)]).sharedMisses,[]);
  assert.equal(summary(run('b',bad,good,{...good,baselineReview:{checks:[{referenceConflict:true}]}})).group,'Disputed');
});

test('published discovery outcomes bind to the exact profile and keep repeated stages free',async()=>{
  const screens = await replayScreens();
  const report = discoveryReport(screens);
  assert.equal(report.cases.filter(c=>c.group==='C1').length,3);
  for(const s of screens) {
    assert.equal(new Set(s.calls.map(v=>v.key)).size,s.calls.length);
    for(const r of s.runs) {
      assert.ok(Object.keys(r.byName).every(n=>names.includes(n)));
      if(r.byName.TP4a||r.byName.TP4b)assert.ok(s.summary.incorrect.includes('TP3'));
    }
  }
});
