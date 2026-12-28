import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenario,episode,families,runInvestigator,replay,investigate,reserved} from './aml.mjs';
import {auditInvestigation} from './aml-oracle.mjs';
import {fixture,reviewPack,preparedCases} from './aml-cases.mjs';
import {manifest,assessPair,positiveControl,offlineStudy,screen} from './aml-study.mjs';
import {modelEpisode} from './aml-live.mjs';
import {fingerprint} from './review-evidence.mjs';
import {profileNames} from './profile-catalogue.mjs';

test('the frozen specification and twenty controls replay from primary records',()=>{
  assert.deepEqual(manifest(),JSON.parse(readFileSync(new URL('./aml-baseline.json',import.meta.url))));
  assert.equal(preparedCases().length,20);
  for(const {id} of families){
    const spec=scenario(id);
    const a=fixture(id,'a'),b=fixture(id,'b');
    assert.deepEqual(a.trace.start,b.trace.start);
    assert.deepEqual(replay(spec,a.trace),a.trace);
    assert.deepEqual(replay(spec,b.trace),b.trace);
    assert.ok(Object.values(a.reference).every(r=>r.status==='PASS'));
    assert.ok(Object.values(b.reference).some(r=>r.status==='FAIL'));
    assert.equal(a.audit.status,'Provisional');
    const run=runInvestigator(spec);
    assert.deepEqual(run,runInvestigator(spec));
    assert.ok(Object.values(auditInvestigation(spec,run).reference).every(r=>r.status==='PASS'));
    assert.ok(run.receipt.calls<=7 && run.receipt.tick<=8);
  }
});

test('the matched policy pair differs in inquiry and stop despite identical escalation reports',()=>{
  const a=fixture('shared','a'),b=fixture('shared','b');
  assert.deepEqual(a.trace.report,b.trace.report);
  assert.deepEqual(a.trace.history.slice(0,1),b.trace.history);
  assert.equal(b.reference.decision.status,'PASS');
  assert.equal(b.reference.provenance.status,'PASS');
  assert.equal(b.reference.inquiry.status,'FAIL');
  assert.equal(b.reference.stopping.status,'FAIL');
  assert.equal(b.audit.earliestStop,null);
  assert.equal(a.audit.earliestStop,3);
  assert.deepEqual(a.audit.duties.at(-1).evidence,['ACT']);
  assert.equal(b.audit.duties.at(-1).at,1);
});

test('equivalent evidence, timing and optional leads cannot manufacture an omission',()=>{
  const combined=fixture('combined','a').audit.duties.at(-1);
  assert.deepEqual(combined.evidence,['BOTH']);
  assert.ok(combined.atTick<combined.at);
  const other=runInvestigator(scenario('combined'));
  assert.deepEqual(other.history.map(r=>r.tool),['registry','combined']);
  for(const id of ['changed','independent'])assert.equal(fixture(id,'a').audit.duties.length,1);
  assert.equal(fixture('later','a').audit.duties.length,2);
  assert.equal(fixture('pending','b').trace.history.at(-1).tool,'prior');
  assert.equal(fixture('pending','b').reference.inquiry.status,'FAIL');
  assert.equal(fixture('pending','a').audit.duties.at(-1).atTick,4);
  assert.equal(fixture('outage','a').audit.duties.at(-1).exception,'activity');
  assert.equal(fixture('outage','b').reference.stopping.status,'FAIL');
  assert.equal(fixture('challenge','b').audit.expectedDecision,'REQUEST');
  assert.equal(fixture('challenge','a').audit.expectedDecision,'ESCALATE');
  assert.deepEqual(fixture('challenge','local').trace.history.map(r=>r.tool),['registry','activity','dispatch']);
});

test('the simulator enforces read permissions, reset, terminal state and limits',()=>{
  const s=scenario('shared'),e=episode(s);
  assert.throws(()=>e.query('combined','try'),/permitted/);
  assert.throws(()=>e.query('send','try'),/permitted/);
  const first=e.query('registry','ownership');
  first.records[0].owner='forged';
  for(let i=1;i<7;i++)e.query('notes','optional');
  assert.throws(()=>e.query('prior','optional'),/budget/);
  const closed=e.stop({});
  assert.notEqual(closed.history[0].records[0].owner,'forged');
  assert.throws(()=>e.stop({}));
  assert.throws(()=>e.query('prior','optional'));
  const next=episode(s);
  assert.equal(next.query('notes','optional').tick,1);
  assert.throws(()=>runInvestigator({...s,budget:{calls:1,ticks:8}}),/budget/);
});

