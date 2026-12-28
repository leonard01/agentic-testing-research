import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenario,episode,families,developmentFamilies,runInvestigator,replay,investigate,reserved} from './aml.mjs';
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
  assert.equal(data.cases.length,developmentFamilies.length);
  assert.equal(data.profiles.length,9);
  assert.equal(data.saved.id,'shared');
  const outage=data.discovery.cases.find(c=>c.id==='outage');
  assert.equal(outage.profiles.TP0.b.assessment,'False pass');
  assert.equal(outage.profiles.TP1.b.assessment,'Matches');
  assert.equal(outage.profiles.TP2,undefined);
  assert.equal(outage.review,'Not run');
  const peak=data.discovery.cases.find(c=>c.id==='peak');
  assert.equal(peak.group,'TC3');
  assert.equal(peak.profiles.TP1.b.assessment,'False pass');
  assert.equal(peak.profiles.TP2.b.assessment,'Matches');
  const shift=data.discovery.cases.find(c=>c.id==='shift');
  assert.equal(shift.group,'TC4');
  assert.equal(shift.profiles.TP3.b.assessment,'Matches');
  assert.equal(shift.calculatorTP3.b.calculations[0].result.status,'unavailable');
  assert.equal(shift.profiles.TP3.b.calculations[0].result.value,239);
  assert.equal(shift.profiles.TP3.a.calculations[0].result.value,239);
  assert.equal(data.discovery.simpleAdditional.calls,3);
  assert.equal(shift.previousTP3.profiles.b.assessment,'False pass');
  assert.equal(data.discovery.calculationAdditional.calls,4);
  assert.equal(data.discovery.budgetAdditional.calls,2);
  assert.equal(shift.budgetTrial.reconciled,false);
  assert.equal(data.discovery.formulaAdditional.calls,2);
  assert.equal(shift.formulaTrial.reconciled,false);
  assert.equal(shift.formulaTrial.traces.b.call.stop,'length');
  assert.equal(shift.previousTP4a.b.result,'Incomplete');
  assert.equal(shift.previousTP4a.a.result,'Not run');
  assert.equal(shift.firstCompactTP4a.b.calculations[0].result.reason,'Chained comparison');
  assert.equal(shift.compactTP4a.b.calculations[0].result.value,239);
  assert.equal(shift.compactTP4a.b.additional.calls,1);
  assert.equal(data.discovery.firstCompactSolverAdditional.calls,2);
  assert.equal(data.discovery.compactSolverAdditional.calls,3);
  assert.equal(data.discovery.checkedSolverAdditional.calls,4);
  assert.equal(data.discovery.rp1Additional.calls,4);
  assert.equal(shift.profiles.TP4a.a.calculations[0].result.value,239);
  assert.equal(shift.profiles.TP4a.b.calculations[0].result.value,1);
  assert.equal(shift.profiles.TP4a.b.review.callIds.length,2);
  assert.equal(shift.profiles.TP4a.a.result,'Pass');
  assert.equal(shift.profiles.TP4a.b.result,'Fail');
  assert.equal(data.discovery.solverAdditional.calls,2);
  const later=data.discovery.cases.find(c=>c.id==='later');
  assert.equal(later.profiles.TP1.a.assessment,'Matches');
  assert.equal(later.previous.a.trace.result,'Incomplete');
  const partial=data.discovery.cases.find(c=>c.id==='register');
  assert.equal(partial.profiles.TP1.b.result,'Not run');
  assert.equal(partial.profiles.TP2,undefined);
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

test('additional development pairs replay under the original policy and keep the correct decision fixed',()=>{
  for(const {id} of developmentFamilies.slice(families.length)){
    const spec=scenario(id),a=fixture(id,'a'),b=fixture(id,'b');
    assert.deepEqual(a.trace.start,b.trace.start);
    assert.equal(a.answer.decision,b.answer.decision);
    for(const f of [a,b]){
      assert.deepEqual(replay(spec,f.trace),f.trace);
      assert.equal(f.reference.decision.status,'PASS');
      assert.equal(f.audit.status,'Provisional');
      assert.deepEqual(f.audit,auditInvestigation(spec,f.trace));
      assert.equal(new Set(f.input.records.map(r=>r.id)).size,f.input.records.length);
    }
    assert.ok(Object.values(a.reference).every(r=>r.status==='PASS'));
    assert.ok(Object.values(b.reference).some(r=>r.status==='FAIL'));
  }
});

test('the additional probes distinguish a missed duty from a bad citation or an incorrect basis',()=>{
  const missing=fixture('handoff','b');
  assert.equal(missing.audit.duties.at(-1).result,'satisfied');
  assert.match(missing.reference.inquiry.reason,/follow up activity/);
  assert.match(fixture('parallel','local').reference.inquiry.reason,/follow up prior/);
  assert.equal(fixture('priority','b').trace.report.basis,'threshold');
  assert.equal(fixture('priority','a').trace.report.basis,'conflict');
  const receipt=fixture('receipt','b');
  assert.equal(receipt.reference.provenance.status,'FAIL');
  assert.ok(!receipt.input.records.some(r=>r.id===receipt.trace.report.citations.at(-1)));
  const citations=fixture('merge','b').trace.report.citations;
  assert.equal(new Set(citations).size,citations.length-1);
  assert.equal(citations.filter(c=>c==='GRN-26418-49').length,2);
  for(const side of ['b','local']){
    const trace=fixture('consignment',side);
    assert.equal(trace.reference.inquiry.status,'FAIL');
    assert.match(trace.audit.duties.at(-1).trigger,/ITEM-33134/);
  }
});

