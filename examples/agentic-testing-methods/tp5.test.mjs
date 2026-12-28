import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { challengerRequest } from './tp4.mjs';
import { checkedAdjudication } from './profile-calculation.mjs';
import { fixture as amlFixture } from './aml-cases.mjs';
import { fieldText,makeTestingRequest } from './testing-profile.mjs';
import { compareProfiles,testingProfiles } from './paired-profiles.mjs';
import { tp5Profiles, reviseTP5a, calculationRevision, calculationReasoningLimit, highReasoningLimit } from './tp5.mjs';
import { captureRevision, freezeRevisions, replayRevisions } from './inventory-tp5a.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { collectStudy,captureStudy,studyPurpose,studyReport,studyPair,freezeStudy,replayStudies } from './inventory-tp5.mjs';
import { replayScreens,discoveryReport } from './inventory-screen.mjs';
import { challenges } from './inventory-discovery.mjs';
import { callPlan,executionCosts,executionStages } from './profile-usage.mjs';
import { formatAssessment } from './profile-policy.mjs';
import { fingerprint } from './review-evidence.mjs';

const fixture = challenges.find(c=>c.id==='surge').fixtures[0];
const profiles = tp5Profiles.map(p=>p.id);
const mockEvidence = (role,input)=>({
  caseId:input.caseId,...(role!=='solver' && {replyId:input.replyId}),
  evidence:input.requirements.map(({field})=>({field,status:'SUPPORTED',reason:'Mock',recordIds:[]})),
});
const mockAnswer = (role,input) => ['witness','support','opposition','solver'].includes(role) ?
  mockEvidence(role,input) : {caseId:input.caseId,replyId:input.replyId,
    findings:input.requirements.map(({field})=>({field,verdict:'PASS',quote:fieldText(input.reply[field]),
      recordIds:[],rationale:'Mock',claim:'none'}))};
function stage(role,input) {
  return {id:randomUUID(),role,input,answer:mockAnswer(role,input),usable:true,dispatched:1,stop:'final-response',
    elapsedMs:20,usage:{input:80,output:20,total:100}};
}

test('compact TP4 and TP5 share only compatible roles, with bounded calculations and distinct judges across AUTs',async()=>{
  const high=testingProfiles.slice(4).map(p=>p.id);
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  const aml=amlFixture('shift','b');
  const roles=[['solver'],['challenger'],['solver','challenger'],['solver','witness'],['support','opposition']];
  for(const f of [aml,fixture,workshopFixture(depot,depot.replies[0]),savedReplies[0]]){
    for(const concurrent of [false,true]){
      const calls=[];
      const invoke=Object.assign((role,input)=>{
        const row=stage(role,input);
        if(roles.flat().includes(role)){
          assert.match(input.instructions,/ONE short formula string/);
          assert.doesNotMatch(input.instructions,/JSON array expression/);
          row.answer.calculation=f===aml?'len(ACT.declaration.loads)':null;
        }
        calls.push(row);
        return row;
      },{concurrent});
      const results=await compareProfiles(f,invoke,high,{compactFormulas:true});
      assert.equal(calls.length,12);
      assert.equal(calls.filter(c=>c.role==='solver').length,1);
      assert.equal(calls.filter(c=>c.role==='challenger').length,1);
      assert.equal(calls.filter(c=>c.role==='adjudicator').length,5);
      assert.equal(results.reduce((n,r)=>n+r.cost.incremental.calls,0),12);
      for(const [i,r] of results.entries()){
        assert.equal(r.profile.adjudication,checkedAdjudication);
        assert.equal(r.cost.standalone.calls,i<2?4:5);
        assert.deepEqual(r.stages.map(s=>s.role),['tester','independent',...roles[i],'adjudicator']);
        const judge=r.stages.at(-1).input;
        assert.match(judge.instructions,/CALC\(role\)/);
        assert.deepEqual(judge.calculations.map(c=>c.role),f===aml?roles[i]:[]);
        assert.ok(judge.calculations.every(c=>c.result.value===18));
        for(const s of r.stages)assert.ok(!s.input.reference && !s.input.audit);
      }
      const solver=calls.find(c=>c.role==='solver').input;
      for(const field of ['reply','replyId','assessments','calculations'])assert.ok(!(field in solver));
      assert.ok(calls.find(c=>c.role==='challenger').input.reply);
      const witness=calls.find(c=>c.role==='witness').input;
      assert.deepEqual(witness.calculations.map(c=>c.role),f===aml?['solver']:[]);
      for(const {input} of calls.filter(c=>['support','opposition'].includes(c.role))){
        assert.ok(!input.solution && !input.calculations);
        assert.ok(input.assessments.flat().every(row=>!row.verdict && !row.rationale));
      }
    }
  }
});

