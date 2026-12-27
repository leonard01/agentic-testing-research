import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { calculate } from './profile-calculation.mjs';
import { runTP5, auditedTP5b, auditedTP5c } from './tp5.mjs';
import { fieldText } from './testing-profile.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { challenges } from './inventory-discovery.mjs';
import { replayStudies } from './inventory-tp5.mjs';
import { captureAudit, freezeAudits, replayAudits, auditSummary, discoveryWithAudits } from './inventory-tp5bc.mjs';

test('integer calculations use supplied records, preserve ties and reject unsafe or unbounded input',()=>{
  const records=[{id:'R',price:[5,3,5,2],count:4}];
  const data=['data','R','price'];
  const count=['data','R','count'];
  const expr=['let','p',data,['sort',['map','pair',['choose',['range',0,count],2],
    ['sum',['map','k','pair',['at','p','k']]]]]];
  assert.deepEqual(calculate(expr,records),{status:'evaluated',recordIds:['R'],value:[5,7,7,8,8,10]});
  assert.equal(calculate(['len',['filter','x',expr,['>=','x',8]]],records).value,3);
  assert.equal(calculate(['if',['in',5,data],['max',data],0],records).value,5);
  assert.equal(calculate(['min',data],records).value,2);
  for (const bad of [
    42, ['eval','bad'],['data','unknown','price'],['data','R','__proto__'],
    ['at',data,4],['at',data,-1],['*',count,Number.MAX_SAFE_INTEGER],['/',count,0],
    ['sum',['range',count,20000]],['choose',['range',0,100],5],
    ['map','k',['range',0,9999],['sum',['range',0,9999]]],
    ['let','x',count,['range',0,150]],['sum',[1,2,3]],
    Array.from({length:42}).reduce(n=>['+',n,0],count)
  ]) assert.equal(calculate(bad,records).status,'unavailable');
  assert.deepEqual(records[0].price,[5,3,5,2]);
});

const fixture=challenges.find(c=>c.id==='surge').fixtures[0];
const roles=['witness','support','opposition'];
function answer(role,input) {
  const ids={caseId:input.caseId,...(input.replyId && {replyId:input.replyId})};
  if (roles.includes(role)||role==='solver') {
    return {...ids,evidence:input.requirements.map(({field})=>({field,status:'UNRESOLVED',
      reason:'Controlled calculation',recordIds:[]})),...(role!=='solver'&&{calculation:null})};
  }
  return {...ids,findings:input.requirements.map(({field})=>({field,quote:fieldText(input.reply[field]),
    recordIds:[],verdict:'PASS',claim:'none',rationale:'Test assessment'}))};
}
const stage=(role,input)=>({role,input,answer:answer(role,input),id:randomUUID(),dispatched:1,elapsedMs:20,
  usable:true,stop:'final-response',usage:{input:80,output:20,total:100}});

test('both revisions have five calls and use identical instructions across all three domains',async()=>{
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  const instructions=new Map();
  for (const profile of [auditedTP5b,auditedTP5c]) {
    for (const f of [fixture,workshopFixture(depot,depot.replies[0]),savedReplies[0]]) {
      const result=await runTP5(f,stage,profile);
      assert.equal(result.cost.standalone.calls,5);
      assert.equal(result.stages.at(-1).input.reports.length,4);
      for(const {role,input} of result.stages) {
        assert.ok(!('reference' in input || 'ledger' in input || 'expected' in input));
        if (!roles.includes(role)) continue;
        if (instructions.has(role)) assert.equal(instructions.get(role),input.instructions);
        instructions.set(role,input.instructions);
        assert.equal(input.assessments.length,2);
        assert.equal('solution' in input,role==='witness');
        assert.equal('verdict' in input.assessments[0][0],role==='witness');
        assert.equal('rationale' in input.assessments[0][0],role==='witness');
        assert.ok(!input.calculations && !input.reports);
      }
    }
  }
  assert.equal(instructions.size,3);
  assert.notEqual(instructions.get('support'),instructions.get('opposition'));
});

