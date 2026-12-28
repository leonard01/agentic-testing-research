import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {savedReplies} from './testing-profile-fixtures.mjs';
import {fieldText,makeTestingRequest} from './testing-profile.mjs';
import {workshopCases,workshopFixture} from './workshop-cases.mjs';
import {challenges} from './inventory-discovery.mjs';
import {fixture} from './aml-cases.mjs';
import {budgetDiscovery,calculationDiscovery,currentDiscovery,formulaDiscovery,tp3TransferFile} from './aml-discovery.mjs';
import {budgetFile,formulaFile,freezeBudgetPair,captureBudgetPair,inspectBudgetPair,reconcileBudgetPair} from './aml-tp3-budget.mjs';
import {compareProfiles} from './paired-profiles.mjs';
import {calculationRevision,calculatedTP3,compatiblePF3,formulaRevision,formulaTP3,makeIndependentRequest,makeReconciliationRequest,pf3Id} from './pf3.mjs';
import {calculate,numericAliases} from './profile-calculation.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {fingerprint} from './review-evidence.mjs';

const options={tp3Revision:calculationRevision};
function scripted(role,input,calculation=null,pending=[]){
  const {caseId,replyId,reply,requirements}=input;
  const findings=requirements.map(({field})=>({field,quote:fieldText(reply[field]),claim:'none',
    verdict:role==='independent' && pending.includes(field)?'UNCERTAIN':'PASS',recordIds:[],rationale:'Scripted finding'}));
  const answer={caseId,replyId,findings};
  if(role==='independent')answer.calculation=calculation;
  return {role,input,answer,id:role,usable:true,dispatched:1,elapsedMs:12,stop:'final-response',usage:{input:10,output:5,total:15}};
}

test('calculator TP3 remains blind and skips reconciliation on agreement across all four domains',async()=>{
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  const inventory=challenges.find(c=>c.id==='surge').fixtures[0];
  for(const f of [savedReplies[0],workshopFixture(depot,depot.replies[0]),inventory,fixture('shift','a')]){
    const invoke=(role,input)=>scripted(role,input);
    invoke.concurrent=true;
    const [r]=await compareProfiles(f,invoke,[pf3Id],options);
    assert.equal(r.profile.setup,calculatedTP3.setup);
    assert.deepEqual(r.stages.map(t=>t.role),['tester','independent']);
    const [first,second]=r.stages;
    assert.deepEqual(first.input,makeTestingRequest(f));
    assert.deepEqual(second.input.task,first.input.task);
    assert.deepEqual(second.input.reply,first.input.reply);
    assert.deepEqual(second.input.requirements,first.input.requirements);
    for(const key of ['initialAssessment','assessments','reference','audit','calculations'])
      assert.equal(second.input[key],undefined);
    assert.ok(compatiblePF3(f,r.stages,calculationRevision));
    assert.equal(compatiblePF3(f,r.stages),false);
    assert.equal(r.cost.standalone.calls,2);
  }
});

test('formula-first instructions change only the TP3 blind prompt in each domain',async()=>{
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  const inventory=challenges.find(c=>c.id==='surge').fixtures[0];
  for(const f of [savedReplies[0],workshopFixture(depot,depot.replies[0]),inventory,fixture('shift','a')]){
    const invoke=(role,input)=>scripted(role,input);
    invoke.concurrent=true;
    const [result]=await compareProfiles(f,invoke,[pf3Id],{tp3Revision:formulaRevision});
    assert.equal(result.profile.setup,formulaTP3.setup);
    assert.equal(result.profile.calls,3);
    assert.equal(result.stages.length,2);
    const [first,second]=result.stages;
    assert.deepEqual(first.input,makeTestingRequest(f));
    const base=makeIndependentRequest(f,calculationRevision);
    assert.deepEqual({...second.input,instructions:base.instructions},base);
    assert.match(second.input.instructions,/Write "calculation" FIRST/);
    const generic=second.input.instructions.slice(second.input.instructions.indexOf('Write "calculation" FIRST'));
    assert.doesNotMatch(generic,/handover|crate|declaration|dispatch|occupancy|238|239/i);
    assert.ok(compatiblePF3(f,result.stages,formulaRevision));
    assert.equal(compatiblePF3(f,result.stages,calculationRevision),false);
  }
});

