import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './aml-cases.mjs';
import {verifyDeclaration} from './aml-declarations.mjs';
import {compactSolverDiscovery,reviewedDiscovery} from './aml-discovery.mjs';
import {reviewedFile,replayReviewedPair,freezeReviewedPair} from './aml-tp4a-review.mjs';
import {calculate,numericAliases,checkedOptions,checkedAdjudication} from './profile-calculation.mjs';
import {parseFormula} from './simple-formula.mjs';

const read=()=>JSON.parse(readFileSync(reviewedFile));

test('reviewed TP4a reuses both testers per trace and preserves the original calculation attempts',async()=>{
  const archive=read();
  const {cases,usage,checkedSolverAdditional,rp1Additional}=await reviewedDiscovery(archive);
  const study=cases.find(c=>c.id==='shift');
  assert.equal(study.group,'TC4');
  assert.equal(study.compactTP4a.a.calculations[0].result.status,'unavailable');
  assert.equal(study.compactTP4a.b.calculations[0].result.value,239);
  assert.equal(study.profiles.TP3.b.assessment,'Matches');
  assert.equal(checkedSolverAdditional.calls,4);
  assert.equal(rp1Additional.calls,4);
  assert.equal(checkedSolverAdditional.tokens,55293);
  assert.equal(rp1Additional.tokens,43443);
  assert.equal(usage.calls,56+8);
  assert.equal(usage.tokens,530093+checkedSolverAdditional.tokens+rp1Additional.tokens);
  const keys=new Set(archive.calls.map(c=>c.key));
  assert.equal(keys.size,8);
  for(const side of ['a','b']){
    const t=study.profiles.TP4a[side];
    assert.equal(t.profile.adjudication,checkedAdjudication);
    assert.equal(t.result,side==='a'?'Pass':'Fail');
    assert.equal(t.assessment,'Matches');
    assert.equal(t.review.analysis,'Complete');
    assert.equal(t.review.status,side==='a'?'Verified':'Not verified');
    assert.equal(t.review.verdict,side==='a'?'Pass':null);
    assert.equal(t.review.calculation.status,'supported');
    assert.deepEqual(t.review.calculation.fields,side==='a'?['inquiry']:['inquiry','stopping']);
    assert.equal(t.review.diagnosis.reliability.conclusion,'insufficient');
    assert.deepEqual(t.review.citationIssues.map(c=>[c.field,c.foundIn]),side==='a'?[]:[['inquiry',['stopping']]]);
    if(side==='b'){
      const raw=study.calls[t.review.callIds[0]].answer.findings.find(f=>f.field==='inquiry');
      assert.equal(raw.verdict,'FAIL');
      assert.equal(t.review.checks.find(c=>c.field==='inquiry').reviewStatus,'UNASSESSABLE');
      assert.equal(t.review.citationIssues[0].quote,raw.quote);
    }
    assert.ok(t.rows.every(r=>r.issue==='Matches'));
    assert.deepEqual(t.callIds.slice(0,2),study.compactTP4a[side].callIds.slice(0,2));
    assert.equal(t.cost.calls,4);
    assert.equal(t.additional.calls,2);
    const fresh=[...t.callIds.slice(2),...t.review.callIds];
    assert.deepEqual(fresh.map(id=>study.calls[id].role),
      ['solver','adjudicator','result-reviewer','result-reliability-reviewer']);
    assert.ok(fresh.every(id=>keys.delete(id)));
    assert.equal(t.additional.tokens,t.callIds.slice(2).reduce((n,id)=>n+study.calls[id].usage.total,0));
    assert.equal(t.review.standalone.measuredTokens,t.review.callIds.reduce((n,id)=>n+study.calls[id].usage.total,0));
    assert.ok(t.attribution.every(f=>!f.problem));
    assert.equal(t.attribution.find(f=>f.field==='inquiry').role,'solver');
    assert.equal(t.attribution.find(f=>f.field==='provenance').basis,'direct');
    const records=fixture('shift',side).input.records.map(r=>({...r,...numericAliases(r)}));
    const expression=study.calls[t.callIds[2]].answer.calculation;
    const [calculation]=t.calculations;
    assert.equal(calculation.expression,expression);
    assert.equal(calculation.result.value,side==='a'?239:1);
    // Inspect the sequence inside max without modifying the submitted
    // expression. B returns the excess, A returns the peak.
    const peak=side==='a'?expression:expression.split(' - ACT.declaration.limit')[0];
    const series='['+peak.slice(4,-1)+']';
    const maximum=['max',parseFormula(series)];
    assert.deepEqual(parseFormula(expression),side==='a'?maximum:['-',maximum,['data','ACT','declaration.limit']]);
    assert.deepEqual(calculate(series,records,checkedOptions).value,
      verifyDeclaration(records.find(r=>r.id==='ACT').declaration).totals);
  }
  assert.equal(keys.size,0);
});

test('review replay rejects stale parents, substituted prompts and missing RP1 evidence',async()=>{
  const source=(await compactSolverDiscovery()).cases.find(c=>c.id==='shift');
  const archive=read();
  const altered=structuredClone(archive.calls);
  altered.find(c=>c.role==='result-reliability-reviewer').inputKey=altered.find(c=>c.role==='result-reviewer').inputKey;
  await assert.rejects(replayReviewedPair(source,freezeReviewedPair(source,altered)),/Missing or invalid/);
  await assert.rejects(replayReviewedPair(source,freezeReviewedPair(source,archive.calls.filter(c=>c.role!=='result-reviewer'))),
    /Missing or invalid/);
  source.previousTP3.calls[source.profiles.TP4a.a.callIds[1]].answer=null;
  await assert.rejects(replayReviewedPair(source,archive),/Changed TP4a or RP1/);
});
