import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './aml-cases.mjs';
import {positiveControl,reviewTarget,screen} from './aml-study.mjs';
import {makeIndependentReviewRequest,reviewResult} from './result-verification.mjs';
import {reviewCalculation} from './calculation-review.mjs';

async function probe(expression,rationale,answer){
  const f=fixture('shift','a');
  const [r]=await screen(f,(role,input)=>{
    const stage=positiveControl(role,input);
    if(role==='solver')stage.answer.calculation=expression;
    if(role==='adjudicator'){
      for(const row of stage.answer.findings)row.rationale='DIRECT from records';
      stage.answer.findings[0].rationale=rationale;
    }
    return stage;
  },['TP4a'],{compactFormulas:true});
  const target=reviewTarget(f,r);
  const requests=[];
  const review=await reviewResult(target,({role,input})=>{
    requests.push(input);
    if(role==='result-reviewer')return positiveControl(role,input);
    const item={field:'result',conclusion:'insufficient',finding:'One trial',runIds:[],contraryRunIds:[]};
    return {role,input,usable:true,answer:{
      reliability:{...item,possibleCause:'Single observation'},
      adequacy:{...item,counterexample:'Missing evidence'},
      recommendation:'Check the declaration',calculationReview:answer}};
  });
  assert.equal(requests.length,2);
  assert.deepEqual(requests[0],makeIndependentReviewRequest(target));
  assert.ok(!requests[0].calculationEvidence && !requests[0].testDesign);
  assert.deepEqual(requests[1].calculationEvidence,target.calculationEvidence);
  assert.equal(review.status,'Verified');
  assert.equal(r.headline.verdict,'Pass');
  return {review,target};
}

test('a correct verdict can carry a numerical warning without contaminating blind RP1',async()=>{
  const answer={status:'unsupported',fields:['inquiry'],reason:'The asserted maximum was never calculated.'};
  const a=await probe('UNKNOWN.amount','CALC(solver) asserted a peak',answer);
  assert.equal(a.review.analysis.status,'Complete');
  assert.equal(a.review.analysis.calculation.status,'unsupported');
  assert.match(a.review.analysis.reliabilityWarning,/did not evaluate/);
  assert.match(a.review.analysis.reliabilityWarning,/never calculated/);
  const b=await probe('UNKNOWN.amount','DIRECT checked for either outcome',
    {status:'independent',fields:['inquiry'],reason:'The additional evidence is already present.'});
  assert.equal(b.review.analysis.reliabilityWarning,null);
  assert.notEqual(a.target.key,b.target.key);
  assert.deepEqual(makeIndependentReviewRequest(a.target),makeIndependentReviewRequest(b.target));
  const c=await probe('ACT.declaration.width','DIRECT implied the peak',answer);
  assert.match(c.review.analysis.reliabilityWarning,/never calculated/);
  assert.equal(c.target.calculationEvidence.calculations[0].result.value,12);
});

test('missing or inconsistent numerical evidence cannot silently certify a calculation',async()=>{
  const {review,target}=await probe(null,'CALC(solver) checked the total',undefined);
  assert.equal(review.analysis.status,'Incomplete');
  assert.equal(review.analysis.calculation.status,'unassessed');
  const claim={status:'supported',fields:['inquiry'],reason:'Solver confirmed.'};
  assert.match(reviewCalculation(target.calculationEvidence,claim).warning,/without an evaluated formula/);
  for(const invalid of [{...claim,fields:['unknown']},{...claim,status:'unsupported',fields:[]},null])
    assert.equal(reviewCalculation(target.calculationEvidence,invalid).status,'unassessed');
  const a=await probe('[ACT.declaration.width,ACT.declaration.limit]','CALC(solver) source limits',claim);
  assert.equal(a.review.analysis.calculation.warning,null);
  assert.deepEqual(a.target.calculationEvidence.calculations[0].result.value,[12,238]);
});