test('only the existing dispute round sees a computed result, with all original records unchanged',async()=>{
  const f=fixture('shift','b');
  const original=structuredClone(f.input),data=key=>['data','ACT','declaration.'+key];
  // Offline test only. No formula or witness is given to a live tester.
  const times=['range',0,['+',['-',data('minutes'),data('width')],1]];
  const overlap=['max',0,['-',['min',['at','load',1],['+','t',data('width')]],['max','t',['at','load',0]]]];
  const totals=['map','t',times,['sum',['map','load',data('loads'),['*',['at','load',2],overlap]]]];
  const proposal={field:'inquiry',expression:['max',totals]};
  const disputed=['inquiry','stopping'];
  const [r]=await compareProfiles(f,(role,input)=>scripted(role,input,proposal,disputed),[pf3Id],options);
  assert.equal(r.cost.standalone.calls,3);
  assert.deepEqual(r.stages.map(t=>t.role),['tester','independent','reconciler']);
  const [,blind,judge]=r.stages;
  const [revised]=await compareProfiles(f,(role,input)=>scripted(role,input,proposal,disputed),[pf3Id],{tp3Revision:formulaRevision});
  assert.equal(revised.cost.standalone.calls,3);
  assert.deepEqual(revised.stages[2].input,judge.input);
  assert.deepEqual(revised.checks,r.checks);
  assert.equal(JSON.stringify(blind.input).includes(JSON.stringify(proposal.expression)),false);
  assert.deepEqual(judge.input.requirements.map(r=>r.field),disputed);
  for(const read of judge.input.assessments)assert.deepEqual(read.map(v=>v.field),disputed);
  assert.deepEqual(judge.input.calculations[0].result,{status:'evaluated',recordIds:['ACT'],value:239});
  assert.deepEqual(f.input,original);
  assert.deepEqual(judge.input.task,original);
  assert.ok(compatiblePF3(f,r.stages,calculationRevision));
  const row=Object.assign(Object.create({private:{n:12}}),{id:'R',numbers:{v:7},'numbers.v':5});
  assert.equal(Object.hasOwn(numericAliases(row),'numbers.v'),false);
  assert.equal(calculate(['data','R','private.n'],[{...row,...numericAliases(row)}]).status,'unavailable');
});

test('invalid calculation envelope stops TP3. An invalid expression stays unavailable with no retries',async()=>{
  const f=fixture('shift','b');
  const [bad]=await compareProfiles(f,(role,input)=>scripted(role,input,{field:'unrequested',expression:[]}),[pf3Id],options);
  assert.equal(bad.stages.length,2);
  assert.ok(bad.headline.cannotComplete);
  const [error]=await compareProfiles(f,(role,input)=>scripted(role,input,{field:'stopping',expression:['bad']},['stopping']),[pf3Id],options);
  assert.equal(error.stages.length,3);
  assert.equal(error.stages[2].input.calculations[0].result.status,'unavailable');
});

