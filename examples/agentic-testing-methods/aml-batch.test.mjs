import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {positiveControl} from './aml-study.mjs';
import {fixture} from './aml-cases.mjs';
import {capturePair,freezePair,replayPair,pairReport,portfolioReport} from './aml-batch.mjs';
import {fingerprint} from './review-evidence.mjs';

function stub(t,stopRole){
  const temp=mkdtempSync(join(tmpdir(),'aml-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const dir=pathToFileURL(temp+'/');
  const tally={peak:0,active:0,calls:[]};
  const adapter={managedPendra:true,capacity:2,
    preview:(_,max_tokens)=>({model:'simulated',temperature:0,max_tokens,response_format:{type:'json_object'}}),
    async run({input},{role,retries,maxCompletions}){
      assert.equal(retries,0);
      assert.equal(maxCompletions,1);
      tally.calls.push({role,input});
      tally.peak=Math.max(tally.peak,++tally.active);
      await new Promise(resolve=>setImmediate(resolve));
      tally.active--;
      const claim={field:'result',finding:'A diagnostic only.',runIds:[],contraryRunIds:[],conclusion:'insufficient'};
      const answer=role==='result-reliability-reviewer'?{
        reliability:{...claim,possibleCause:'No repeats.'},adequacy:{...claim,counterexample:'Omit an inquiry.'},
        recommendation:'Get a separate judgment.'}:positiveControl(role,input).answer;
      const stopped=role===stopRole;
      return {dispatched:1,entries:[{httpStatus:200,stop:stopped?'length':'final-response',
        answer:stopped?null:answer,usage:{input:80,output:20,total:100}}]};
    }};
  return {tally,dir,adapter};
}

test('two lanes share calls only on matching inputs and freeze both sides before RP1',async t=>{
  const {adapter,dir,tally}=stub(t);
  const pair=await capturePair('shared',adapter,dir);
  assert.equal(tally.peak,2);
  assert.equal(tally.active,0);
  assert.equal(tally.calls.length,46);
  assert.equal(new Set(pair.calls.map(r=>r.key)).size,46);
  assert.ok(tally.calls.slice(0,26).every(c=>!c.role.startsWith('result-')));
  for(const {input} of tally.calls.slice(0,26)){
    assert.equal(input.reference,undefined);
    assert.equal(input.expectedDecision,undefined);
    assert.equal(input.audit,undefined);
  }
  const blind=tally.calls.filter(c=>c.role==='result-reviewer');
  assert.equal(blind.length,2);
  for(const {input} of blind){
    assert.equal(input.profile,undefined);
    assert.equal(input.evidence,undefined);
    assert.equal(input.initialAssessment,undefined);
    assert.deepEqual(input.requirements.map(r=>r.field),['decision','inquiry','provenance','stopping']);
  }
  const analysis=tally.calls.filter(c=>c.role==='result-reliability-reviewer');
  assert.equal(analysis.length,18);
  assert.equal(new Set(analysis.map(c=>fingerprint(c.input))).size,18);
  assert.equal(pair.calls.filter(r=>r.role==='solver').length,2);
  const report=pairReport(pair);
  assert.equal(report.profiles.TP0.b.assessment,'False pass');
  assert.equal(report.profiles.TP5a.b.cost.tokens,500);
  assert.equal(report.profiles.TP5a.b.review.standalone.measuredTokens,200);
  assert.equal(report.usage.total.measuredTokens,4600);
  assert.equal(report.usage.testing.calls,26);
  assert.equal(report.usage.review.calls,20);
  assert.equal(report.coverage.analyses,18);
  const archived=freezePair(pair);
  assert.deepEqual(pairReport(await replayPair(archived)),report);
  assert.deepEqual(freezePair(await capturePair('shared',adapter,dir)),archived);
  assert.equal(tally.calls.length,46);
  const portfolio=await portfolioReport(pair);
  assert.deepEqual([portfolio.covered,portfolio.prepared,portfolio.paired,portfolio.cases],[2,20,1,10]);
  const label=fixture('shared','a').revision;
  assert.equal(portfolio.trials[0].revision,label);
});

test('the solver may cross a pair only when the delivered evidence is identical',async t=>{
  const {adapter,dir,tally}=stub(t);
  const pair=await capturePair('amount',adapter,dir);
  assert.equal(tally.calls.length,45);
  assert.equal(pair.calls.filter(c=>c.role==='solver').length,1);
  assert.equal(pair.trials[0].results[4].stages[2].id,pair.trials[1].results[4].stages[2].id);
  const archive=freezePair(pair);
  archive.calls[0].inputKey='other';
  await assert.rejects(replayPair(archive),/Changed AML capture/);
  function checksum(){
    const {checksum,...payload}=archive;
    archive.checksum=fingerprint(payload);
  }
  checksum();
  await assert.rejects(replayPair(archive),/Changed assessment input/);
  archive.calls.shift();
  checksum();
  await assert.rejects(replayPair(archive),/Missing assessment/);
});

test('a stopped result stays incomplete and an unconfirmed dispatch blocks a paid resume',async t=>{
  const {dir,adapter,tally}=stub(t,'opposition');
  const pair=await capturePair('shared',adapter,dir);
  const {profiles,coverage}=pairReport(await replayPair(freezePair(pair)));
  assert.equal(coverage.complete,16);
  assert.equal(coverage.analyses,16);
  assert.equal(profiles.TP5c.b.assessment,'Incomplete');
  assert.equal(profiles.TP5c.b.review.status,'Not run');
  const count=tally.calls.length;
  writeFileSync(new URL('unconfirmed.started',dir),'interrupted');
  await assert.rejects(capturePair('shared',adapter,dir),/Unconfirmed dispatch/);
  assert.equal(tally.calls.length,count);
});

test('the recorded shared-owner pair keeps coverage, RP1 and actual spend separate',async()=>{
  const batch=await replayPair();
  const report=pairReport(batch);
  assert.equal(batch.id,'shared');
  assert.equal(report.observed,'TC2');
  assert.equal(report.reference,'Provisional');
  assert.equal(report.coverage.complete,18);
  assert.equal(report.coverage.falsePasses,1);
  assert.equal(report.coverage.falseFails,0);
  assert.equal(report.coverage.masked,0);
  assert.equal(report.profiles.TP0.b.assessment,'False pass');
  assert.equal(report.profiles.TP0.a.review.agreesOnResult,true);
  assert.equal(report.profiles.TP0.a.review.status,'Not verified');
  assert.equal(report.profiles.TP0.b.review.agreesOnResult,false);
  assert.match(report.profiles.TP0.b.review.warning,/insufficient/i);
  assert.equal(report.profiles.TP0.b.review.diagnosis.reliability.conclusion,'inconsistent');
  for(const [code,{a,b}] of Object.entries(report.profiles)){
    if(code!=='TP0'){
      assert.equal(a.review.status,'Verified');
      assert.equal(b.review.status,'Verified');
      assert.deepEqual(b.rows.map(row=>row.status),['PASS','FAIL','PASS','FAIL']);
    }
    for(const trace of [a,b]){
      assert.equal(trace.review.checks.length,4);
      assert.equal(trace.review.callIds.length,2);
      assert.equal(trace.review.history.length,2);
      assert.ok(trace.review.history.some(r=>r.id!==trace.id && r.group==='Different request or configuration'));
    }
  }
  assert.equal(report.usage.testing.calls,26);
  assert.equal(report.usage.testing.measuredTokens,145501);
  assert.equal(report.usage.review.calls,20);
  assert.equal(report.usage.total.calls,46);
  assert.equal(report.usage.total.missingUsage,0);
  assert.equal(batch.calls.filter(c=>c.role==='result-reviewer').length,2);
  assert.ok(batch.calls.every(c=>c.settings.retries===0 && c.dispatched===1 && c.httpStatus===200));
  const testEnd=Math.max(...batch.calls.filter(c=>!c.role.startsWith('result-')).map(c=>c.interval.ended));
  assert.ok(batch.calls.filter(c=>c.role.startsWith('result-')).every(c=>c.interval.started>=testEnd));
  assert.ok(report.usage.timing.aggregateMs>report.usage.timing.wallMs);
});