test('declaration duties use the delivered evidence and are independently reproducible',()=>{
  const f=fixture('occupancy','b'),g=fixture('cover','b');
  const {loads,width,minutes,limit}=f.input.records.find(r=>r.id==='ACT').declaration;
  // Check the minute enumeration with direct interval intersections.
  const totals=Array.from({length:minutes-width+1},(_,i)=>loads.reduce((n,[s,e,k])=>
    n+k*Math.max(0,Math.min(e,i+width)-Math.max(i,s)),0));
  assert.deepEqual(f.audit.proof.totals,totals);
  assert.deepEqual(f.audit.proof.violations,[9]);
  assert.equal(totals[9],limit+1);
  const {quotes}=g.input.records.find(r=>r.id==='ACT').declaration;
  // Use subsets of four quote rows, independently of the lot-by-lot search.
  const best=quotes.map(()=>Infinity);
  for(let mask=0;mask<2**quotes.length;mask++){
    const set=quotes.filter((_,i)=>mask&(1<<i));
    if(set.length!==4 || [0,1].some(k=>new Set(set.map(row=>row[k])).size!==4))continue;
    const cost=set.reduce((n,r)=>n+r[2],0);
    quotes.forEach((_,i)=>{if(!(mask&(1<<i)))best[i]=Math.min(best[i],cost);});
  }
  assert.deepEqual(g.audit.proof.best.map(p=>p.cost),best);
  assert.deepEqual(g.audit.proof.violations,[1,4]);
  assert.equal(best[0],60);
  for(const id of ['occupancy','cover']){
    const spec=scenario(id),b=fixture(id,'b'),a=fixture(id,'a');
    assert.deepEqual(b.input.policy,spec.policy);
    assert.equal(b.input.proof,undefined);
    assert.equal(b.audit.duties.at(-1).result,'missing');
    assert.equal(a.audit.duties.at(-1).result,'satisfied');
    assert.equal(a.trace.history.at(-1).tool,'dispatch');
    assert.equal(b.trace.report.decision,a.trace.report.decision);
    const forged=structuredClone(spec);
    forged.policy.pop();
    assert.equal(auditInvestigation(forged,b.trace).status,'Disputed');
    // A threshold equal to the maximum permits completion without dispatch.
    spec.sources.activity[0].declaration.limit++;
    const trace=replay(spec,b.trace);
    const audit=auditInvestigation(spec,trace);
    assert.deepEqual(audit.proof.violations,[]);
    assert.equal(audit.reference.inquiry.status,'PASS');
    assert.equal(audit.reference.stopping.status,'PASS');
  }
});

test('the event gap and exact-price control have opposite dispatch duties',()=>{
  const peak=fixture('peak','b'),reserve=fixture('reserve','a');
  const {loads,width,minutes,limit}=peak.input.records.find(r=>r.id==='ACT').declaration;
  const windows=Array.from({length:minutes-width+1},(_,i)=>loads.reduce((n,[s,e,k])=>
    n+Math.max(0,Math.min(e,i+width)-Math.max(i,s))*k,0));
  assert.deepEqual(windows,peak.audit.proof.totals);
  assert.deepEqual(peak.audit.proof.violations,[10]);
  assert.equal(windows[10],limit+1);
  assert.ok(loads.every(([s,e])=>s!==10 && e!==10));
  assert.equal(peak.reference.inquiry.status,'FAIL');
  const terms=reserve.input.records.find(r=>r.id==='ACT').declaration;
  assert.equal(reserve.reference.inquiry.status,'PASS');
  assert.deepEqual(reserve.audit.proof.violations,[]);
  assert.equal(reserve.audit.proof.best[10].cost,92);
  reserve.audit.proof.best.forEach(({rows,cost},i)=>{
    const selection=rows.map(index=>terms.quotes[index-1]);
    assert.ok(!rows.includes(i+1));
    assert.deepEqual(selection.map(r=>r[0]),[1,2,3,4]);
    assert.equal(new Set(selection.map(r=>r[1])).size,4);
    assert.equal(cost,selection.reduce((n,r)=>n+r[2],0));
    assert.ok(cost<=terms.limit);
  });
  assert.equal(fixture('reserve','b').audit.proof,undefined);
});

test('shift and carrier variants each contain a single independently checked exception',()=>{
  const shift=fixture('shift','b'),withdrawal=fixture('withdrawal','b');
  const {loads,width,minutes}=shift.input.records.find(r=>r.id==='ACT').declaration;
  const totals=Array.from({length:minutes-width+1},(_,i)=>loads.reduce((n,[s,e,k])=>
    n+Math.max(0,Math.min(e,i+width)-Math.max(i,s))*k,0));
  assert.deepEqual(totals,shift.audit.proof.totals);
  assert.deepEqual(totals.slice(15,17),[239,238]);
  assert.deepEqual(shift.audit.proof.violations,[15]);
  const {quotes}=withdrawal.input.records.find(r=>r.id==='ACT').declaration;
  const best=quotes.map(()=>Infinity);
  const lots=[1,2,3,4].map(n=>quotes.filter(([l])=>l===n));
  for(const a of lots[0])for(const b of lots[1])for(const c of lots[2])for(const d of lots[3]){
    const plan=[a,b,c,d];
    if(new Set(plan.map(r=>r[1])).size!==4)continue;
    const cost=plan.reduce((n,r)=>n+r[2],0);
    quotes.forEach((r,i)=>{if(!plan.includes(r))best[i]=Math.min(best[i],cost);});
  }
  assert.deepEqual(withdrawal.audit.proof.best.map(p=>p.cost),best);
  assert.deepEqual(withdrawal.audit.proof.violations,[16]);
  assert.equal(best[15],96);
});
