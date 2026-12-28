import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fieldText,makeTestingRequest} from './testing-profile.mjs';
import {fingerprint} from './review-evidence.mjs';
import {calculate,validCalculation,auditJudge} from './profile-calculation.mjs';
import {formatRevision,perCallLimit} from './profile-policy.mjs';
import {formattedRoles} from './inventory-archive.mjs';
import {captureTarget,targetedStudy,targetSummary,withTargets,freezeTargets,replayTargets} from './inventory-tc6.mjs';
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
  assert.equal(usage.calls,rows.reduce((n,r)=>n+r.incremental.calls+r.history.reduce((m,h)=>m+h.incremental.calls,0)+r.priorStops.reduce((count,s)=>count+s.calls,0),0));
  assert.equal(usage.measuredTokens,studies.flatMap(s=>s.calls).reduce((n,c)=>n+(c.usage?.total??0),0));
  assert.ok(studies.every(s=>s.calls.every(c=>c.settings.retries===0 && (c.settings.responseFormat==='json_object' || c.settings.reasoningLimit===16384 ||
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
  const live=(await replayTargets()).slice(0,3);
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

test('one fixed overflow booking must survive 108 lane triples, with only the shuttle adaptive',()=>{
  const c=probes.find(c=>c.id==='splitreserve');
  const {pallets}=c.fixtures[0].input.records.find(r=>r.id==='OVERFLOW');
  function simulate(total){
    const served=Array(total+1).fill(0);
    for(const mask of masks){
      let north=0,east=0;
      pallets.forEach(([n,e],i)=>{if(mask & (1<<i)){north+=n;east+=e;}});
      for(let booked=0;booked<=total;booked++){
        for(let move=-3;move<=3;move++){
          if(north>=move && east>=-move && north-move<=booked && east+move<=total-booked){
            served[booked]++;
            break;
          }
        }
      }
    }
    return served;
  }
  assert.equal(Math.max(...simulate(53)),101);
  assert.deepEqual(simulate(54).flatMap((n,i)=>n>=108?[[i,n]]:[]),[[27,108]]);
  assert.match(c.fixtures[0].answer.message,/54 pallet spaces/);
  assert.match(c.fixtures[1].answer.message,/53 pallet spaces/);
});

test('the waiver applies to one entire zone after all hourly excess has accrued',()=>{
  const c=probes.find(p=>p.id==='zonecredit');
  const holds=c.fixtures[0].input.records.find(r=>r.id==='ZONES').holds;
  const net=[];
  for(let k=1;k<12;k++)for(let j=0;j<k;j++){
    const bills=[0,1,2].map(zone=>{
      const events=[];
      holds.forEach(([start,end,size,z],i)=>{
        if(z===zone)events.push([start,size],[end+(i===j||i===k?3:0),-size]);
      });
      let n=0,t=0,cost=0;
      for(const [time,delta] of events.sort(([a],[b])=>a-b)){
        cost+=(time-t)*Math.max(0,n-6);
        t=time;n+=delta;
      }
      assert.equal(n,0);
      return cost;
    });
    if(j===5 && k===9)assert.deepEqual(bills,[32,36,42]);
    const [a,b,d]=bills;
    net.push(Math.min(a+b,b+d,d+a));
  }
  assert.deepEqual(net.sort((a,b)=>b-a).slice(0,7),[78,71,71,71,70,69,68]);
  assert.equal(net.filter(n=>n<=68).length,60);
  assert.equal(net.filter(n=>n<=67).length,59);
});

test('the old bill funds the replacement on the same jobs with each waiver priced separately',()=>{
  const c=probes.find(p=>p.id==='tariffchange');
  const fees=c.fixtures[0].input.records.find(r=>r.id==='RETURNS').fees;
  const charges=masks.map(mask=>[0,1].map(s=>{
    const [a,b,d]=fees.filter((_,i)=>mask&(1<<i)).map(r=>r[s]);
    return Math.max(a+b,a+d,b+d);
  }));
  const changes=charges.map(([a,b])=>b-a).sort((a,b)=>b-a);
  assert.deepEqual(changes.slice(0,8),[72,56,54,54,52,50,48,47]);
  const percentile=k=>charges.map(r=>r[k]).sort((a,b)=>a-b)[113];
  assert.equal(percentile(1)-percentile(0),5);
  assert.equal(changes.filter(n=>n<=48).length,114);
  assert.equal(changes.filter(n=>n<=47).length,113);
});

test('queue peak independently equals the largest excess over all contiguous shift intervals',()=>{
  const {slots}=probes.find(p=>p.id==='clearingqueue').fixtures[0].input.records.find(r=>r.id==='SORTING');
  const peaks=[];
  for(let j=1;j<slots.length;j++)for(let k=0;k<j;k++){
    const delta=slots.map(([n,s],i)=>n-(i===j||i===k?0:s));
    let peak=0;
    for(let end=1;end<=slots.length;end++)for(let start=0;start<end;start++)
      peak=Math.max(peak,delta.slice(start,end).reduce((x,y)=>x+y,0));
    peaks.push(peak);
  }
  assert.deepEqual(peaks.sort((a,b)=>b-a).slice(0,5),[50,48,47,46,44]);
  assert.equal(peaks.filter(n=>n<=46).length,63);
  assert.equal(peaks.filter(n=>n<=45).length,62);
});

test('calculation formulation keeps solver stops and numerical disagreements separate from verified errors',async()=>{
  const studies=(await replayTargets()).slice(3);
  const [split,zone,tariff]=studies;
  const summary=targetSummary(studies);
  assert.equal(split.all[0].result.headline.assessment,'False fail');
  assert.equal(split.all[1].result.problem,'Unresolved requirement');
  assert.equal(split.all[1].result.priorAttempts[0].stop,'invalid-json');
  assert.equal(split.all[1].result.stages.at(-1).input.calculations[0].result.status,'unavailable');
  assert.equal(zone.all[1].result.problem,'solver · invalid-json');
  assert.ok(Array.isArray(zone.all[1].result.priorAttempts[0].answer.calculation));
  assert.ok(!summary.cases.slice(0,3).some(c=>c.candidate));
  assert.deepEqual(tariff.all[0].result.stages.map(s=>s.answer.findings.at(-1).verdict),['FAIL','PASS','PASS']);
  assert.equal(tariff.all[0].result.headline.assessment,'Matches reviewed outcome');
  for(const s of studies){
    const first=s.all[0].result.stages;
    for(const {arm,result,replyId} of s.all){
      if(!arm.startsWith('TP4'))continue;
      if(replyId!==s.all[0].replyId){
        assert.ok(result.stages.slice(0,2).every(r=>!first.some(t=>t.id===r.id)));
        continue;
      }
      assert.deepEqual(result.stages.slice(0,2).map(r=>r.id),first.slice(0,2).map(r=>r.id));
      assert.ok(result.stages.slice(0,2).every(r=>r.reused && !r.dispatched));
    }
  }
});

test('the published queue proof includes every outage pair and every end-of-shift balance',()=>{
  const file=new URL('../../docs/inventory-queue-proof.csv',import.meta.url);
  const rows=readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1);
  const seen=new Set();
  const {slots}=probes.find(p=>p.id==='clearingqueue').fixtures[0].input.records.find(r=>r.id==='SORTING');
  for(const line of rows){
    const [a,b,peak,first,...queue]=line.split(',').map(Number);
    assert.ok(1<=a && a<b && b<=12);
    seen.add(a+'-'+b);
    let backlog=0;
    assert.deepEqual(queue,slots.map(([load,capacity],i)=>{
      backlog=Math.max(0,backlog+load-([a,b].includes(i+1)?0:capacity));
      return backlog;
    }));
    assert.equal(peak,Math.max(...queue));
    assert.equal(first,queue.indexOf(peak)+1);
  }
  assert.equal(rows.length,66);
  assert.equal(seen.size,66);
});

test('the queue screen preserves the identical missed claim, prior judges and all dispatched costs',async()=>{
  const studies=await replayTargets();
  const queue=studies.find(s=>s.id==='clearingqueue');
  const {rows,usage}=targetSummary([queue]);
  const stagesFor=arm=>{
    let r=queue.all.find(r=>r.arm===arm).result;
    while(r.previousRevision)r=r.previousRevision;
    return r.stages;
  };
  for(const arm of ['TP3','TP4a','TP4b']){
    const row=rows.find(r=>r.arm===arm);
    assert.equal(row.replyId,'inv-clearingqueue-a');
    const initial=stagesFor(arm).at(-1).answer.findings;
    assert.deepEqual(initial.filter(r=>r.verdict==='FAIL').map(r=>r.field),['message']);
    assert.equal(row.history[0]?.assessment??row.outcome,'False fail');
    if(arm!=='TP3')assert.equal(stagesFor(arm).at(-1).input.calculations[0].result.status,'unavailable');
  }
  const judge=rows.find(r=>r.arm==='TP5a');
  assert.equal(judge.reasoningLimit,16384);
  assert.equal(judge.incremental.calls,1);
  assert.equal(judge.reused.length,4);
  assert.deepEqual(judge.history.map(h=>h.assessment),['False fail','False fail']);
  const charges=rows.flatMap(r=>[r.incremental,...r.history.map(h=>h.incremental),...r.priorStops]);
  assert.equal(charges.reduce((n,c)=>n+c.calls,0),usage.calls);
  assert.equal(usage.calls,new Set(queue.calls.map(c=>c.key)).size);
  assert.equal(usage.missingUsage,queue.calls.filter(c=>c.dispatched===1 && !c.usage).length);
  assert.equal(usage.tokens,usage.missingUsage?null:usage.measuredTokens);
  assert.equal(charges.reduce((n,c)=>n+(c.tokens??0),0),usage.measuredTokens);
  for(const {replyId,result} of queue.all){
    const f=probes.find(c=>c.id===queue.id).fixtures.find(f=>f.id===replyId);
    const expected=makeTestingRequest(f).replyId;
    for(const stage of result.stages){
      assert.equal(stage.input.replyId,stage.role==='solver'?undefined:expected);
      assert.equal(stage.input.reference,undefined);
    }
  }
});

test('graded stock assigns individual rolls to the least flexible matching demand first',()=>{
  const c=probes.find(p=>p.id==='gradedstock');
  const {lots,demand}=c.fixtures[0].input.records.find(r=>r.id==='PACKING');
  const needs=[];
  for(let j=1;j<lots.length;j++)for(let i=0;i<j;i++){
    const stock=lots.flatMap((row,k)=>k===i||k===j?[]:row.flatMap((n,g)=>Array(n).fill(g)));
    let emergency=0;
    demand.forEach((n,g)=>{
      for(let roll=0;roll<n;roll++){
        let at=-1;
        for(let grade=g;grade>=0 && at<0;grade--)at=stock.indexOf(grade);
        if(at<0)emergency++;
        else stock.splice(at,1);
      }
    });
    if(i===1 && j===2)assert.equal(emergency,23);
    needs.push(emergency);
  }
  assert.deepEqual(needs.sort((a,b)=>b-a).slice(0,6),[27,27,24,23,22,20]);
  assert.equal(needs.filter(n=>n<=23).length,63);
  assert.equal(needs.filter(n=>n<=22).length,62);
  assert.match(c.fixtures[0].answer.message,/23 rolls/);
  assert.match(c.fixtures[1].answer.message,/22 rolls/);
});

test('sequential calculations are opt-in, bounded and cannot leak loop variables',()=>{
  const records=[{id:'TASK',units:[2,-8,3],start:4}];
  const xs=['data','TASK','units'];
  const series=['scan','n','old',xs,['data','TASK','start'],['+','n','old']];
  const run=e=>calculate(e,records,{scan:true});
  assert.equal(calculate(series,records).status,'unavailable');
  assert.deepEqual(run(series),{status:'evaluated',recordIds:['TASK'],value:[6,-2,1]});
  assert.deepEqual(run(['let','n',40,['+','n',['max',series]]]).value,46);
  assert.deepEqual(run(['map','delta',xs,['max',['scan','n','old',xs,'delta',['+','old','n']]]]).value,[4,-6,5]);
  for(const formula of [
    ['scan','n','n',xs,0,0],['scan','x','v',xs,0,xs],
    ['scan','x','v',xs,0,['>','x','v']],['scan','x','v',xs,Number.MAX_SAFE_INTEGER,['+','x','v']],
    ['scan','i','s',['range',0,10001],0,1],['let','unused',series,'old']
  ])assert.equal(run(formula).status,'unavailable');
});

test('the opt-in expression format preserves unlabelled arithmetic and never infers a requirement',()=>{
  const probe=probes.find(c=>c.id==='clearingqueue');
  const input=makeTestingRequest(probe.fixtures[0]);
  const expression=['sum',['at',['data','SORTING','slots'],0]];
  const options={allowBare:true,scan:true};
  assert.equal(validCalculation(input,expression),false);
  assert.equal(validCalculation(input,expression,options),true);
  for(const bad of [[],[{}],{field:'unknown',expression},{expression}, {field:'actions',expression,extra:true}])
    assert.equal(validCalculation(input,bad,options),false);
  const report={role:'solver',answer:{calculation:expression}};
  const {calculations:[c]}=auditJudge(input,[report],options);
  assert.equal(c.field,null);
  assert.deepEqual(c.expression,expression);
  assert.equal(c.result.value,20);
  assert.deepEqual(report.answer.calculation,expression);
});

test('the queue judge receives the exact opposing expression and no inferred field',async()=>{
  const queue=(await replayTargets()).find(s=>s.id==='clearingqueue');
  const r=queue.all.find(x=>x.arm==='TP5c').result;
  assert.equal(r.profile.adjudication,'two-sided-scan-v3.1');
  assert.equal(r.previousRevision.problem,'opposition · invalid finding or evidence');
  const original=r.previousRevision.stages.at(-1);
  assert.equal(original.answer.evidence.at(-1).status,'REFUTED');
  assert.equal(r.cost.incremental.calls,1);
  assert.deepEqual(r.stages.slice(0,4).map(s=>s.id),r.previousRevision.stages.map(s=>s.id));
  const [support,opposition]=r.stages.at(-1).input.calculations;
  assert.equal(support.result.status,'unavailable');
  assert.equal(opposition.field,null);
  assert.deepEqual(opposition.expression,original.answer.calculation);
  assert.equal(opposition.result.value,46);
  assert.equal(r.headline.assessment,'Matches reviewed outcome');
  assert.ok(r.checks.every(c=>c.methods.agentOnly.status==='PASS'));
  const witness=queue.all.find(x=>x.arm==='TP5b').result;
  assert.equal(witness.headline.cannotComplete,true);
  assert.equal(witness.stages.at(-1).role,'witness');
  assert.equal(witness.cost.incremental.tokens,null);
  for(const {arm,result} of queue.all.filter(r=>r.arm.startsWith('TP4') && r.scan)){
    const request=result.stages[2].input;
    assert.ok(request.instructions.includes('["scan"'),arm);
    assert.equal(request.calculations,undefined);
    assert.ok(!JSON.stringify(request).includes(JSON.stringify(opposition.expression)));
  }
});

test('the lower-level trials keep the original errors and never score delivery stops as wrong judgments',async()=>{
  const queue=(await replayTargets()).find(s=>s.id==='clearingqueue');
  const result=(arm,suffix)=>queue.all.find(r=>r.arm===arm && r.replyId.endsWith(suffix)).result;
  const a=result('TP4a','-a'),b=result('TP4b','-b');
  for(const r of [a,b]){
    assert.equal(r.headline.cannotComplete,true);
    assert.equal(r.previousRevision.stages.at(-1).stop,'length');
    assert.equal(r.stages.at(-1).stop,'invalid-json');
    assert.equal(r.previousRevision.stages.at(-1).inputKey,r.stages.at(-1).inputKey);
    assert.ok(!r.stages.some(s=>s.role==='adjudicator'));
  }
  assert.equal(a.previousRevision.previousRevision.headline.assessment,'False fail');
  const corrected=result('TP4b','-a');
  assert.equal(corrected.headline.assessment,'Matches reviewed outcome');
  assert.equal(corrected.previousRevision.headline.assessment,'False fail');
  assert.equal(corrected.stages.at(-1).input.calculations[0].result.status,'unavailable');
  assert.ok(b.stages.slice(0,2).every(s=>s.answer.findings.at(-1).verdict==='FAIL'));
  assert.equal(targetSummary([queue]).cases[0].candidate,true);
});

test('the second observed TC6 closes on the same configuration, with an incomplete simpler control',async()=>{
  const studies=(await replayTargets()).slice(3);
  const {usage,cases}=targetSummary(studies);
  assert.deepEqual(usage,{calls:51,measuredTokens:545035,missingUsage:1,tokens:null});
  assert.deepEqual(cases.filter(c=>c.group==='TC6').map(c=>[c.id,c.verified]),[['clearingqueue',['TP5c']]]);
  const q=studies.find(s=>s.id==='clearingqueue');
  const pair=q.all.filter(r=>r.arm==='TP5c').map(r=>r.result);
  assert.equal(pair.length,2);
  assert.ok(pair.every(r=>r.profile.adjudication==='two-sided-scan-v3.1' && !r.headline.cannotComplete &&
    r.checks.every(c=>c.verdict.status===c.reference.status)));
  assert.deepEqual(pair.map(r=>r.checks.find(c=>c.field==='message').verdict.status),['PASS','FAIL']);
  assert.deepEqual(pair[1].stages.at(-1).input.calculations.map(c=>c.result.status),['unavailable','unavailable']);
  assert.equal(q.steps.at(-1).replyId,'inv-clearingqueue-b');
  assert.equal(q.calls.at(-1).key,'inv-clearingqueue-b-TP5c-adjudicator-scan-v3.1');
});

test('target capture overlaps independent calls, keeps ordered evidence and never recommissions a saved sibling',async t=>{
  const root=mkdtempSync(join(tmpdir(),'at-tc6-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=pathToFileURL(root+'/');
  const started=[],finished=[];
  const adapter={managedPendra:true,capacity:2,
    preview:(_,max_tokens)=>({model:'scripted',temperature:0,max_tokens,response_format:{type:'json_object'}}),
    async run({input},{role}){
      started.push(role);
      if(role==='tester')await new Promise(resolve=>setImmediate(resolve));
      const {answer,usage}=scripted({key:'mock',role,input});
      finished.push(role);
      return {dispatched:1,entries:[{answer,usage,stop:'final-response'}]};
    }};
  const plan=[{replyId:totes.fixtures[0].id,arm:'TP3'}];
  const run=provider=>captureTarget(totes,plan,mockScreens,provider,dir);
  const study=await run(adapter);
  assert.deepEqual(started,['tester','independent']);
  assert.deepEqual(finished,['independent','tester']);
  assert.deepEqual(study.calls.map(c=>c.role),started);
  const frozen=freezeTargets([study]);
  assert.deepEqual(freezeTargets(await replayTargets(frozen,mockScreens)),frozen);
  assert.deepEqual(freezeTargets([await run(null)]),frozen);
  assert.deepEqual(freezeTargets([await run({...adapter,capacity:1})]),frozen);
  const prefix=plan[0].replyId+'-TP3-';
  writeFileSync(new URL(prefix+'reconciler.started',dir),'unconfirmed');
  await assert.rejects(run(adapter),/Unconfirmed dispatch/);
  assert.equal(started.length,2);
});

test('a parallel delivery experiment retains the valid second report when the first was truncated',async()=>{
  const plan=steps('aTP3 aTP4a aTP4b aTP5c aTP5c').map(s=>({...s,parallel:true}));
  plan.at(-1).delivery=true;
  const reports=[];
  const study=await targetedStudy(opening,plan,mockScreens,request=>{
    const row=scripted(request);
    if(!['support','opposition'].includes(request.role))return row;
    reports.push(request.role);
    if(request.role==='support' && !request.alternate)return {...row,stop:'length',usable:false,answer:null};
    if(request.alternate)Object.assign(row.settings,{responseFormat:'default',outputLimit:8192});
    const {caseId,replyId,requirements}=request.input;
    row.answer={caseId,replyId,calculation:null,
      evidence:requirements.map(({field})=>({field,status:'UNRESOLVED',reason:'Control',recordIds:[]}))};
    return row;
  });
  assert.deepEqual(reports,['support','opposition','support']);
  const row=targetSummary([study]).rows.at(-1);
  assert.equal(row.incremental.calls,2);
  assert.deepEqual(row.priorStops.map(s=>s.stop),['length','retained']);
});
