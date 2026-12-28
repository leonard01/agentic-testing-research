import { fingerprint } from './review-evidence.mjs';
import { formatAssessment, formatRevision, perCallLimit } from './profile-policy.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldText } from './testing-profile.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { challenges } from './inventory-discovery.mjs';
import { replayStudies } from './inventory-tp5.mjs';
import { runTP4, runTP4b, solverRequest, challengerRequest, calculationAdjudication, nestedAdjudication, scanAdjudication } from './tp4.mjs';
import { fixture as amlFixture } from './aml-cases.mjs';
import { formulaDiscovery,solverDiscovery } from './aml-discovery.mjs';
import { freezeSolverTrial,replaySolverTrial,solverFile } from './aml-tp4a.mjs';
import { readFileSync } from 'node:fs';
import { makeIndependentRequest, calculationRevision as tp3Calculation } from './pf3.mjs';
import { auditTrial, auditSummary, freezeAudits, replayAudits, replayTransfers, discoveryWithAudits } from './inventory-tp5bc.mjs';

const inventory=challenges.find(c=>c.id==='surge').fixtures[0];
const arms=[[runTP4,'solver'],[runTP4b,'challenger']];
function mock(role,input) {
  const answer=role==='solver' ? {caseId:input.caseId,evidence:input.requirements.map(({field})=>({
    field,status:'UNRESOLVED',recordIds:[],reason:'Test evidence'
  }))} : {caseId:input.caseId,replyId:input.replyId,findings:input.requirements.map(({field})=>({
    field,quote:fieldText(input.reply[field]),recordIds:[],verdict:'PASS',claim:'none',rationale:'Test finding'
  }))};
  if (role==='solver' || role==='challenger') answer.calculation=null;
  return {role,input,answer,id:role,dispatched:1,usable:true,stop:'final-response',
    elapsedMs:20,usage:{input:80,output:20,total:100}};
}

test('TP4 calculator transfer keeps the third role blind and the same four calls in each domain',async()=>{
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  for (const [run,role] of arms) {
    const prompts=new Set();
    for (const fixture of [inventory,workshopFixture(depot,depot.replies[0]),savedReplies[0]]) {
      const result=await run(fixture,mock,calculationAdjudication);
      assert.equal(result.cost.standalone.calls,4);
      assert.deepEqual(result.stages.map(s=>s.role),['tester','independent',role,'adjudicator']);
      const input=result.stages[2].input;
      const original=(role==='solver'?solverRequest:challengerRequest)(fixture);
      assert.ok(input.instructions.startsWith(original.instructions));
      const addition=input.instructions.slice(original.instructions.length);
      assert.match(addition,/local integer calculator/);
      prompts.add(addition);
      assert.equal('reply' in input,role==='challenger');
      assert.equal('replyId' in input,role==='challenger');
      for(const key of ['assessments','reports','solution','calculations']) assert.ok(!(key in input));
      for(const stage of result.stages) {
        for(const key of ['reference','ledger','expected']) assert.ok(!(key in stage.input));
      }
      assert.deepEqual(result.stages[3].input.calculations,[]);
    }
    assert.equal(prompts.size,1);
  }
});

test('nested TP4a gives only the solver the public column list and still adjudicates agreements',async()=>{
  const f=amlFixture('shift','b');
  const original=structuredClone(f.input);
  const run=mode=>runTP4(f,(role,input)=>{
    const stage=mock(role,input);
    if(role==='solver')stage.answer.calculation={field:'inquiry',expression:['len',['data','ACT','declaration.loads']]};
    return stage;
  },mode);
  const prior=await run(scanAdjudication);
  const result=await run(nestedAdjudication);
  assert.equal(prior.stages[3].input.calculations[0].result.status,'unavailable');
  assert.deepEqual(result.stages.slice(0,2),prior.stages.slice(0,2));
  assert.deepEqual(result.stages.map(s=>s.role),['tester','independent','solver','adjudicator']);
  const [,,{input:solver},{input:judge}]=result.stages;
  assert.deepEqual(Object.keys(solver).sort(),['caseId','instructions','nestedColumns','requirements','task']);
  assert.deepEqual(solver.nestedColumns,makeIndependentRequest(f,tp3Calculation).nestedColumns);
  assert.deepEqual(solver.task,original);
  assert.deepEqual(judge.task,original);
  assert.deepEqual(judge.calculations[0].result,{status:'evaluated',value:18,recordIds:['ACT']});
  assert.equal(judge.instructions,prior.stages[3].input.instructions);
  assert.equal(judge.assessments.length,2);
  assert.equal(judge.requirements.length,f.requirements.length);
  assert.deepEqual(f.input,original);
});