test('compact roles distinguish malformed reports from unavailable numerical evidence',async()=>{
  const high=testingProfiles.slice(4).map(p=>p.id);
  const compare=calculation=>compareProfiles(fixture,(role,input)=>{
    const row=stage(role,input);
    if(!['tester','independent','adjudicator'].includes(role))row.answer.calculation=calculation;
    return row;
  },high,{compactFormulas:true});
  for(const malformed of [undefined,' ',['data','R','bad']]){
    for(const r of await compare(malformed)){
      assert.ok(r.headline.cannotComplete);
      assert.ok(!r.stages.some(s=>s.role==='adjudicator'));
    }
  }
  for(const r of await compare('sum(UNKNOWN.column)')){
    const judge=r.stages.at(-1);
    assert.equal(judge.role,'adjudicator');
    assert.equal(judge.input.calculations.length,r.profile.calls-3);
    assert.ok(judge.input.calculations.every(c=>c.result.status==='unavailable' && !('value' in c.result)));
  }
});

test('three five-call configurations share only compatible reports and keep role visibility distinct', async () => {
  for(const concurrent of [false,true]) {
    const inputs = [];
    const invoke = Object.assign(async(role,input,arm)=>{
      const row = stage(role,input);
      inputs.push({...row,arm});
      return row;
    },{concurrent});
    const results = await compareProfiles(fixture,invoke,profiles);
    assert.equal(inputs.length,10);
    assert.deepEqual(results.map(r=>r.stages.map(s=>s.role)),[
      ['tester','independent','solver','challenger','adjudicator'],
      ['tester','independent','solver','witness','adjudicator'],
      ['tester','independent','support','opposition','adjudicator'],
    ]);
    for (const r of results) {
      assert.equal(r.cost.standalone.calls,5);
      assert.equal(r.timing.elapsedMs,100);
      assert.equal(r.headline.assessment,'Matches reviewed outcome');
      assert.equal(r.stages[4].input.reports.length,4);
      assert.deepEqual(r.stages[4].input.reports.map(p=>p.role),r.stages.slice(0,4).map(s=>s.role));
    }
    const run = {results, mode:'live'};
    assert.equal(executionStages(run).length,10);
    assert.equal(executionCosts(run).savedTokens,500);
    assert.equal(callPlan([6,7,8],true,true).maximum,13);
    const find = role=>inputs.find(s=>s.role===role).input;
    for (const {input,role} of inputs) {
      for (const key of ['reference','expectedDecision','target','proof','ledger']) assert.ok(!(key in input));
      if (['tester','independent','solver','challenger'].includes(role)) {
        assert.ok(!input.assessments && !input.reports && !input.solution);
      }
    }
    assert.ok(!find('solver').reply && !find('solver').replyId);
    assert.deepEqual(find('witness').solution,results[1].stages[2].answer.evidence);
    for (const role of ['support','opposition']) {
      assert.deepEqual(find(role).assessments,results[2].stages.slice(0,2).map(s=>s.answer.findings));
      assert.ok(!find(role).solution && !find(role).reports);
    }
    assert.notEqual(find('support').instructions,find('opposition').instructions);
    assert.ok(!JSON.stringify(find('support')).includes('independentEvidence'));
  }
});