test('a calculation can inform the judge but cannot decide a verdict or bypass report validation',async()=>{
  for(const profile of [auditedTP5b,auditedTP5c]){
    const inputs=[];
    const r=await runTP5(fixture,(role,input)=>{
      const row=stage(role,input);
      if(roles.includes(role)) {
        const record=input.task.records.find(r=>Number.isSafeInteger(r.amount));
        row.answer.calculation={field:input.requirements[0].field,
          expression:role==='opposition'?['bad']:['data',record.id,'amount']};
      }
      if(role==='adjudicator')inputs.push(input);
      return row;
    },profile);
    assert.equal(r.headline.verdict,'Pass');
    assert.equal(inputs[0].calculations[0].result.value,70);
    if(profile===auditedTP5c)assert.equal(inputs[0].calculations[1].result.status,'unavailable');
    for (const mutate of [a=>a.replyId='other',a=>a.calculation={field:'unknown',expression:[]},a=>a.evidence.pop()]){
      const stopped=await runTP5(fixture,(role,input)=>{
        const row=stage(role,input);
        if(roles.includes(role)) mutate(row.answer);
        return row;
      },profile);
      assert.equal(stopped.headline.cannotComplete,true);
      assert.ok(!stopped.stages.some(s=>s.role==='adjudicator'));
    }
  }
});

test('format controls preserve the first stop and only an eligible pair changes group',async t=>{
  const s=(await replayStudies()).find(s=>s.plan.id==='surge');
  const dirName=mkdtempSync(join(tmpdir(),'tp5-audit-format-'));
  t.after(()=>rmSync(dirName,{force:true,recursive:true}));
  const dir=pathToFileURL(dirName+sep);
  let structured=false;
  const adapter={
    preview:(_,cap)=>({model:s.calls[0].settings.model,temperature:0,max_tokens:cap,
      ...(structured && {response_format:{type:'json_object'}})}),
    managedPendra:true,
    run({input},{role}) {
      const reply=answer(role,input);
      const second=input.replyId===s.runs[1].byName.TP5b.stages[0].input.replyId;
      if (second && role==='adjudicator') reply.findings.at(-1).verdict='FAIL';
      const valid=!second||structured;
      return {dispatched:1,entries:[{stop:valid?'final-response':'invalid-json',usage:{input:80,output:20,total:100},
        answer:valid?reply:null}]};
    }
  };
  const get=(i,format)=>captureAudit(s,s.runs[i].id,'TP5b',adapter,dir,undefined,format);
  const first=await get(0);
  const stop=await get(1);
  const partial=discoveryWithAudits([s],[first,stop]).cases[0];
  assert.equal(partial.group,'TC6 candidate');
  assert.deepEqual(partial.audits.TP5b.outcomes,['Correct','Incomplete']);
  await assert.rejects(get(1,'json_object'),/format mismatch/);
  structured=true;
  const follow=await get(1,'json_object');
  const all=await replayAudits(freezeAudits([first,stop,follow]),[s]);
  const report=discoveryWithAudits([s],all);
  const [updated]=report.cases;
  assert.deepEqual(updated.audits.TP5b.outcomes,['Correct','Correct']);
  assert.equal(updated.audits.TP5b.mixedFormat,true);
  assert.deepEqual(updated.fixedBy,['TP5b v2']);
  assert.equal(updated.group,'TC6');
  assert.equal(updated.trials[1].audits.length,2);
  assert.equal(report.auditUsage.newCalls,5);
  assert.equal(s.summary.group,'TC6 candidate');
  assert.equal(s.runs[0].byName.TP5b.headline.assessment,'False fail');
});