test('shift live replay binds both new stages to the prior TP1, records the failed expressions and correct verdicts',async()=>{
  const old=(await currentDiscovery()).cases.find(c=>c.id==='shift');
  const {cases,usage,calculationAdditional}=await calculationDiscovery();
  const c=cases.find(c=>c.id==='shift');
  assert.equal(c.previousTP3.group,'TC5 candidate');
  assert.deepEqual(c.previousTP3.profiles,old.profiles.TP3);
  assert.equal(c.group,'TC4');
  assert.equal(c.profiles.TP3.a.setup,calculatedTP3.setup);
  assert.equal(c.profiles.TP3.b.setup,calculatedTP3.setup);
  assert.equal(c.profiles.TP3.a.cost.tokens+c.profiles.TP3.b.cost.tokens,61437);
  assert.equal(c.profiles.TP3.a.result,'Pass');
  assert.equal(c.profiles.TP3.b.result,'Fail');
  assert.equal(calculationAdditional.calls,4);
  assert.equal(calculationAdditional.tokens,41532);
  assert.equal(usage.calls,42);
  assert.equal(usage.tokens,316011);
  const starts=['a','b'].map(side=>{
    const trace=c.profiles.TP3[side], f=fixture('shift',side);
    assert.equal(trace.assessment,'Matches');
    assert.ok(trace.rows.every(r=>r.issue==='Matches'));
    const stages=trace.callIds.map(id=>c.calls[id]);
    const [first,blind,judge]=stages;
    assert.deepEqual(first,old.calls[old.profiles.TP1[side].callIds[0]]);
    assert.equal(blind.inputKey,fingerprint(formatAssessment(makeIndependentRequest(f,calculationRevision))));
    const input=makeReconciliationRequest(f,stages,calculationRevision);
    assert.deepEqual(input.requirements.map(r=>r.field),side==='a'?['provenance']:['inquiry','stopping']);
    assert.equal(judge.inputKey,fingerprint(formatAssessment(input)));
    assert.equal(trace.calculations[0].result.status,'unavailable');
    assert.equal(trace.cost.calls,3);
    assert.equal(trace.cost.tokens,first.usage.total+blind.usage.total+judge.usage.total);
    assert.ok(blind.reasoningLimitReached && !judge.reasoningLimitReached);
    assert.ok(stages.every(s=>s.settings.retries===0 && s.httpStatus===200));
    return blind.interval;
  });
  assert.equal(starts[0].batch,starts[1].batch);
  assert.ok(Math.max(...starts.map(s=>s.started))<Math.min(...starts.map(s=>s.ended)));
  const archive=JSON.parse(readFileSync(tp3TransferFile));
  archive.calls[0].inputKey='other';
  const {checksum,...data}=archive;
  await assert.rejects(calculationDiscovery({...data,checksum:fingerprint(data)}),/Changed assessment input/);
});

test('the 16K trial preserves TP1, changes only the independent budget and stops before either resolution',async()=>{
  const archive=JSON.parse(readFileSync(budgetFile));
  const before=await calculationDiscovery();
  const report=await budgetDiscovery(archive);
  const previous=before.cases.find(c=>c.id==='shift');
  const {budgetTrial,...active}=report.cases.find(c=>c.id==='shift');
  assert.deepEqual(active,previous);
  assert.deepEqual(freezeBudgetPair(previous,archive.calls),archive);
  assert.equal(budgetTrial.executable,false);
  assert.equal(budgetTrial.reconciled,false);
  assert.equal(report.budgetAdditional.calls,2);
  assert.equal(report.budgetAdditional.tokens,37970);
  assert.equal(report.usage.tokens,before.usage.tokens+37970);
  assert.equal(report.usage.calls,before.usage.calls+2);
  const intervals=['a','b'].map(side=>{
    const {call,calculation,reused,disputed}=budgetTrial.traces[side];
    const prior=previous.calls[previous.profiles.TP3[side].callIds[1]];
    assert.equal(reused,previous.profiles.TP1[side].callIds[0]);
    assert.equal(call.inputKey,prior.inputKey);
    assert.deepEqual(call.settings,{...prior.settings,reasoningLimit:16384});
    assert.equal(call.usage.input,prior.usage.input);
    assert.ok(call.usable && call.reasoningLimitReached);
    assert.equal(calculation.result.status,'unavailable');
    assert.deepEqual(disputed,side==='a'?['provenance']:['inquiry','stopping']);
    return call.interval;
  });
  assert.equal(intervals[0].batch,intervals[1].batch);
  assert.ok(Math.max(...intervals.map(i=>i.started))<Math.min(...intervals.map(i=>i.ended)));
  assert.throws(()=>reconcileBudgetPair(previous,archive.calls),/Both calculations must evaluate/);
  const changed=structuredClone(archive.calls);
  changed[0].answer.calculation.expression=['data','ACT','declaration.width'];
  assert.equal(inspectBudgetPair(previous,changed).pair[0].calculation.result.status,'evaluated');
  assert.throws(()=>reconcileBudgetPair(previous,changed),/Both calculations must evaluate/);
  changed[1].answer.calculation.expression=['data','ACT','declaration.limit'];
  assert.throws(()=>reconcileBudgetPair(previous,changed),/Check both formulas/);
  changed[1].settings.reasoningLimit=8192;
  assert.throws(()=>inspectBudgetPair(previous,changed),/reasoningLimit/);
  assert.throws(()=>inspectBudgetPair(previous,[...archive.calls,archive.calls[0]]),/exactly two/);
  const normal={preview:()=>({model:archive.calls[0].settings.model,response_format:{type:'json_object'}})};
  const wrong={preview:()=>({model:normal.preview().model,reasoning:{max_tokens:16384}})};
  assert.throws(()=>captureBudgetPair(previous,normal,wrong),/response_format/);
});

