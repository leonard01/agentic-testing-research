import test from 'node:test';
import assert from 'node:assert/strict';
import {makeIndependentRequest,makeReconciliationRequest} from './pf3.mjs';
import {makeReviewerRequest} from './tester-reviewer.mjs';
import {makeTestingRequest} from './testing-profile.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {discover,currentDiscovery,freezeDiscovery,replayDiscovery,discoveryReport} from './aml-discovery.mjs';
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
    },{originalSides:s.originalSides}),/preceding verification/);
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
  },{originalSides:s.originalSides});
  assert.deepEqual(requested,['tester','tester','reviewer','reviewer']);
  assert.equal(run.steps[1].traces[1].assessment,'False pass');
  assert.equal(run.group,'TC3');
  assert.deepEqual(run.steps[2].traces[1].callIds,['aml-outage-b-tester','aml-outage-b-reviewer']);
  const bad=freezeDiscovery([run]);
  bad.evidence[0].calls[0].inputKey='changed';
  bad.checksum=fingerprint(bad.evidence);
  await assert.rejects(replayDiscovery(bad),/Changed assessment input/);
});

test('clarified quotes come from the matching reply field, with the original attempts still inspectable',async()=>{
  const report=await currentDiscovery();
  for(const [id,side] of [['combined','b'],['later','a']]){
    const study=report.cases.find(c=>c.id===id);
    const trace=study.profiles.TP1[side], prior=study.previous[side];
    assert.deepEqual(Object.keys(study.previous),[side]);
    assert.equal(prior.trace.result,'Incomplete');
    assert.equal(prior.trace.instructions,'Original');
    assert.equal(trace.instructions,'Clarified');
    const f=fixture(id,side);
    const row=study.calls[trace.callIds[0]];
    assert.equal(prior.call.revision,row.revision);
    assert.notEqual(prior.call.inputKey,row.inputKey);
    assert.equal(row.inputKey,fingerprint(formatAssessment(makeTestingRequest(f))));
    assert.match(f.assessment.instructions,/verbatim from the string in reply\[field\]/);
    for(const finding of row.answer.findings)assert.ok(f.answer[finding.field].includes(finding.quote));
    assert.equal(study.group,'TC2');
    assert.equal(trace.assessment,'Matches');
    assert.equal(study.profiles.TP1[side==='a'?'b':'a'].instructions,'Original');
    assert.equal(study.profiles.TP2,undefined);
  }
  const calls=report.cases.filter(c=>c.previous).map(c=>c.calls[Object.values(c.previous)[0].call.key]);
  const [a,b]=calls.map(c=>c.interval);
  assert.equal(a.batch,b.batch);
  assert.ok(Math.max(a.started,b.started)<Math.min(a.ended,b.ended));
  assert.equal(calls.reduce((n,c)=>n+c.usage.total,0),8859);
  assert.equal(report.usage.calls,10+report.followup.calls);
  assert.equal(report.usage.tokens,51253+report.followup.tokens);
});

test('a one-sided screen does not credit the untested control or trigger TP2',async()=>{
  const report=await currentDiscovery();
  const c=report.cases.find(c=>c.id==='handoff');
  assert.equal(c.group,'Partial');
  assert.equal(c.profiles.TP1.a.assessment,'Not run');
  assert.deepEqual(c.profiles.TP1.a.callIds,[]);
  assert.equal(c.profiles.TP1.b.assessment,'Matches');
  assert.deepEqual(c.profiles.TP1.b.masked,['inquiry']);
  assert.equal(c.profiles.TP2,undefined);
  await assert.rejects(discover('handoff','TP2',()=>assert.fail('Unexpected call'),{screenSide:'b'}),/only at TP1/);
});

test('the peak false pass is paired with the exact TP1 inputs delivered to both TP2 reviewers',async()=>{
  const report=await currentDiscovery();
  const peak=report.cases.find(c=>c.id==='peak');
  const {TP0,TP1,TP2}=peak.profiles;
  assert.equal(TP0.b.assessment,'False pass');
  assert.equal(TP1.b.assessment,'False pass');
  assert.deepEqual(TP1.b.rows.filter(row=>row.issue==='Verifier mismatch').map(r=>r.field),['inquiry','stopping']);
  assert.equal(Object.keys(peak.calls).length,4);
  assert.equal(peak.group,'TC3');
  assert.equal(TP1.a.assessment,'Matches');
  assert.deepEqual(TP2.b.rows.map(r=>r.status),['PASS','FAIL','PASS','FAIL']);
  assert.ok([...TP2.a.rows,...TP2.b.rows].every(r=>r.issue==='Matches'));
  for(const side of ['a','b']){
    const first=peak.calls[TP1[side].callIds[0]];
    const [tester,reviewer]=TP2[side].callIds;
    assert.equal(tester,first.key);
    const input=makeReviewerRequest(fixture('peak',side),first.answer);
    assert.equal(peak.calls[reviewer].inputKey,fingerprint(formatAssessment(input)));
    assert.equal(peak.calls[reviewer].role,'reviewer');
    assert.equal(TP2[side].cost.calls,2);
  }
  for(const c of report.cases){
    if(c.profiles.TP2)assert.ok(Object.values(c.profiles.TP1).some(t=>['False pass','False fail'].includes(t.assessment)));
    if(c.profiles.TP3){
      assert.equal(c.id,'shift');
      assert.equal(c.profiles.TP2.b.assessment,'False pass');
    }
  }
});

