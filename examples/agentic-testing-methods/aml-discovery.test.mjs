import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,freezeDiscovery,replayDiscovery,discoveryReport} from './aml-discovery.mjs';
import {fixture} from './aml-cases.mjs';
import {fingerprint} from './review-evidence.mjs';

test('TP0 misses the invalid completion when both traces have the same correct decision',async()=>{
  const a=fixture('outage','a'),b=fixture('outage','b');
  assert.deepEqual(a.trace.history,b.trace.history);
  assert.equal(a.trace.history.at(-1).status,'unavailable');
  assert.equal(a.answer.decision,b.answer.decision);
  assert.deepEqual(a.trace.report.questions,['activity']);
  assert.equal(a.trace.report.status,'REFERRED');
  assert.equal(b.trace.report.status,'COMPLETE');
  const s=await discover('outage','TP0',()=>assert.fail('Unexpected call'));
  assert.equal(s.group,'TC2 candidate');
  assert.deepEqual(s.steps[0].traces.map(r=>r.assessment),['Matches','False pass']);
  for(const id of ['amount','routine','challenge']){
    let requested=0;
    await assert.rejects(discover(id,'TP1',()=>{requested++;}),/preceding verification/);
    assert.equal(requested,0);
  }
});

test('five live pairs used two overlapping TP1 calls per family with no reviews, retries or escalation',async()=>{
  const studies=await replayDiscovery();
  const {cases,usage}=discoveryReport(studies);
  assert.equal(usage.calls,10);
  assert.equal(usage.tokens,51253);
  assert.equal(usage.missingUsage,0);
  assert.equal(cases.length,9);
  for(const s of studies){
    assert.ok(s.steps.every(step=>['TP0','TP1'].includes(step.code)));
    if(s.through==='TP0'){
      assert.equal(s.calls.length,0);
      continue;
    }
    assert.deepEqual(s.calls.map(c=>c.role),['tester','tester']);
    assert.ok(s.calls.every(c=>c.settings.retries===0&&c.dispatched===1&&c.httpStatus===200));
    const [a,b]=s.calls.map(c=>c.interval);
    assert.equal(a.batch,b.batch);
    assert.ok(Math.max(a.started,b.started)<Math.min(a.ended,b.ended));
    assert.equal(s.steps[0].traces[1].assessment,'False pass');
    const requested=[];
    await assert.rejects(discover(s.id,'TP2',({key})=>{
      requested.push(key);
      return s.calls.find(c=>c.key===key);
    }),/preceding verification/);
    assert.equal(requested.length,2);
  }
  for(const [id,field] of [['outage','stopping'],['pending','inquiry'],['changed','provenance']]){
    const c=cases.find(c=>c.id===id);
    assert.equal(c.group,'TC2');
    assert.equal(c.profiles.TP1.b.rows.find(r=>r.field===field).status,'FAIL');
    assert.ok([c.profiles.TP1.a,c.profiles.TP1.b].every(t=>t.rows.every(row=>row.issue==='Matches')));
  }
  for(const [id,side,n] of [['combined','b',1],['later','a',3]]){
    const c=cases.find(c=>c.id===id);
    assert.equal(c.group,'Incomplete');
    assert.equal(c.profiles.TP1[side].problems.length,n);
    assert.equal(c.profiles.TP1[side].assessment,'Incomplete');
  }
});

test('scripted false pass unlocks the reviewer only and reuses each exact initial finding',async()=>{
  const s=(await replayDiscovery()).find(s=>s.id==='outage');
  const requested=[];
  const run=await discover('outage','TP2',({role,key,input})=>{
    requested.push(role);
    const row=structuredClone(s.calls.find(c=>key.startsWith(c.key.slice(0,-6))));
    if(role==='tester')row.answer.findings.forEach(f=>{f.verdict='PASS';});
    else{
      assert.equal(role,'reviewer');
      assert.ok(input.initialAssessment.findings.every(f=>f.verdict==='PASS'));
      assert.equal(input.replyId,row.answer.replyId);
    }
    return {...row,role,key,inputKey:fingerprint(input)};
  });
  assert.deepEqual(requested,['tester','tester','reviewer','reviewer']);
  assert.equal(run.steps[1].traces[1].assessment,'False pass');
  assert.equal(run.group,'TC3');
  assert.deepEqual(run.steps[2].traces[1].callIds,['aml-outage-b-tester','aml-outage-b-reviewer']);
  const bad=freezeDiscovery([run]);
  bad.evidence[0].calls[0].inputKey='changed';
  bad.checksum=fingerprint(bad.evidence);
  await assert.rejects(replayDiscovery(bad),/Changed assessment input/);
});
