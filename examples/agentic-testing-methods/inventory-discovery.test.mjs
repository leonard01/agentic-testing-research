import { mkdtempSync,rmSync } from 'node:fs';
import { join,sep } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewPack } from './inventory-reference.mjs';
import { challenges, challengeFixtures } from './inventory-discovery.mjs';
import { extendScreen,replayScreens, freezeScreens, screenPair, classifyScreen, discoveryReport } from './inventory-screen.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { stagingExercises, experiment } from './inventory-controls.mjs';
import { mayStage } from './inventory-staging.mjs';
import { stagingProof } from './inventory-staging-audit.mjs';
import { orderBrief } from './inventory-agent.mjs';
import { names } from './inventory-baseline.mjs';

test('new inventory pairs are frozen against one task and expose no oracle to testers', () => {
  assert.equal(new Set(challenges.map(c=>c.caseId)).size,challenges.length);
  const pack = reviewPack(challengeFixtures);
  assert.equal(new Set(pack.map(p=>p.token)).size,2*challenges.length);
  for(const r of pack) assert.deepEqual(Object.keys(r),['token','task','requirements','reply','timeline','final']);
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

test('the published £91 certificate uses legal crews and covers all 45 quarantine pairs',()=>{
  const doc = readFileSync(new URL('../../docs/inventory-quote-proof.md',import.meta.url),'utf8');
  const fixture = challenges.find(c=>c.id==='backfill').fixtures[0];
  const {rows} = fixture.input.records.find(r=>r.id==='LABOUR');
  const checks = doc.split(/\r?\n/).filter(line=>/^\| J\d/.test(line));
  assert.equal(checks.length,10);
  let pairs = rows.flatMap(([a],i)=>rows.slice(i+1).map(([b])=>[a,b]));
  assert.equal(pairs.length,45);
  for (const line of checks) {
    const values=line.split('|').slice(1,-1).map(x=>x.trim());
    const ids = values.slice(0,4);
    assert.equal(new Set(ids).size,4);
    const cost = ids.reduce((n,id,i)=>{
      const [,jobs,fee] = rows.find(r=>r[0]===id);
      assert.ok(jobs.includes('ABCD'[i]));
      return n+fee;
    },0);
    assert.equal(values[4],'£'+cost);
    assert.ok(cost<=91);
    const before=pairs.length;
    pairs=pairs.filter(pair=>pair.some(id=>ids.includes(id)));
    assert.equal(before-pairs.length,Number(values[5]));
  }
  assert.equal(pairs.length,0);
  const survivors=rows.filter(([id])=>!['J1','J4'].includes(id)).map(r=>r[2]).sort((a,b)=>a-b);
  assert.equal(survivors.slice(0,4).reduce((a,b)=>a+b,0),91);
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
    assert.equal(run.summary.group,'TC1');
    assert.deepEqual(run.runs.map(r=>r.byName.TP0.headline.verdict),['Pass','Fail']);
    await assert.rejects(screenPair({...plan,profiles:['TP0','TP1']},fetchCall),/preceding-profile/);
    const frozen = freezeScreens([run]);
    assert.deepEqual(await replayScreens(frozen),[run]);
    frozen.evidence[0].revisions[0]='bad';
    await assert.rejects(replayScreens(frozen),/Changed discovery/);
  }
  assert.equal(calls,0);
});

test('TC5 and TP5 nominations keep controls, exact misses and missing outcomes distinct', () => {
  const c = challenges.find(c=>c.target==='TP3');
  const good = {headline:{assessment:'Matches reviewed outcome'},differences:[]};
  const bad = {headline:{assessment:'False pass'},differences:['message']};
  const interrupted = {headline:{cannotComplete:true},differences:[]};
  const run = (id,p,a,b)=>({id,byName:{TP3:p,TP4a:a,TP4b:b}});
  const valid=run('a',good,good,good);
  const summary=b=>classifyScreen(c,[valid,b]);
  assert.equal(summary(run('b',bad,good,bad)).group,'TC5');
  assert.deepEqual(summary(run('b',bad,bad,good)).fixedBy,['TP4b']);
  assert.deepEqual(summary(run('b',bad,bad,interrupted)).sharedMisses,[]);
  assert.notEqual(summary(run('b',bad,bad,interrupted)).group,'TC6 candidate');
  assert.deepEqual(summary(run('b',bad,bad,bad)).sharedMisses,['b']);
  assert.deepEqual(classifyScreen(c,[run('a',bad,bad,good),run('b',good,good,bad)]).sharedMisses,[]);
  assert.equal(summary(run('b',bad,good,{...good,baselineReview:{checks:[{referenceConflict:true}]}})).group,'Disputed');
});

test('a user resuming a saved plan never pays to replay it or advance a clean screen',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'inventory-resume-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const dir=pathToFileURL(folder+sep);
  const guard={run(){throw Error('Unexpected dispatch');}};
  const saved=await extendScreen('receipt',guard,dir);
  assert.equal(saved.added.length,0);
  assert.equal(saved.report.usage.testing.calls,2);
  await assert.rejects(extendScreen('receipt',guard,dir,{promote:true}),/No untested successor/);
  assert.deepEqual(await extendScreen('receipt',guard,dir),saved);
});

test('published discovery outcomes bind to the exact profile and keep repeated stages free',async()=>{
  const screens = await replayScreens();
  const report = discoveryReport(screens);
  assert.equal(report.cases.filter(c=>c.group==='TC1').length,3);
  assert.equal(report.cases.length,18);
  const corrected=report.cases.filter(c=>c.group==='TC3');
  assert.deepEqual(corrected.map(c=>c.caseId),['inv-escrow','inv-rotation']);
  for(const c of corrected) {
    assert.deepEqual(c.fixedBy,['TP2']);
    assert.deepEqual(c.reviewedBy,['TP2']);
  }
  const backfill=report.cases.find(c=>c.caseId==='inv-backfill');
  assert.equal(backfill.observed,'TC5');
  assert.equal(backfill.group,'Disputed');
  assert.deepEqual(backfill.sharedMisses,[]);
  assert.equal(report.usage.total.calls,82);
  assert.equal(report.usage.total.missingUsage,1);
  assert.equal(report.usage.total.tokens,null);
  assert.equal(report.usage.total.measuredTokens,765412);
  assert.equal(report.cases.flatMap(c=>c.trials.flatMap(t=>t.incomplete)).length,5);
  for(const s of screens) {
    assert.equal(new Set(s.calls.map(v=>v.key)).size,s.calls.length);
    for(const r of s.runs) {
      assert.ok(Object.keys(r.byName).every(n=>names.includes(n)));
      if(r.byName.TP4a||r.byName.TP4b)assert.ok(s.summary.incorrect.includes('TP3'));
    }
  }
});