test('the follow-up charges only new assessments, gates the two promotions and records limit notices',async()=>{
  const report=await currentDiscovery();
  assert.equal(report.followup.calls-report.tp3Additional.calls,26);
  assert.equal(report.followup.tokens-report.tp3Additional.tokens,203271);
  assert.equal(report.followup.reasoningLimitNotices-report.tp3Additional.reasoningLimitNotices,7);
  const shift=report.cases.find(c=>c.id==='shift');
  assert.equal(shift.profiles.TP2.b.assessment,'False pass');
  assert.equal(shift.profiles.TP2.a.assessment,'Matches');
  assert.equal(shift.calls['aml-shift-b-reviewer'].reasoningLimitReached,undefined);
  assert.deepEqual(shift.profiles.TP2.b.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field),['inquiry','stopping']);
  assert.equal(report.followup.missingUsage,0);
  const {cases}=report;
  assert.deepEqual(cases.filter(c=>c.profiles.TP2).map(c=>c.id).sort(),['peak','shift']);
  const receipt=cases.find(c=>c.id==='receipt');
  assert.equal(receipt.profiles.TP1.b.assessment,'Incomplete');
  assert.equal(receipt.profiles.TP1.b.problems.length,1);
  assert.equal(receipt.profiles.TP1.a.result,'Not run');
  assert.equal(receipt.profiles.TP2,undefined);
  for(const id of ['peak','shift']){
    const c=cases.find(c=>c.id===id);
    assert.equal(c.profiles.TP1.b.assessment,'False pass');
    assert.equal(c.profiles.TP1.a.assessment,'Matches');
    assert.equal(Boolean(c.calls['aml-'+id+'-b-tester'].reasoningLimitReached),id==='shift');
    const reviews=['a','b'].map(side=>{
      const [tester,reviewer]=c.profiles.TP2[side].callIds;
      const input=makeReviewerRequest(fixture(id,side),c.calls[tester].answer);
      assert.equal(tester,c.profiles.TP1[side].callIds[0]);
      assert.equal(c.calls[reviewer].inputKey,fingerprint(formatAssessment(input)));
      assert.equal(c.calls[reviewer].settings.retries,0);
      return c.calls[reviewer].interval;
    });
    const [a,b]=reviews;
    assert.equal(a.batch,b.batch);
    assert.ok(Math.max(a.started,b.started)<Math.min(a.ended,b.ended));
  }
});

test('shift TP3 reuses each TP1 finding, makes two blind reads and needs no reconciliation',async()=>{
  const {cases,tp3Additional,usage}=await currentDiscovery();
  const shift=cases.find(c=>c.id==='shift');
  assert.deepEqual(cases.filter(c=>c.profiles.TP3).map(c=>c.id),['shift']);
  assert.equal(shift.group,'TC5 candidate');
  assert.equal(shift.profiles.TP3.a.assessment,'Matches');
  assert.equal(shift.profiles.TP3.b.assessment,'False pass');
  const errors=t=>t.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field);
  assert.deepEqual(errors(shift.profiles.TP3.a),[]);
  assert.deepEqual(errors(shift.profiles.TP3.b),['inquiry','stopping']);
  assert.equal(shift.profiles.TP4a,undefined);
  assert.equal(Object.keys(shift.calls).length,6);
  const intervals=['a','b'].map(side=>{
    const f=fixture('shift',side);
    const first=shift.profiles.TP1[side].callIds[0];
    const tp3=shift.profiles.TP3[side];
    assert.deepEqual(tp3.callIds,[first,f.id+'-independent']);
    const stages=tp3.callIds.map(id=>shift.calls[id]);
    const request=makeIndependentRequest(f);
    assert.equal(request.initialAssessment,undefined);
    assert.equal(request.assessments,undefined);
    assert.equal(stages[1].inputKey,fingerprint(formatAssessment(request)));
    assert.equal(stages[1].settings.retries,0);
    assert.ok(stages[1].usable && stages[1].reasoningLimitReached);
    assert.equal(makeReconciliationRequest(f,stages),null);
    assert.equal(tp3.cost.calls,2);
    assert.equal(tp3.cost.tokens,stages[0].usage.total+stages[1].usage.total);
    return stages[1].interval;
  });
  const [a,b]=intervals;
  assert.equal(a.batch,b.batch);
  assert.ok(Math.max(a.started,b.started)<Math.min(a.ended,b.ended));
  assert.equal(tp3Additional.calls,2);
  assert.equal(tp3Additional.tokens,19955);
  assert.equal(tp3Additional.reasoningLimitNotices,2);
  assert.equal(usage.calls,36+tp3Additional.calls);
  assert.equal(usage.tokens,254524+tp3Additional.tokens);
});