test('formula-first replay keeps the stopped pair separate and never sends a partial calculation to reconciliation',async()=>{
  const archive=JSON.parse(readFileSync(formulaFile));
  const previous=(await budgetDiscovery()).cases.find(c=>c.id==='shift');
  const {cases,formulaAdditional,usage}=await formulaDiscovery(archive);
  const {formulaTrial,...active}=cases.find(c=>c.id==='shift');
  assert.deepEqual(active,previous);
  assert.deepEqual(freezeBudgetPair(previous,archive.calls,formulaRevision),archive);
  assert.equal(formulaTrial.reconciled,false);
  assert.equal(formulaTrial.executable,false);
  assert.equal(formulaAdditional.calls,2);
  assert.equal(formulaAdditional.tokens,41777);
  assert.equal(usage.calls,46);
  assert.equal(usage.tokens,395758);
  for(const side of ['a','b']){
    const {call,reused,calculation}=formulaTrial.traces[side];
    const prior=previous.budgetTrial.traces[side];
    assert.equal(reused,previous.profiles.TP1[side].callIds[0]);
    assert.deepEqual(call.settings,prior.call.settings);
    assert.notEqual(call.inputKey,prior.call.inputKey);
    assert.equal(call.inputKey,fingerprint(formatAssessment(makeIndependentRequest(fixture('shift',side),formulaRevision))));
    assert.equal(calculation,undefined);
  }
  const {a:{call:a},b:{call:b}}=formulaTrial.traces;
  assert.equal(a.interval.batch,b.interval.batch);
  assert.ok(Math.max(a.interval.started,b.interval.started)<Math.min(a.interval.ended,b.interval.ended));
  assert.ok(a.reasoningLimitReached);
  assert.equal(a.answer.findings,undefined);
  assert.ok(Array.isArray(a.answer.calculation.findings));
  const records=fixture('shift','a').input.records.map(r=>({...r,...numericAliases(r)}));
  assert.equal(calculate(a.answer.calculation.expression,records,{scan:true}).status,'unavailable');
  assert.equal(b.stop,'length');
  assert.equal(b.answer,null);
  assert.throws(()=>reconcileBudgetPair(previous,archive.calls,null,null,null,null,formulaRevision),
    /Both calculations must evaluate/);
  const changed=structuredClone(archive.calls);
  changed[0].inputKey=previous.budgetTrial.traces.a.call.inputKey;
  assert.throws(()=>inspectBudgetPair(previous,changed,formulaRevision),/Changed assessment input/);
});
