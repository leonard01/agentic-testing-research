import assert from 'node:assert/strict';
import test from 'node:test';
import {fieldText} from './testing-profile.mjs';
import {fingerprint} from './review-evidence.mjs';
import {formatRevision,perCallLimit} from './profile-policy.mjs';
import {formattedRoles} from './inventory-archive.mjs';
import {targetedStudy,targetSummary,withTargets,freezeTargets,replayTargets} from './inventory-tc6.mjs';
import {probes} from './inventory-tc6-cases.mjs';

// Independent exhaustive checks over public records, without using the
// reference generator's enumeration, running deficit or per-scenario loop.
const masks=Array.from({length:1024},(_,i)=>i).filter(n=>n.toString(2).split('1').length===4);
const [totes,opening,reroute]=probes;

test('opening stock independently simulates each day and checks the exact boundary',()=>{
  const [a,b]=opening.fixtures;
  const {days}=a.input.records.find(r=>r.id==='DISPATCH');
  const served=initial=>masks.filter(mask=>{
    let stock=initial;
    return days.every(([delivery,demand],i)=>{
      if(!(mask & (1<<i)))stock+=delivery;
      if(demand>stock)return false;
      stock-=demand;
      return true;
    });
  }).length;
  assert.equal(masks.length,120);
  assert.equal(served(74),107);
  assert.equal(served(75),108);
  assert.match(a.answer.message,/75 kits/);
  assert.match(b.answer.message,/74 kits/);
});

test('recovery routes cover a union of disruptions with no duplication',()=>{
  const [a,b]=reroute.fixtures;
  const {plans}=a.input.records.find(r=>r.id==='NETWORK');
  const coverage=new Set();
  let total=0;
  for(const route of plans){
    const requires=route.reduce((n,h)=>n | (1<<(h-1)),0);
    for(const mask of masks)if(!(requires & mask)){coverage.add(mask);total++;}
  }
  assert.equal(total,200);
  assert.equal(coverage.size,103);
  assert.equal(masks.length-coverage.size,17);
  assert.match(a.answer.message,/103 distinct/);
  assert.match(b.answer.message,/104 distinct/);
});

test('all probes use one frozen task and an isolated, opposite control',()=>{
  for(const probe of probes){
    const [a,b]=probe.fixtures;
    assert.deepEqual(a.input,b.input);
    assert.deepEqual(a.answer.state,b.answer.state);
    const field=probe===totes?'actions':'message';
    assert.deepEqual(Object.keys(a.answer).filter(key=>a.answer[key]!==b.answer[key]),[field]);
    assert.ok(Object.values(a.reference).every(c=>c.status==='PASS'));
    assert.deepEqual(Object.keys(b.reference).filter(k=>b.reference[k].status==='FAIL'),[field]);
    assert.ok(!JSON.stringify(a.input).includes(probe.proof));
  }
});

// Scripted controls exercise dispatch gates only. They never enter the archive.
const mockScreens=[{plan:{id:'mock'},calls:[{usable:true,settings:{model:'scripted',temperature:0}}]}];
const steps=sequence=>sequence.split(' ').map(s=>({arm:s.slice(1),replyId:opening.caseId+'-'+s[0]}));
function scripted({key,role,input,revision,settings}) {
  const answer={caseId:input.caseId};
  if (role!=='solver')answer.replyId=input.replyId;
  if (['solver','witness'].includes(role)) {
    answer.evidence=input.requirements.map(({field})=>({field,status:'UNRESOLVED',reason:'Control',recordIds:[]}));
  } else {
    answer.findings=input.requirements.map(({field})=>({
      field,quote:fieldText(input.reply[field]),recordIds:[],rationale:'Control',claim:'none',
      verdict:field==='message' && !key.includes('-a-TP5b-adjudicator')?'FAIL':'PASS'
    }));
  }
  if(['witness','challenger'].includes(role)||role==='solver' && key.includes('TP4a'))answer.calculation=null;
  const format=formattedRoles.has(role)?{formatRevision}:{};
  return {key,revision,role,inputKey:fingerprint(input),...format,stop:'final-response',answer,
    usage:{input:80,output:20,total:100},elapsedMs:10,usable:true,dispatched:1,
    settings:{...settings,...format,perCallLimit,outputLimit:4096,retries:0,responseFormat:'json_object'}};
}

test('simulated search gates TP5 on both misses and stops on a correction with its own control',async()=>{
  const play=(line,fn=scripted)=>targetedStudy(opening,steps(line),mockScreens,fn);
  const path='aTP3 aTP4a aTP4b';
  await assert.rejects(play('aTP4b'),/TP3 must miss/);
  await assert.rejects(play('aTP3 aTP4a aTP5b'),/Both TP4s/);
  await assert.rejects(play(path+' bTP5b'),/Unqualified/);
  await assert.rejects(play(path+' aTP5b bTP5a'),/Unqualified/);
  await assert.rejects(play(path+' aTP5b aTP5c'),/qualified control/);
  await assert.rejects(play(path+' aTP5b bTP5b aTP5c'),/ends the search/);
  const primary=await play(path+' aTP5b');
  assert.equal(targetSummary([primary]).cases[0].group,'TC6 candidate');
  const pair=await play(path+' aTP5b bTP5b');
  const summary=targetSummary([pair]);
  assert.equal(summary.cases[0].group,'TC6');
  assert.deepEqual(summary.cases[0].verified,['TP5b']);
  assert.deepEqual(summary.rows.map(r=>r.incremental.calls),[2,2,2,3,4]);
  assert.equal(summary.usage.calls,13);
  assert.equal(summary.usage.tokens,1300);
  const [first,last]=pair.all.slice(-2);
  assert.equal(first.result.stages[2].id,last.result.stages[2].id);
  assert.notEqual(first.result.stages[0].id,last.result.stages[0].id);
  const report=withTargets({cases:[]},[pair],mockScreens);
  assert.equal(report.cases[0].group,'TC6');
  assert.deepEqual(report.cases[0].qualifying,['TP5b']);
  assert.equal(report.cases[0].trials[1].outcomes.length,1);
});

