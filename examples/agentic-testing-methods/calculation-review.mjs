import {checkedAdjudication} from './profile-calculation.mjs';

// Only the evidence review sees the testing profile's reasoning. The first
// RP1 assessment stays blind. Preserve the expression and its actual status.
export function calculationEvidence(profile,stages){
  if(profile.adjudication!==checkedAdjudication)return;
  const judge=stages.at(-1);
  if(judge?.role!=='adjudicator')return;
  const calculations=judge.input?.calculations??[];
  const rows=Array.isArray(judge.answer?.findings)?judge.answer.findings.filter(Boolean):[];
  const findings=rows.map(({field,verdict,rationale})=>{
    const match=/^CALC\(([a-z]+)\)/i.exec(rationale);
    const role=match?.[1].toLowerCase();
    const basis=role?'calculation':/^DIRECT\b/i.test(rationale)?'direct':
      /^UNRESOLVED\b/i.test(rationale)?'unresolved':'unlabelled';
    const evaluated=calculations.some(c=>c.role===role && c.result.status==='evaluated');
    const problem=role && !evaluated?'Cited calculation did not evaluate':
      basis==='unresolved' && verdict!=='UNCERTAIN'?'Unresolved basis for a decided finding':
      basis==='unlabelled'?'Missing evidence label':null;
    return {field,verdict,rationale,basis,...(role?{role}:{}),problem};
  });
  return {calculations,findings};
}

export const calculationReviewInstructions=[
  'For calculationReview give one status, affected fields and specific evidence.',
  'Audit the adjudicator findings in calculationEvidence against the task and actual calculator outputs, regardless of verdict agreement. Treat labels as claims.',
  'Use supported for relevant evaluated formulas with correct inputs, coverage, units and values. Use independent if direct records settle the findings without calculation, even when a formula failed.',
  'Use unsupported if any finding relies on a missing, failed, irrelevant or misread calculation or repeats an unsubstantiated numerical assertion. Identify affected fields. Distinguish an unnecessary unsupported claim from an unsupported verdict.',
  'Use uncertain when you cannot tell. Use only listed requirement fields. A correct verdict does not establish sound reasoning.'
].join(' ');

export function reviewCalculation(evidence,answer){
  if(!evidence)return;
  const {status,fields,reason}=answer??{};
  const allowed=new Set(evidence.findings.map(f=>f.field));
  const valid=['supported','independent','unsupported','uncertain'].includes(status)
    && Array.isArray(fields) && fields.length===new Set(fields).size && fields.every(f=>allowed.has(f))
    && (status!=='unsupported'||fields.length>0) && typeof reason==='string' && reason.trim().length>0 && reason.length<=2400;
  const warnings=evidence.findings.filter(f=>f.problem).map(f=>f.field+' · '+f.problem);
  if(!valid)warnings.push('Calculation review was missing or invalid.');
  else if(status==='unsupported'||status==='uncertain')warnings.push(reason);
  else if(status==='supported' && !evidence.calculations.some(c=>c.result.status==='evaluated'))
    warnings.push('RP1 cited calculation support without an evaluated formula.');
  return {status:valid?status:'unassessed',fields:valid?fields:[],reason:valid?reason:null,
    warning:warnings.length?'Check numerical evidence. '+warnings.join(' '):null};
}