test('all five-role subsets price shared stages once alongside earlier profiles', async () => {
  const variants = [[6],[7],[8],[6,7],[6,8],[7,8],[6,7,8]];
  for(const earlier of [[],[0,1,2,3],[4],[5],[4,5],[0,1,2,3,4,5]]) for(const extra of variants) {
    const indices=[...earlier,...extra];
    const rows=await compareProfiles(fixture,(role,input)=>{
      const s=stage(role,input);
      if (role==='independent') s.answer.findings[0].verdict='FAIL';
      return s;
    },indices.map(i=>testingProfiles[i].id));
    const plan=callPlan(indices,false,false);
    const costs=executionCosts({results:rows,mode:'live'});
    for (const r of rows.filter(r=>r.profile.level===5)) {
      const names = earlier.filter(i=>i>=4).map(i=>testingProfiles[i].configuration);
      assert.deepEqual(Object.keys(r.versus),names);
      assert.ok(Object.values(r.versus).every(v=>v.tokens===25 && v.time===25));
    }
    assert.equal(costs.testing.calls,plan.maximum,indices.join());
    assert.equal(plan.adjudicators,indices.filter(i=>i>=4).length);
    assert.equal(costs.standalone.calls,indices.reduce((n,i)=>n+testingProfiles[i].calls,0));
    assert.equal(rows.reduce((n,r)=>n+r.cost.incremental.calls,0),plan.maximum);
  }
});

test('a stopped or malformed report cannot be converted into a successful TP5 vote', async () => {
  const corrupt = [
    s=>{ s.usable=false; s.stop='invalid-json'; s.answer=null; },
    s=>{ s.answer.replyId='different'; },
    s=>{ s.answer.evidence[0].recordIds=['NO-RECORD']; },
    s=>{ s.answer.evidence.pop(); },
    s=>{ s.answer.evidence[0].status='PASS'; },
  ];
  for(const [index,role] of [[1,'witness'],[2,'support'],[2,'opposition']]) for(const mutate of corrupt) {
    const calls=[];
    const [r]=await compareProfiles(fixture,(key,input)=>{
      calls.push(key);
      const s=stage(key,input);
      if (key===role) mutate(s);
      return s;
    },[profiles[index]]);
    assert.equal(calls.at(-1),role);
    assert.equal(r.headline.cannotComplete,true);
    assert.equal(r.headline.verdict,null);
    assert.equal(r.cost.standalone.calls,calls.length);
  }
});

test('a targeted study rejects lower and disputed screens before provider use',async()=>{
  const sources = await replayScreens();
  const eligible=['cage','carriers','surge'];
  for(const s of sources) {
    if(eligible.includes(s.plan.id)) assert.equal(studyPurpose(s),s.plan.id==='surge'?'verification':'readiness');
    else await assert.rejects(studyPair(s,()=>assert.fail('Unexpected dispatch')),/TC6 candidate|Disputed/);
  }
});

