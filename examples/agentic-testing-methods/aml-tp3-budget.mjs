import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {captureSource,validateAmlCall} from './aml-batch.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {calculationRevision,makeIndependentRequest,makeReconciliationRequest,tp3IndependentReasoningLimit} from './pf3.mjs';
import {fingerprint} from './review-evidence.mjs';
import {together} from './profile-parallel.mjs';

const limit=tp3IndependentReasoningLimit;
const sides=['a','b'];
export const budgetFile=new URL('./aml-tp3-budget.json',import.meta.url);

// Start from the validated calculator replay. Compare wire previews, not
// just the model name. In particular, preserve JSON mode and the answer cap.
function inputs(source){
  return sides.map(side=>{
    const f=fixture(source.id,side);
    const [first,previous]=source.profiles.TP3[side].callIds.map(k=>source.calls[k]);
    assert.equal(source.profiles.TP1[side].callIds[0],first.key);
    assert.equal(first.role,'tester');
    assert.ok(first.usable);
    const request=makeIndependentRequest(f,calculationRevision);
    const input=formatAssessment(request);
    validateAmlCall(previous,previous.key,'independent',input,f.revision);
    return {side,f,first,previous,task:{key:previous.key+'-16k',role:'independent',revision:f.revision,input,request}};
  });
}

export function captureBudgetPair(source,normal,independent,dir,log){
  const pair=inputs(source);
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
export function inspectBudgetPair(source,calls){
  assert.equal(calls.length,sides.length,'Expected exactly two independent calls');
  const pair=inputs(source).map(({side,f,first,previous,task})=>{
    const call=calls.find(c=>c.key===task.key);
    assert.ok(call,'Missing independent assessment');
    validateAmlCall(call,task.key,task.role,task.input,f.revision);
    assert.deepEqual(call.settings,{...previous.settings,reasoningLimit:limit});
    assert.ok(call.httpStatus===200 && !call.outcomeUnknown && call.dispatched===1);
    const request=makeReconciliationRequest(f,[first,call],calculationRevision);
    return {side,first,call,request,calculation:request?.calculations?.[0]};
  });
  return {pair,executable:pair.every(t=>t.calculation?.result.status==='evaluated')};
}

export function freezeBudgetPair(source,calls){
  const {pair}=inspectBudgetPair(source,calls);
  const body={id:source.id,source:fingerprint(source.calls),calls:pair.map(t=>t.call)};
  return {...body,checksum:fingerprint(body)};
}

// Reviewing the two formulas is separate from executing them. The signature
// binds that review to this exact pair. It never enters either model input.
export function reconcileBudgetPair(source,calls,reviewed,normal,dir,log){
  const {pair,executable}=inspectBudgetPair(source,calls);
  assert.ok(executable,'Both calculations must evaluate');
  assert.equal(reviewed,fingerprint(pair.map(t=>t.calculation)),'Check both formulas before reconciliation');
  const tasks=pair.map(({first,request})=>{
    const input=formatAssessment(request);
    const preview=normal.preview(input,first.settings.outputLimit);
    assert.equal(preview.model,first.settings.model);
    assert.equal(preview.reasoning,undefined);
    return {key:first.key.replace(/-tester$/,'-reconciler-calc-16k'),role:'reconciler',
      revision:first.revision,input,request};
  });
  const capture=captureSource(normal,dir,log);
  return together(tasks.map(task=>()=>capture(task)));
}
