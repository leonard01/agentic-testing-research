import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,numericAliases,validCalculation} from './profile-calculation.mjs';
import {parseFormula,simpleFormulaFormat} from './simple-formula.mjs';
import {simpleDiscovery,solverDiscovery} from './aml-discovery.mjs';
import {freezeBudgetPair,reconcileBudgetPair,simpleFile} from './aml-tp3-budget.mjs';
import {fingerprint} from './review-evidence.mjs';
import {fixture} from './aml-cases.mjs';
import {verifyDeclaration} from './aml-declarations.mjs';
import {makeIndependentRequest,calculationRevision,simpleRevision,simpleTP3,pf3Id,compatiblePF3} from './pf3.mjs';
import {compareProfiles} from './paired-profiles.mjs';
import {positiveControl} from './aml-study.mjs';
import {savedReplies} from './testing-profile-fixtures.mjs';
import {workshopCases,workshopFixture} from './workshop-cases.mjs';
import {challenges} from './inventory-discovery.mjs';

const sample=[{id:'R',items:[[2,4],[3,1]],values:[3,1,4],n:3},{id:'P-2',count:8}];
const simple={simple:true};
const run=expression=>calculate(expression,sample,simple);

test('compact lists contain only bounded integer measurements with exact record names',()=>{
  const formula='[min(R.values),max(R.values),R.n]';
  assert.deepEqual(run(formula),{status:'evaluated',recordIds:['R'],value:[1,4,3]});
  assert.deepEqual(run('[R.n]').value,[3]);
  assert.deepEqual(run('[x for x in R.values if x >= 3]').value,[3,4]);
  assert.equal(calculate(formula,sample,{...simple,lists:false}).status,'unavailable');
  assert.equal(run('[R.n,'+Array(127).fill('1').join(',')+']').value.length,128);
  for(const bad of ['[R.values,R.n]','[[R.n]]','[R.n,]','[R.n,NO.R.n]','[R.n,R.n>1]',
    '[]','[R.n,'+Array(128).fill('1').join(',')+']'])
    assert.equal(run(bad).status,'unavailable',bad);
});

test('compact expressions preserve safe integer arithmetic, scope, filters and aggregates',()=>{
  for(const [expression,value] of [
    ['sum(q*p for q,p in R.items)',11],
    ['[x for x in R.values if 1 <= x < R.n+1]',[3,1]],
    ['sum(1 for x in R.values if 4 >= x > 1 != x)',2],
    ['R.n if R.n == 3 < 4 else 0',3],
    ['1 if R.n > 5 > R.values[99] else 0',0],
    ['max(sum(x*y for y in R.values) for x in range(R.n))',16],
    ['[q*p for (q,p) in R.items if q > 2]',[3]],
    ['min(row[0]+row[1] for row in R.items)',4],
    ['sorted(x*2 if x!=1 else -1 for x in R.values)',[-1,6,8]],
    ['max(0,R.n*2+1,min(2,3))',7],
    ['sum(R.values[i] for i in range(1,len(R.values)))',5],
    ["data('P-2','count') - R.n * (2-1)",5],
    ['R.items[0][1] - R.items[1][0]',1],
    ['sum(x+sum(x for x in R.values) for x in R.values)',32],
  ])assert.deepEqual(run(expression).value,value,expression);
  assert.equal(calculate('sum(R.values)',sample).status,'unavailable');
  assert.equal(calculate(['sum',['data','R','values']],sample).value,8);
  assert.ok(validCalculation({},null,simple));
  assert.ok(validCalculation({},'sum(R.values)',simple));
  assert.equal(validCalculation({},' ',simple),false);
  assert.equal(validCalculation({},['data','R','n'],simple),false);
});

test('the simple parser rejects code, unbounded operations and malformed formulas without repairs',()=>{
  for(const expression of [
    '17','R.__proto__','R.constructor','R.n.value','R.values.map(x=>x)','Math.sum(R.values)',
    'R.n; process.exit(1)','R.n = 0','max(R.n,[])','R.values[-1]','R.values[10]',
    'sum(q for q,q in R.items)','sum(q for q,p,n in R.items)','sum(v for q in R.values)',
    'R.n/2','R.n ** 2','sum(R.values) trailing','R.n + 9007199254740992',
    'R.n if 0 <= R.n < else 1','R.n if (0 <= R.n) < 4 else 1',
    'R.n * 9007199254740991','R.n+sum(range(10001))','range(R.n+129)',
    'sum(sum(x+y for y in range(2000)) for x in range(2000))+R.n',
    '('.repeat(48)+'R.n'+')'.repeat(48),'R.n'+'+1'.repeat(300),'R.n'+' '.repeat(2049)
  ])assert.equal(run(expression).status,'unavailable',expression);
});

test('all four domains receive the same syntax and no case-specific formula or prior answers',()=>{
  const depot=workshopCases.find(c=>c.caseId==='ws-depot');
  const inventory=challenges.find(c=>c.id==='surge').fixtures[0];
  for(const f of [savedReplies[0],workshopFixture(depot,depot.replies[0]),inventory,fixture('shift','a')]){
    const current=makeIndependentRequest(f,simpleRevision);
    const old=makeIndependentRequest(f,calculationRevision);
    assert.deepEqual({...current,instructions:old.instructions},old);
    assert.ok(current.instructions.endsWith(simpleFormulaFormat));
    assert.doesNotMatch(simpleFormulaFormat,/occupancy|declaration|crates|dispatch|238|239|ACT\./i);
    for(const key of ['reference','assessments','audit','calculations'])assert.equal(current[key],undefined);
  }
});