test('shift replay charges two new calls and preserves an incomplete TP4a comparison with the original TP3 miss',async()=>{
  const before=await formulaDiscovery();
  const archive=JSON.parse(readFileSync(solverFile));
  const report=await solverDiscovery(archive);
  const prior=before.cases.find(c=>c.id==='shift');
  const study=report.cases.find(c=>c.id==='shift');
  const {a,b}=study.profiles.TP4a;
  assert.equal(study.group,'TC4');
  assert.equal(study.previousTP3.profiles.b.assessment,'False pass');
  assert.deepEqual(study.profiles.TP3,prior.profiles.TP3);
  assert.deepEqual(b.callIds.slice(0,2),study.previousTP3.profiles.b.callIds);
  assert.equal(a.result,'Not run');
  assert.deepEqual(a.callIds,[]);
  assert.equal(b.cost.calls,4);
  assert.equal(b.cost.tokens,49590);
  assert.equal(b.additional.calls,2);
  assert.equal(b.additional.tokens,29672);
  assert.equal(report.usage.calls,before.usage.calls+2);
  assert.equal(report.usage.tokens,before.usage.tokens+29672);
  assert.equal(b.calculations[0].result.status,'unavailable');
  assert.deepEqual(b.calculations[0].expression,study.formulaTrial.traces.a.call.answer.calculation.expression);
  const [solver,judge]=archive.calls;
  assert.equal(solver.role,'solver');
  assert.equal(judge.role,'adjudicator');
  assert.ok(solver.reasoningLimitReached && judge.reasoningLimitReached);
  assert.equal(judge.answer.field,'inquiry');
  assert.equal(judge.answer.verdict,'FAIL');
  assert.equal(judge.answer.findings,undefined);
  assert.equal(b.result,'Incomplete');
  assert.ok(b.rows.filter(r=>r.field!=='decision').every(r=>r.status==='UNASSESSABLE'));
  const changed=structuredClone(archive.calls);
  changed[0].inputKey=prior.budgetTrial.traces.b.call.inputKey;
  await assert.rejects(replaySolverTrial(prior,freezeSolverTrial(prior,changed)),/Changed assessment input/);
  await assert.rejects(replaySolverTrial(prior,freezeSolverTrial(prior,[solver])),/Missing solver trial call/);
});

test('only a valid TP4 report can submit a formula and the judge owns the finding',async()=>{
  for(const [run,role] of arms) {
    const trial=calculation=>run(inventory,(r,input)=>{
      const stage=mock(r,input);
      if(r===role)stage.answer.calculation=calculation;
      return stage;
    },calculationAdjudication);
    const record=inventory.input.records.find(r=>Number.isSafeInteger(r.amount));
    const valid=await trial({field:'message',expression:['data',record.id,'amount']});
    assert.equal(valid.stages[3].input.calculations[0].result.value,record.amount);
    assert.equal(valid.headline.verdict,'Pass');
    const invalid=await trial({field:'message',expression:['unknown']});
    assert.equal(invalid.stages[3].input.calculations[0].result.status,'unavailable');
    assert.equal(invalid.headline.verdict,'Pass');
    for(const bad of [undefined,[],{field:'wrong',expression:[]},{field:'message',expression:[],answer:1}]) {
      const stopped=await trial(bad);
      assert.equal(stopped.stages.length,3);
      assert.ok(stopped.headline.cannotComplete);
    }
  }
});

const studies=replayStudies();