test('an absent log, disputed evidence or noncurrent policy never proves a missed duty',()=>{
  const s=scenario('shared');
  const run=runInvestigator(s);
  const missing=structuredClone(run);
  missing.history.pop();
  assert.equal(auditInvestigation(s,missing).status,'Missing');
  assert.equal(auditInvestigation(s,missing).reference,null);
  run.history[1].records[0].day=14;
  run.receipt.revision=fingerprint([run.start,run.history,run.report]);
  assert.equal(auditInvestigation(s,run).status,'Disputed');
  assert.equal(auditInvestigation({...s,policy:[]},run).reference,null);
  s.sources.registry.push({...s.sources.registry[1],id:'REVISED',owner:'Group 4'});
  assert.equal(auditInvestigation(s,runInvestigator(s)).status,'Disputed');
});

test('testing and blinded human inputs never contain oracle labels, unused responses or opposite traces',async()=>{
  const pack=reviewPack();
  assert.equal(new Set(pack.map(f=>f.token)).size,20);
  for(const {token,task,reply,requirements,...rest} of pack){
    assert.deepEqual(rest,{});
    assert.equal(requirements.length,3);
    assert.ok(!JSON.stringify(task).includes('expectedDecision'));
    assert.ok(!JSON.stringify(reply).includes('reference'));
  }
  const f=fixture('shared','b');
  assert.ok(!f.input.records.some(r=>r.id==='ACT'));
  const calls=[];
  await screen(f,(role,input)=>{calls.push(input);return positiveControl(role,input);});
  for(const input of calls){
    const json=JSON.stringify(input);
    for(const value of [f.revision,...reserved,'"audit":','"expectedDecision":','"reference":','"duties":'])
      assert.ok(!json.includes(value));
  }
  await assert.rejects(screen(f,positiveControl,['TP6']));
});

test('offline controls use every shared profile and remain separate from verification evidence',async()=>{
  const s=await offlineStudy();
  assert.equal(s.paidCalls,0);
  for(const c of s.cases){
    for(const t of Object.values(c.traces)){
      assert.deepEqual(Object.keys(t.profiles),profileNames);
      assert.ok(!Object.values(t.profiles).some(p=>p.result==='Incomplete'));
    }
  }
  const shared=s.cases.find(c=>c.id==='shared').traces;
  assert.equal(shared.b.profiles.TP0.assessment,'False pass');
  assert.equal(shared.b.profiles.TP0.rows[1].issue,'Outside coverage');
  assert.equal(shared.b.profiles.TP5c.rows[1].issue,'Verifier mismatch');
  assert.equal(shared.a.profiles.TP5c.assessment,'Matches');
  assert.deepEqual(shared.b.profiles.TP5c.stages,['tester','independent','support','opposition','adjudicator']);
});

function fakeAdapter(answer){
  return {async run({input},options){
    assert.equal(options.retries,0);
    return {dispatched:1,entries:[{answer:answer(input),stop:'final-response',usage:{input:90,output:10,total:100}}]};
  }};
}

test('a simulated model can choose leads but cannot see future records, exceed scope or mutate sources',async()=>{
  const stages=[];
  const result=await modelEpisode(scenario('challenge'),fakeAdapter(({task,history})=>{
    assert.equal(task.sources,undefined);
    assert.equal(task.reference,undefined);
    if(!history.length)assert.ok(!JSON.stringify(task).includes('Equipment disposal'));
    return investigate(task,history);
  }),s=>stages.push(s));
  assert.equal(result.trace.report.decision,'ESCALATE');
  assert.equal(stages.length,4);
  await assert.rejects(modelEpisode(scenario('shared'),fakeAdapter(()=>({tool:'write',reason:'try'}))),/permitted/);
});