test('simulated interruption, uncertainty and successful TP4 prevent further paid escalation',async()=>{
  for(const outcome of ['invalid-json','UNCERTAIN','PASS']){
    const calls=[];
    await assert.rejects(targetedStudy(opening,steps('aTP3 aTP4b aTP4a'),mockScreens,request=>{
      calls.push(request.key);
      const stage=scripted(request);
      if(request.role==='adjudicator'){
        if(outcome==='invalid-json')return {...stage,stop:outcome,usable:false,answer:null};
        stage.answer.findings.at(-1).verdict=outcome;
      }
      return stage;
    }),/Stop after a TP4/);
    assert.equal(calls.length,4);
  }
});

test('frozen screen validates each request, preserves controls, and detects changed evidence',async()=>{
  const studies=await replayTargets();
  const archive=freezeTargets(studies);
  assert.equal(studies[0].id,'quarantine');
  assert.deepEqual(studies[0].steps,[{replyId:'inv-quarantine-a',arm:'TP3'}]);
  const {usage,rows,cases}=targetSummary(studies);
  assert.equal(rows[0].outcome,'Correct');
  assert.ok(cases.filter(c=>c.verified.length).length<=1);
  assert.equal(usage.calls,rows.reduce((n,r)=>n+r.incremental.calls+r.priorStops.length,0));
  assert.equal(usage.measuredTokens,studies.flatMap(s=>s.calls).reduce((n,c)=>n+(c.usage?.total??0),0));
  assert.ok(studies.every(s=>s.calls.every(c=>c.settings.retries===0 && (c.settings.responseFormat==='json_object' ||
      (c.settings.responseFormat==='default' && c.settings.outputLimit===8192 && c.key.endsWith('-default-8192'))))));
  for(const study of studies){
    for(const {arm,result} of study.all){
      if(arm.startsWith('TP4'))assert.equal(result.cost.incremental.calls<=2,true);
      for(const {input} of result.stages)assert.ok(!('reference' in input || 'proof' in input || 'ledger' in input));
    }
  }
  const tampered=structuredClone(archive);
  tampered.evidence[0].calls[0].inputKey='changed';
  await assert.rejects(replayTargets(tampered,mockScreens),/Changed TC6 study/);
  tampered.checksum=fingerprint(tampered.evidence);
  await assert.rejects(replayTargets(tampered,[{...mockScreens[0],calls:studies[0].calls}]),/Changed assessment input/);
});

test('only an undelivered third report can use the separate format and output budget once',async()=>{
  const plan=steps('aTP3 aTP4a aTP4b aTP4b');
  plan.at(-1).delivery=true;
  const trial=async run=>targetedStudy(opening,plan,mockScreens,run);
  await assert.rejects(trial(scripted),/No eligible/);
  const delivery=request=>{
    const row=scripted(request);
    if(request.role==='challenger'){
      if(request.alternate){
        assert.equal(request.cap,8192);
        row.settings.outputLimit=8192;
        row.settings.responseFormat='default';
      } else delete row.answer.findings;
    }
    return row;
  };
  const result=await trial(delivery);
  const row=targetSummary([result]).rows.at(-1);
  assert.equal(row.priorStops.length,1);
  assert.equal(row.priorStops[0].stop,'missing findings');
  assert.equal(row.outcome,'False fail');
  assert.equal(row.incremental.calls,2);
  assert.equal(targetSummary([result]).usage.calls,7);
  plan.push(plan.at(-1));
  await assert.rejects(trial(delivery),/No eligible/);
});

test('live screen keeps the TP4 interruption, the valid calculation and both sides of routing disagreement',async()=>{
  const live=await replayTargets();
  const {cases,usage}=targetSummary(live);
  assert.deepEqual(cases.map(c=>c.group),['Screened','TC5 candidate','Screened']);
  assert.deepEqual(usage,{calls:14,measuredTokens:144137,missingUsage:0,tokens:144137});
  assert.ok(!live.some(s=>s.all.some(r=>r.arm.startsWith('TP5'))));
  const [,stock,routes]=live;
  const [three,a,b]=stock.all.map(r=>r.result);
  assert.equal(three.headline.assessment,'False fail');
  assert.deepEqual(three.differences,['message']);
  for(const r of [a,b]){
    assert.deepEqual(r.stages.slice(0,2).map(s=>s.id),three.stages.map(s=>s.id));
    assert.ok(r.stages.slice(0,2).every(s=>s.reused && s.dispatched===0));
  }
  assert.equal(a.problem,'solver · length');
  assert.equal(a.headline.cannotComplete,true);
  assert.equal(b.priorAttempts[0].answer.findings,undefined);
  assert.equal(b.stages[2].inputKey,b.priorAttempts[0].inputKey);
  const [formula]=b.stages.at(-1).input.calculations;
  assert.equal(formula.result.value,75);
  assert.equal(b.headline.assessment,'Matches reviewed outcome');
  assert.deepEqual(routes.all.map(r=>r.result.stages.map(s=>s.answer.findings.find(f=>f.field==='message').verdict)),
    [['PASS','FAIL','PASS'],['PASS','FAIL','FAIL']]);
  assert.ok(routes.all.every(r=>r.result.headline.assessment==='Matches reviewed outcome'));
  assert.deepEqual(routes.all.map(r=>r.result.stages.at(-1).input.requirements.map(f=>f.field)),[['message'],['message']]);
});