test('both revisions reuse compatible roles from completed and stopped studies, including the shared solver',async t=>{
  const sources=await replayStudies();
  const folder=mkdtempSync(join(tmpdir(),'tp5-audit-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const dir=pathToFileURL(folder+sep);
  const calls=[];
  const adapter={
    preview:(_,cap)=>({model:sources.find(s=>s.summary.tp5).calls[0].settings.model,temperature:0,max_tokens:cap}),
    managedPendra:true,
    run({input},options) {
      assert.equal(options.retries,0);
      assert.equal(options.maxCompletions,1);
      assert.equal(options.outputLimit,4096);
      calls.push(options.role);
      return {dispatched:1,entries:[{stop:'final-response',usage:{input:80,output:20,total:100},
        answer:answer(options.role,input)}]};
    }
  };
  const rows=[];
  for (const source of sources.filter(s=>s.summary.tp5)) {
    for (const {id} of source.runs) for (const arm of ['TP5b','TP5c']) {
      const row=await captureAudit(source,id,arm,adapter,dir);
      const checkpoint=await captureAudit(source,id,arm,null,dir);
      assert.deepEqual(JSON.parse(JSON.stringify(row.added)),checkpoint.added);
      const cost=row.result.cost;
      assert.equal(cost.standalone.calls,5);
      assert.equal(cost.incremental.calls,arm==='TP5b'?2:3);
      assert.equal(row.correct,id.endsWith('-a'));
      rows.push(row);
    }
  }
  assert.equal(calls.length,30);
  assert.equal(calls.filter(r=>r==='adjudicator').length,12);
  const archive=freezeAudits(rows);
  const rechecked=await replayAudits(JSON.parse(JSON.stringify(archive)),sources);
  assert.deepEqual(auditSummary(rows),auditSummary(rechecked));
  const {reused,newCalls,tokens}=auditSummary(rechecked);
  assert.deepEqual({reused,newCalls,tokens},{reused:15,newCalls:30,tokens:3000});
  const changed=structuredClone(rows[0]);
  changed.added[0].basis='wrong';
  await assert.rejects(replayAudits(freezeAudits([changed]),sources),/Changed source/);
  await assert.rejects(replayAudits(freezeAudits([rows[0],rows[0]]),sources),/Duplicate/);
  const previous=sources.find(s=>s.summary.tp5);
  const old=structuredClone(previous);
  old.runs[0].byName.TP5b.stages[0].input.instructions+='other';
  await assert.rejects(captureAudit(old,old.runs[0].id,'TP5b',adapter,dir),/Incompatible/);
  assert.equal(calls.length,30);
});

test('the revised witnesses computed every measured peak from the public inputs, without changing the oracle',async()=>{
  const sources=await replayStudies();
  const rows=await replayAudits(undefined,sources);
  const reference=readFileSync(new URL('../../docs/inventory-shift-proof.csv',import.meta.url),'utf8')
    .trim().split(/\r?\n/).slice(1).map(line=>Number(line.split(',')[2])).sort((a,b)=>a-b);
  assert.equal(reference.length,66);
  assert.equal(reference[62],155);
  const valid=rows.find(r=>r.replyId==='inv-surge-a' && r.arm==='TP5b');
  const defect=rows.find(r=>r.replyId==='inv-surge-b' && r.format==='json_object');
  for(const row of [valid,defect]){
    const [calc]=row.calculations;
    assert.equal(calc.role,'witness');
    assert.equal(calc.field,'message');
    assert.deepEqual(calc.result.value,reference);
    assert.deepEqual(calc.result.recordIds,['SHIFT']);
    assert.equal(row.result.stages[3].answer.evidence.find(e=>e.field==='message').status,'UNRESOLVED');
    assert.equal(row.result.cost.incremental.calls,2);
    assert.equal(row.result.cost.standalone.calls,5);
  }
  assert.equal(valid.correct,true);
  assert.equal(valid.result.checks.find(c=>c.field==='message').verdict.source,'testing-agent');
  assert.equal(valid.original.assessment,'False fail');
  const report=discoveryWithAudits(sources,rows);
  const current=report.cases.find(c=>c.caseId==='inv-surge');
  assert.equal(current.audits.TP5c.complete,false);
  assert.deepEqual(current.audits.TP5c.outcomes,['Incomplete','Not run']);
  assert.equal(sources.find(s=>s.plan.id==='surge').summary.group,'TC6 candidate');
  assert.equal(defect.correct,true);
  assert.deepEqual(current.fixedBy,['TP5b v2']);
  assert.equal(current.group,'TC6');
  assert.equal(current.audits.TP5b.mixedFormat,true);
  assert.equal(report.auditUsage.reused,15);
  assert.equal(report.auditUsage.tokens,null);
  assert.equal(report.auditUsage.missingUsage,2);
  assert.equal(report.auditUsage.measuredTokens,167483);
  assert.equal(report.auditUsage.newCalls,17);
  assert.equal(report.cases.find(c=>c.caseId==='inv-cage').audits.TP5b.complete,true);
  assert.equal(rows.filter(r=>r.result.problem?.endsWith('timeout')).length,2);
  const control=report.cases.find(c=>c.caseId==='inv-carriers');
  assert.equal(control.group,'TC5');
  assert.equal(control.audits.TP5b.complete,false);
  assert.equal(control.audits.TP5b.outcomes[1],'Incomplete');
});