test('live transfer reproduces two message false fails and the successful TP5 pair establishes TC6',async()=>{
  const screens=await studies;
  const source=screens.find(s=>s.plan.id==='surge');
  const rows=await replayTransfers(screens);
  assert.deepEqual(rows.map(r=>r.arm),['TP4a','TP4b']);
  for(const row of rows){
    const {result}=row;
    assert.equal(row.replyId,source.runs[0].id);
    assert.equal(result.headline.assessment,'False fail');
    assert.equal(result.headline.cannotComplete,false);
    assert.deepEqual(result.errors,['message']);
    const message=result.checks.find(c=>c.field==='message');
    assert.deepEqual([message.reference.status,message.methods.agentOnly.status,message.verdict.status],['PASS','FAIL','FAIL']);
    assert.deepEqual(result.stages.slice(0,2).map(s=>s.id),source.runs[0].byName[row.arm].stages.slice(0,2).map(s=>s.id));
    assert.equal(result.cost.standalone.calls,4);
    assert.equal(result.cost.incremental.calls,2);
    assert.ok(row.added.every(c=>c.reasoningLimitReached && c.usable && c.settings.retries===0));
    assert.equal(row.calculations[0].result.status,'unavailable');
    await assert.rejects(auditTrial(source,source.runs[1].id,row.arm,assert.fail,'json_object',row),/Control requires/);
  }
  const cost=auditSummary(rows);
  assert.deepEqual([cost.newCalls,cost.tokens,cost.reused],[4,42944,2]);
  const report=discoveryWithAudits(screens,await replayAudits(undefined,screens),rows);
  const item=report.cases.find(c=>c.caseId==='inv-surge');
  assert.equal(source.summary.group,'TC6 candidate');
  assert.deepEqual(item.fixedBy,['TP5b v2']);
  assert.equal(item.group,'TC6');
  assert.equal(item.transfer.pending,false);
  for(const row of rows)assert.deepEqual(item.audits[row.arm].outcomes,['False fail','Not run']);
  const broken=structuredClone(rows);
  broken[0].added[1].inputKey='changed';
  await assert.rejects(replayAudits(freezeAudits(broken),screens),/Changed assessment input/);
  const changed=structuredClone(source);
  changed.runs[0].byName.TP4b.stages[0].input.instructions+=' changed';
  await assert.rejects(auditTrial(changed,rows[1].replyId,'TP4b',assert.fail,'json_object'),/Incompatible/);
});

test('simulated simpler correction needs one configuration on both traces, with only a matching solver shared',async()=>{
  const screens=await studies;
  const source=screens.find(s=>s.plan.id==='surge');
  const higher=(await replayAudits(undefined,screens)).filter(r=>source.runs.some(s=>s.id===r.replyId));
  const [a,b]=source.runs;
  const simulate=(id,arm,primary)=>auditTrial(source,id,arm,({key,basis,revision,input,role,settings})=>{
    const answer=mock(role,input).answer;
    if (role==='adjudicator' && id===b.id)answer.findings.at(-1).verdict='FAIL';
    const format=role==='challenger'?{formatRevision}:{};
    return {key,basis,role,revision,answer,...format,dispatched:1,elapsedMs:20,usable:true,stop:'final-response',
      inputKey:fingerprint(role==='challenger'?formatAssessment(input):input),usage:{input:80,output:20,total:100},
      settings:{model:settings.model,temperature:settings.temperature,outputLimit:4096,perCallLimit,retries:0,
        responseFormat:'json_object',...format}};
  },'json_object',primary);
  const first=await simulate(a.id,'TP4a');
  const second=await simulate(a.id,'TP4b');
  assert.ok(first.correct && second.correct);
  await assert.rejects(simulate(b.id,'TP4b',first),/Control requires/);
  const before=discoveryWithAudits([source],higher,[first,second]).cases[0];
  assert.equal(before.group,'TC6');
  assert.equal(before.transfer.pending,true);
  const solverControl=await simulate(b.id,'TP4a',first);
  const challengerControl=await simulate(b.id,'TP4b',second);
  assert.deepEqual(solverControl.added.map(c=>c.role),['adjudicator']);
  assert.deepEqual(challengerControl.added.map(c=>c.role),['challenger','adjudicator']);
  assert.equal(solverControl.result.stages[2].id,first.result.stages[2].id);
  for (const [start,end] of [[first,solverControl],[second,challengerControl]]) {
    const rows=await replayAudits(freezeAudits([start,end]),[source]);
    const item=discoveryWithAudits([source],higher,rows).cases[0];
    assert.equal(item.group,'TC5');
    assert.deepEqual(item.fixedBy,[start.arm+' v2']);
    assert.deepEqual(item.transfer.higherCorrections,['TP5b v2']);
  }
});