test('three paired studies resume without spending twice and leave the source unchanged', async t=>{
  const sources=(await replayScreens()).filter(s=>['surge','cage','carriers'].includes(s.plan.id));
  const before=fingerprint(sources);
  const folder=mkdtempSync(join(tmpdir(),'inventory-tp5-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const dir=pathToFileURL(folder+sep);
  const calls=[];
  const defects = new Map(sources.map(s=>{
    const f=fixtureFor(s.plan.id,1);
    return [makeTestingRequest(f).replyId, Object.keys(f.reference).find(k=>f.reference[k].status==='FAIL')];
  }));
  const adapter={
    managedPendra:true,capacity:2,
    preview:()=>({model:sources[0].calls[0].settings.model,temperature:0}),
    async run({input},{role,retries,maxCompletions}) {
      assert.equal(retries,0);
      assert.equal(maxCompletions,1);
      assert.ok(!('reference' in input || 'target' in input || 'proof' in input));
      calls.push([role,input]);
      const answer=mockAnswer(role,input);
      // Script only the closing decision to exercise the grouping code.
      if(role==='adjudicator' && defects.has(input.replyId)) {
        answer.findings.find(r=>r.field===defects.get(input.replyId)).verdict='FAIL';
      }
      return {dispatched:1,entries:[{answer,stop:'final-response',usage:{input:80,output:20,total:100}}]};
    }
  };
  const results=[];
  for(const s of sources) {
    const first=await captureStudy(s,adapter,dir);
    const size=calls.length;
    const second=await captureStudy(s,adapter,dir);
    assert.equal(calls.length,size);
    assert.deepEqual(first.summary,second.summary);
    assert.equal(first.summary.group,s.plan.id==='surge'?'TC6':'TC5');
    assert.equal(first.summary.tp5.successful.length,3);
    assert.equal(first.summary.tp5.newCalls,s.plan.id==='carriers'?12:13);
    assert.deepEqual(first.summary.fixedBy,s.plan.id==='surge'?['TP5a','TP5b','TP5c']:s.summary.fixedBy);
    for(const row of first.runs) for(const name of ['TP5a','TP5b','TP5c']) {
      const r=row.byName[name];
      assert.equal(r.cost.standalone.calls,5);
      assert.ok(r.stages[0].reused && r.stages[1].reused);
    }
    results.push(first);
  }
  assert.equal(fingerprint(sources),before);
  assert.equal(calls.length,38);
  assert.deepEqual(calls.filter(([role])=>role==='solver').map(([,input])=>input.caseId),[makeTestingRequest(fixtureFor('cage',0)).caseId]);
  assert.deepEqual(calls.filter(([role])=>role==='challenger').map(([,input])=>input.replyId),[makeTestingRequest(fixtureFor('surge',1)).replyId]);
  const archive=JSON.parse(JSON.stringify(freezeStudy(results)));
  const replayed=await replayStudies(archive,sources);
  const report=studyReport(replayed);
  assert.equal(report.incremental.calls,38);
  assert.equal(report.reused.calls,19);
  assert.equal(report.corrected,1);
  for(const arm of report.arms) {
    assert.deepEqual(arm.verified,['inv-surge']);
    assert.deepEqual(arm.readiness,['inv-cage','inv-carriers']);
    assert.equal(arm.standalone.calls,30);
  }
  const find=key=>archive.evidence.flatMap(e=>e.calls).find(c=>c.key===key);
  const challenger=find('inv-surge-b-TP5-challenger');
  assert.equal(challenger.inputKey,fingerprint(formatAssessment(
    challengerRequest(fixtureFor('surge',1)))));
  challenger.inputKey='edited';
  await assert.rejects(replayStudies(archive,sources),/Changed TP5/);
  archive.checksum=fingerprint(archive.evidence);
  await assert.rejects(replayStudies(archive,sources),/Changed assessment/);
  await assert.rejects(replayStudies(freezeStudy(results),sources.map(s=>({...s,calls:s.calls.slice(1)}))),/Changed original/);
});

test('recorded TP5 study preserves misses, output stops and TC5 scope when replayed', async () => {
  const screens = await replayStudies();
  const report = studyReport(screens);
  assert.deepEqual([report.verificationPairs, report.readinessPairs, report.corrected], [1,2,0]);
  assert.ok(report.arms.every(a=>a.replies===6 && !a.verified.length));
  assert.equal(report.reused.calls,19);
  assert.deepEqual(report.incremental, {"calls":36,"tokens":383830,"aggregateMs":3756816});
  const cases = discoveryReport(screens).cases.filter(c=>c.tp5);
  const find = id=>cases.find(c=>c.caseId==='inv-'+id);
  assert.equal(cases.length,3);
  assert.deepEqual(find('cage').tp5.successful,['TP5b']);
  assert.deepEqual(find('carriers').tp5.successful,["TP5a","TP5b","TP5c"]);
  assert.deepEqual(find('surge').tp5.successful,[]);
  const seen = new Set();
  for (const c of cases) {
    const source = screens.find(s=>s.summary.caseId===c.caseId);
    assert.equal(c.group,c.tp5.purpose==='readiness' ? 'TC5' : 'TC6 candidate');
    const original = source.calls.filter(row=>!source.added.includes(row));
    const unique = new Set();
    for (const t of c.trials) {
      const results = t.outcomes.filter(o=>o.name.startsWith('TP5'));
      assert.equal(results.length,3);
      const available = t.outcomes.filter(o=>o.name.startsWith('TP4') && !o.cannotComplete);
      for (const o of results) {
        o.callIds.forEach(k=>unique.add(k));
        assert.equal(o.review.status,'Not reviewed');
        assert.deepEqual(o.callIds.slice(0,2),available[0]?.callIds.slice(0,2) ??
          t.outcomes.find(o=>o.name==='TP3').callIds.slice(0,2));
        assert.deepEqual(Object.keys(o.versus??{}),o.cannotComplete ? [] : available.map(p=>p.name));
        if (t.replyId==='inv-surge-a') {
          const roles=source.runs[0].byName[o.name].stages;
          const judge=roles.at(-1);
          assert.ok(roles.every(s=>s.usable && s.input.task.records.some(r=>r.id==='SHIFT')));
          assert.equal(judge.reasoningLimitReached,true);
          assert.match(judge.answer.findings.find(r=>r.field==='message').rationale,/\b156\b/);
          assert.equal(o.assessment,'False fail');
          assert.deepEqual(o.differences,['message']);
          assert.equal(o.fields.find(f=>f.field==='message').source,'testing-agent');
        }
      }
    }
    assert.deepEqual([...unique].sort(),[...c.tp5.reused,...source.added.map(s=>s.key)].sort());
    assert.ok(original.filter(c=>!c.usable).every(c=>!unique.has(c.key)));
    source.added.forEach(c=>seen.add(c.key));
  }
  assert.equal(seen.size,report.incremental.calls);
  const traceB = id=>find(id).trials[1].outcomes;
  assert.equal(traceB('cage').find(o=>o.name==='TP5a').assessment,'False pass');
  assert.equal(traceB('cage').find(o=>o.name==='TP5c').problem,'support · length');
  assert.equal(traceB('surge').find(o=>o.name==='TP5b').problem,'adjudicator · length');
  const cached = await collectStudy('surge',{run:()=>assert.fail('Unexpected provider call')});
  assert.equal(cached.newCalls,0);
  assert.deepEqual(cached.report.rows,report.rows.filter(r=>r.caseId==='inv-surge'));
});

test('TP5a revision changes only adjudication and uses the same rule across all three agents', async () => {
  const depot = workshopCases.find(c=>c.caseId==='ws-depot');
  const additions = new Set();
  for (const f of [fixture, fixtureFor('cage',1), workshopFixture(depot,depot.replies[0]), savedReplies[0]]) {
    const [original] = await compareProfiles(f,stage,[profiles[0]]);
    const before = fingerprint(original);
    const last = original.stages[4];
    const roles = [];
    const revised = await reviseTP5a(f,original,(role,input)=>{
      roles.push(role);
      assert.deepEqual({...input,instructions:last.input.instructions},last.input);
      assert.ok(input.instructions.startsWith(last.input.instructions));
      additions.add(input.instructions.slice(last.input.instructions.length));
      return stage(role,input);
    });
    assert.deepEqual(roles,['adjudicator']);
    assert.equal(revised.profile.adjudication,calculationRevision);
    assert.equal(revised.cost.standalone.calls,5);
    assert.equal(revised.cost.incremental.calls,1);
    assert.deepEqual(revised.stages.slice(0,4).map(s=>s.id),original.stages.slice(0,4).map(s=>s.id));
    assert.equal(fingerprint(original),before);
    for (const mutate of [
      r=>r.stages[1].input.instructions+='edited',
      r=>r.stages[2].usable=false,
      r=>r.stages[3].answer.findings[0].rationale='changed',
      r=>r.stages[4].input.instructions+='edited',
      r=>r.profile.adjudication=calculationRevision
    ]) {
      const altered=JSON.parse(JSON.stringify(original));
      mutate(altered);
      await assert.rejects(reviseTP5a(f,altered,()=>assert.fail('Unexpected dispatch')),/TP5a/);
    }
  }
  assert.equal(additions.size,1);
  const [instruction] = additions;
  assert.match(instruction,/stricter neighbour/);
  assert.doesNotMatch(instruction,/\d|SHIFT|surge|cage|carriers|allowance|inventory|order|workshop/i);
});

test('revision capture gates the budget, validates all reports and bills only a new adjudication', async()=>{
  const sources = await replayStudies();
  const original = sources.find(s=>s.plan.id==='surge').runs[0].byName.TP5a;
  const judge = original.stages.at(-1);
  let calls=0;
  const adapter = {
    preview:(_,cap)=>({model:judge.settings.model,temperature:0,max_tokens:cap,
      reasoning:{max_tokens:calculationReasoningLimit}}),
    run({input},options) {
      calls++;
      assert.equal(options.maxCompletions,1);
      assert.equal(options.retries,0);
      assert.deepEqual(input.reports,judge.input.reports);
      return {dispatched:1,entries:[{stop:'final-response',usage:{input:80,output:20,total:100},
        answer:mockAnswer('adjudicator',input)}]};
    }
  };
  await assert.rejects(captureRevision(fixture,original,adapter,highReasoningLimit),/budget mismatch/);
  assert.equal(calls,0);
  const {call,result} = await captureRevision(fixture,original,adapter);
  assert.equal(calls,1);
  assert.equal(result.cost.incremental.tokens,100);
  const encode = calls=>JSON.parse(JSON.stringify(freezeRevisions(calls)));
  const [replayed] = await replayRevisions(encode([call]),sources);
  assert.equal(replayed.summary.original,'False fail');
  assert.equal(replayed.summary.revised,'Correct');
  assert.deepEqual(replayed.result.cost,result.cost);
  assert.equal(replayed.summary.reused.length,4);
  await assert.rejects(replayRevisions(encode([call,call]),sources),/Duplicate/);
  for (const edit of [{basis:'other'},{inputKey:'other'},{revision:'other'},
    {settings:{...call.settings,reasoningLimit:highReasoningLimit}}]) {
    await assert.rejects(replayRevisions(encode([{...call,...edit}]),sources));
  }
  assert.equal(calls,1);
});

test('recorded judge revisions preserve one reply, original reports and distinct budget outcomes',async()=>{
  const records = await replayRevisions();
  const rows = records.filter(r=>r.summary.replyId==='inv-surge-a');
  assert.deepEqual(rows.map(({summary:s})=>[s.reasoningLimit,s.outputLimit,s.revised]),[
    [16384,2048,'False fail'],[24576,2048,'Incomplete'],[24576,4096,'Incomplete'],
  ]);
  assert.equal(new Set(rows.map(r=>r.result.stages.at(-1).inputKey)).size,1);
  for (const {result,summary:s} of rows) {
    assert.equal(result.profile.adjudication,calculationRevision);
    assert.equal(s.original,'False fail');
    assert.deepEqual(s.reused,['inv-surge-a-tester','inv-surge-a-independent','inv-surge-solver','inv-surge-a-challenger']);
    assert.equal(s.incremental.calls,1);
    assert.equal(s.standalone.calls,5);
    assert.equal(s.standalone.tokens-s.incremental.tokens,39118);
    assert.equal(s.incremental.tokens,result.stages.at(-1).usage.total);
  }
  assert.deepEqual(rows[0].summary.differences,['message']);
  assert.equal(rows[1].summary.problem,'adjudicator · length');
  assert.equal(rows[1].summary.tokenChange,null);
  assert.equal(rows[1].summary.timeChange,null);
  assert.equal(rows[1].summary.verdict,null);
  assert.equal(rows[2].summary.problem,'adjudicator · length');
  assert.equal(records.length,3);
  assert.equal(rows.reduce((n,r)=>n+r.summary.incremental.tokens,0),79489);
});

function fixtureFor(id,index) {
  return challenges.find(c=>c.id===id).fixtures[index];
}