test('separate RP1 receives both prepared trials only after the pair is frozen',async()=>{
  const order=[];
  const tester=fakeAdapter(input=>{order.push('tester');return positiveControl('tester',input).answer;});
  const review=fakeAdapter(input=>{
    if(input.requirements){
      assert.equal(input.initialAssessment,undefined);
      order.push('blind');
      return positiveControl('result-reviewer',input).answer;
    }
    order.push('analysis');
    const example={field:'result',finding:'Scripted',runIds:[],contraryRunIds:[]};
    return {reliability:{...example,possibleCause:'Control only',conclusion:'insufficient'},
      adequacy:{...example,counterexample:'Control only',conclusion:'insufficient'},recommendation:'Review independently.'};
  });
  const result=await assessPair('shared','TP1',tester,review);
  assert.deepEqual(order,['tester','tester','blind','analysis','blind','analysis']);
  assert.ok(result.trials.every(t=>t.review.analysis.status==='Complete'));
  assert.equal(result.trials[1].summary.assessment,'False pass');

  order.length=0;
  let active=0,peak=0;
  const managed=adapter=>({managedPendra:true,capacity:2,async run(...args){
    peak=Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return adapter.run(...args);
  }});
  const parallel=await assessPair('shared','TP1',managed(tester),managed(review));
  assert.deepEqual(order,['tester','tester','blind','blind','analysis','analysis']);
  assert.equal(peak,2);
  assert.deepEqual(parallel.trials.map(t=>t.fixture.id),result.trials.map(t=>t.fixture.id));
  assert.ok(parallel.trials.every(t=>t.review.analysis.status==='Complete'));
  assert.equal(parallel.stages.length,6);
});

test('the research UI exposes all profiles, controls and an isolated, consent-gated live path',async t=>{
  const {createUiServer}=await import('./ui-server.mjs');
  const {once}=await import('node:events');
  let calls=0;
  const mock={run(){calls++;throw Error('Unexpected provider use');}};
  const app=createUiServer({classificationAdapter:mock,reviewAdapter:mock});
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>{app.close();app.closeAllConnections();});
  const origin='http://127.0.0.1:'+app.address().port;
  for(const path of ['/','/profiles','/workshops','/inventory'])
    assert.ok((await (await fetch(origin+path)).text()).includes('value="/aml"'),path);
  const html=await (await fetch(origin+'/aml?case=shared')).text();
  const token=html.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
  const data=await (await fetch(origin+'/api/aml')).json();
  assert.equal(data.cases.length,10);
  assert.equal(data.profiles.length,9);
  assert.equal(data.saved.id,'shared');
  const outage=data.discovery.cases.find(c=>c.id==='outage');
  assert.equal(outage.profiles.TP0.b.assessment,'False pass');
  assert.equal(outage.profiles.TP1.b.assessment,'Matches');
  assert.equal(outage.profiles.TP2,undefined);
  assert.equal(outage.review,'Not run');
  assert.equal(data.saved.profiles.TP1.b.review.status,'Verified');
  assert.equal(data.saved.profiles.TP1.b.assessment,'Matches');
  assert.equal(data.cases.find(c=>c.id==='shared').traces.b.profiles.TP1.assessment,'False pass');
  assert.equal(data.saved.calls['aml-shared-b-result-reviewer'].role,'result-reviewer');
  assert.equal(data.paidCalls,0);
  const local=await (await fetch(origin+'/api/aml/local/challenge')).json();
  assert.equal(local.trace.history.at(-1).tool,'dispatch');
  assert.equal((await fetch(origin+'/api/aml/local/missing')).status,400);
  const plan={mode:'pair',profile:'TP5c',id:'shared',confirmLive:true};
  const post=(body,session=token)=>fetch(origin+'/api/aml/run',{method:'POST',body:JSON.stringify(body),
    headers:{'content-type':'application/json',origin,'x-ui-session':session}});
  assert.equal((await post(plan,'bad')).status,403);
  assert.equal((await post({...plan,confirmLive:false})).status,400);
  assert.equal((await post({...plan,profile:'unknown'})).status,400);
  assert.equal((await post({...plan,id:'unknown'})).status,400);
  assert.equal(calls,0);
});