test('offline only, the compact and independent enumerations agree for every start on both traces',()=>{
  const expr='sum(n*max(0,min(b,t+ACT.declaration.width)-max(a,t)) for a,b,n in ACT.declaration.loads) for t in range(ACT.declaration.minutes-ACT.declaration.width+1)';
  for(const side of ['a','b']){
    const f=fixture('shift',side);
    const records=f.input.records.map(r=>({...r,...numericAliases(r)}));
    const proof=verifyDeclaration(records.find(r=>r.id==='ACT').declaration);
    assert.deepEqual(calculate('['+expr+']',records,simple).value,proof.totals);
    assert.equal(calculate('max('+expr+')',records,simple).value,239);
    assert.deepEqual(proof.violations,[15]);
  }
});

test('only the existing dispute round receives the exact compact expression and local result',async()=>{
  const f=fixture('shift','b');
  const expression='len(ACT.declaration.loads)';
  const [r]=await compareProfiles(f,(role,input)=>{
    const stage=positiveControl(role,input);
    if(role==='independent'){
      stage.answer.calculation=expression;
      stage.answer.findings[0].verdict='UNCERTAIN';
    }
    return stage;
  },[pf3Id],{tp3Revision:simpleRevision});
  assert.equal(r.profile.setup,simpleTP3.setup);
  assert.deepEqual(r.stages.map(s=>s.role),['tester','independent','reconciler']);
  assert.ok(compatiblePF3(f,r.stages,simpleRevision));
  const request=r.stages[2].input;
  assert.deepEqual(request.requirements.map(r=>r.field),['inquiry']);
  assert.deepEqual(request.calculations,[{role:'independent',field:null,expression,
    result:{status:'evaluated',recordIds:['ACT'],value:18}}]);
  assert.equal(request.reference,undefined);
});

test('live compact pair covers every start, reuses TP1 twice and reconciles only B',async()=>{
  const before=await solverDiscovery();
  const source=before.cases.find(c=>c.id==='shift');
  const archive=JSON.parse(readFileSync(simpleFile));
  assert.deepEqual(freezeBudgetPair(source,archive.calls,simpleRevision,archive.review),archive);
  const {cases,usage,simpleAdditional}=await simpleDiscovery(archive);
  const study=cases.find(c=>c.id==='shift');
  assert.deepEqual(study.calculatorTP3,source.profiles.TP3);
  assert.equal(study.group,'TC4');
  assert.equal(simpleAdditional.calls,3);
  assert.equal(simpleAdditional.tokens,41201);
  assert.equal(simpleAdditional.reasoningLimitNotices,0);
  assert.equal(usage.calls,before.usage.calls+3);
  assert.equal(usage.tokens,before.usage.tokens+41201);
  const {a,b}=study.simpleTrial.traces;
  assert.equal(a.call.interval.batch,b.call.interval.batch);
  assert.ok(Math.max(a.call.interval.started,b.call.interval.started)<Math.min(a.call.interval.ended,b.call.interval.ended));
  assert.deepEqual(a.disputed,[]);
  assert.equal(a.resolution,undefined);
  assert.deepEqual(b.disputed,['inquiry','stopping']);
  assert.equal(b.resolution.role,'reconciler');
  assert.equal(study.profiles.TP3.a.result,'Pass');
  assert.equal(study.profiles.TP3.b.result,'Fail');
  for(const side of ['a','b']){
    const trace=study.simpleTrial.traces[side], profile=study.profiles.TP3[side];
    assert.equal(profile.setup,simpleTP3.setup);
    assert.ok(profile.rows.every(r=>r.issue==='Matches'));
    assert.equal(profile.callIds[0],source.profiles.TP1[side].callIds[0]);
    assert.deepEqual(trace.call.settings,source.formulaTrial.traces[side].call.settings);
    assert.equal(profile.cost.calls,side==='a'?2:3);
    const f=fixture('shift',side);
    const records=f.input.records.map(r=>({...r,...numericAliases(r)}));
    const expr=trace.call.answer.calculation;
    assert.equal(trace.calculation.expression,expr);
    assert.equal(trace.calculation.result.value,239);
    // Inspect the exact sequence under max, leaving the submission unchanged.
    const series='['+expr.slice(4,-1)+']';
    assert.deepEqual(parseFormula(expr),['max',parseFormula(series)]);
    assert.deepEqual(calculate(series,records,simple).value,
      verifyDeclaration(records.find(r=>r.id==='ACT').declaration).totals);
  }
  const bad=structuredClone(archive.calls);
  bad[0].answer.calculation='max()';
  assert.throws(()=>reconcileBudgetPair(source,bad,archive.review.reviewed,null,null,null,simpleRevision),
    /Both calculations must evaluate/);
  bad[0].answer.calculation='ACT.declaration.width';
  assert.throws(()=>reconcileBudgetPair(source,bad,archive.review.reviewed,null,null,null,simpleRevision),
    /Check both formulas/);
  const {checksum,...data}=structuredClone(archive);
  data.review.resolutions=[];
  await assert.rejects(simpleDiscovery({...data,checksum:fingerprint(data)}),/Missing reconciler/);
});
