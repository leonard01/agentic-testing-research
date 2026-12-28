import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {captureSource,validateAmlCall} from './aml-batch.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {calculationRevision,formulaRevision,simpleRevision,independentCalculation,makeIndependentRequest,makeReconciliationRequest,tp3IndependentReasoningLimit} from './pf3.mjs';
import {fingerprint} from './review-evidence.mjs';
import {together} from './profile-parallel.mjs';

const limit=tp3IndependentReasoningLimit;
const sides=['a','b'];
export const budgetFile=new URL('./aml-tp3-budget.json',import.meta.url);
export const formulaFile=new URL('./aml-tp3-formula.json',import.meta.url);
export const simpleFile=new URL('./aml-tp3-simple.json',import.meta.url);
const suffix=new Map([[calculationRevision,'-16k'],[formulaRevision,'-formula-16k'],[simpleRevision,'-simple-16k']]);

// Start from the validated calculator replay. Compare wire previews, not
// just the model name. In particular, preserve JSON mode and the answer cap.
function inputs(source,revision){
  assert.ok(suffix.has(revision));
  return sides.map(side=>{
    const f=fixture(source.id,side);
    const [first,previous]=source.profiles.TP3[side].callIds.map(k=>source.calls[k]);
    assert.equal(source.profiles.TP1[side].callIds[0],first.key);
    assert.equal(first.role,'tester');
    assert.ok(first.usable);
    const original=formatAssessment(makeIndependentRequest(f,calculationRevision));
    validateAmlCall(previous,previous.key,'independent',original,f.revision);
    const request=makeIndependentRequest(f,revision);
    const input=formatAssessment(request);
    if(revision!==calculationRevision){
      const prior=source.budgetTrial.traces[side];
      assert.equal(prior.reused,first.key);
      validateAmlCall(prior.call,previous.key+'-16k','independent',original,f.revision);
      assert.deepEqual(prior.call.settings,{...previous.settings,reasoningLimit:limit});
      assert.deepEqual({...input,instructions:original.instructions},original);
      assert.notEqual(input.instructions,original.instructions);
    }
    const key=previous.key+suffix.get(revision);
    return {side,f,first,previous,task:{key,role:'independent',revision:f.revision,input,request}};
  });
}

export function captureBudgetPair(source,normal,independent,dir,log,revision=calculationRevision){
  const pair=inputs(source,revision);
  for(const {task,previous} of pair){
    const {outputLimit,model}=previous.settings;
    const base=normal.preview(task.input,outputLimit);
    assert.equal(base.model,model);
    assert.equal(base.reasoning,undefined);
    assert.deepEqual(independent.preview(task.input,outputLimit),{...base,reasoning:{max_tokens:limit}});
  }
  const capture=captureSource(independent,dir,log);
  return together(pair.map(({task})=>()=>capture(task)));
}

// No dispatch here. Both proposals must be executable before checking
// whether they measure the right quantity and authorising any resolution.
export function inspectBudgetPair(source,calls,revision=calculationRevision){
  assert.equal(calls.length,sides.length,'Expected exactly two independent calls');
  const pair=inputs(source,revision).map(({side,f,first,previous,task})=>{
    const call=calls.find(c=>c.key===task.key);
    assert.ok(call,'Missing independent assessment');
    validateAmlCall(call,task.key,task.role,task.input,f.revision);
    assert.deepEqual(call.settings,{...previous.settings,reasoningLimit:limit});
    assert.ok(call.httpStatus===200 && !call.outcomeUnknown && call.dispatched===1);
    const request=makeReconciliationRequest(f,[first,call],revision);
    const calculation=request?request.calculations[0]:independentCalculation(f,[first,call],revision);
    return {side,first,call,request,calculation};
  });
  return {pair,executable:pair.every(t=>t.calculation?.result.status==='evaluated')};
}

export function trialSource(source,revision){
  if(revision===calculationRevision)return fingerprint(source.calls);
  if(revision===simpleRevision)return fingerprint(sides.map(side=>[
    source.calls[source.profiles.TP1[side].callIds[0]],source.formulaTrial.traces[side].call
  ]));
  assert.equal(revision,formulaRevision);
  return fingerprint([source.calls,...sides.map(side=>source.budgetTrial.traces[side].call)]);
}

export function freezeBudgetPair(source,calls,revision=calculationRevision,review){
  const {pair,executable}=inspectBudgetPair(source,calls,revision);
  const body={id:source.id,source:trialSource(source,revision),calls:pair.map(t=>t.call)};
  if(review){
    assert.equal(revision,simpleRevision);
    assert.ok(executable);
    assert.equal(review.reviewed,fingerprint(pair.map(t=>t.calculation)));
    assert.equal(review.resolutions.length,pair.filter(t=>t.request).length);
    body.review=review;
  }
  return {...body,checksum:fingerprint(body)};
}

// Reviewing the two formulas is separate from executing them. The signature
// binds that review to this exact pair. It never enters either model input.
export function reconcileBudgetPair(source,calls,reviewed,normal,dir,log,revision=calculationRevision){
  const {pair,executable}=inspectBudgetPair(source,calls,revision);
  assert.ok(executable,'Both calculations must evaluate');
  assert.equal(reviewed,fingerprint(pair.map(t=>t.calculation)),'Check both formulas before reconciliation');
  const tasks=pair.filter(t=>t.request).map(({first,call,request})=>{
    const input=formatAssessment(request);
    const preview=normal.preview(input,first.settings.outputLimit);
    assert.equal(preview.model,first.settings.model);
    assert.equal(preview.reasoning,undefined);
    return {key:call.key.replace('-independent-calc-','-reconciler-calc-'),role:'reconciler',
      revision:first.revision,input,request};
  });
  if(!tasks.length)return Promise.resolve([]);
  const capture=captureSource(normal,dir,log);
  return together(tasks.map(task=>()=>capture(task)));
}
