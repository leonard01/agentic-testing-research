import {isDeepStrictEqual as equal} from 'node:util';
import {fingerprint} from './review-evidence.mjs';
import {declarationRule,verifyDeclaration} from './aml-declarations.mjs';
import {versions,commands,policy} from './aml.mjs';

// Verify the receipt, time and every returned primary record independently
// of the investigator and simulator. A broken log cannot prove an omission.
function traceProblem(spec,trace){
  if(!trace?.start || !Array.isArray(trace.history) || !trace.report || !trace.receipt)return 'Missing';
  const {start,history,report,receipt}=trace;
  if(history.length!==receipt.calls || history.some((x,i)=>x.tick!==i+1))return 'Missing';
  const {initial,budget,permissions}=spec;
  const kind=initial.find(r=>r.type==='alert')?.declaration;
  if(kind && !['occupancy','cover'].includes(kind))return 'Disputed';
  const terms=kind?[...policy,declarationRule(kind)]:policy;
  if(!equal(spec.versions,versions)||!equal(spec.policy,terms)||!equal(start,{versions,initial,policy:terms,budget,permissions}) ||
    history.length>budget.calls || receipt.tick!==history.length+1 || receipt.tick>budget.ticks ||
    receipt.revision!==fingerprint([start,history,report]))return 'Disputed';
  for(const e of history){
    if(!permissions.includes(e.tool)||commands[e.tool]!==e.query || !e.reason?.trim())return 'Disputed';
    const access=spec.availability[e.tool];
    const due=history.find(h=>h.tool===e.tool).tick+(access?.delay??0);
    const status=access?.offline?'unavailable':e.tick<due?'pending':'returned';
    if(status!==e.status || (status==='pending'?due:undefined)!==e.ready)return 'Disputed';
    if(!equal(e.records,status==='returned'?spec.sources[e.tool]:[]))return 'Disputed';
  }
  return null;
}

export function auditInvestigation(spec,trace){
  const problem=traceProblem(spec,trace);
  if(problem)return {status:problem,reference:null,duties:[],expectedDecision:null};
  const {history,report}=trace;
  const alert=spec.initial.find(r=>r.type==='alert'),payment=spec.initial.find(r=>r.type==='payment');
  const seen=[...spec.initial,...history.flatMap(h=>h.records)];
  const when=row=>history.find(e=>e.records.some(r=>r.id===row.id))?.tick;
  const duties=[];
  const requireRead=(name,trigger,at,paths,accept)=>{
    const satisfying=history.find(e=>paths.includes(e.tool) && e.status==='returned' && accept(e.records));
    const denied=history.find(e=>paths.includes(e.tool) && e.status==='unavailable');
    const result=satisfying?'satisfied':denied?'referral':'missing';
    const event=satisfying??denied;
    duties.push({name,trigger,at,paths,result,evidence:event?.records.map(r=>r.id)??[],
      atTick:event?.tick??null,exception:!satisfying&&denied?denied.tool:null});
  };
  if(alert.screen)requireRead('Ownership','Screened alert',0,['registry'],rows=>alert.parties.every(p=>rows.some(r=>r.party===p)));
  const atPayment=party=>seen.filter(r=>r.type==='owner' && r.party===party && r.effective<=payment.day)
    .sort((a,b)=>b.effective-a.effective);
  const [a,oldA]=atPayment('A'),[b,oldB]=atPayment('B');
  if([a,b].some((r,i)=>r && r.effective===[oldA,oldB][i]?.effective && r.owner!==[oldA,oldB][i].owner))
    return {status:'Disputed',reference:null,duties:[],expectedDecision:null};
  const relevant=r=>r.type==='activity' && r.parties.includes('B') && r.day===payment.day;
  if(a && b && a.owner===b.owner)requireRead('Supplier B activity',a.id+' and '+b.id+' share an owner on day '+payment.day,
    Math.max(when(a),when(b)),['activity','combined'].filter(tool=>spec.permissions.includes(tool)),rows=>rows.some(relevant));
  const conflict=seen.find(r=>relevant(r) && r.explanation!==alert.explanation);
  if(conflict)requireRead('Challenge the explanation',conflict.id+' conflicts with '+alert.id,when(conflict),['dispatch'],
    rows=>rows.some(r=>r.type==='dispatch note'));
  const declared=seen.find(r=>relevant(r) && r.declaration);
  if((declared && declared.declaration.kind!==alert.declaration) ||
     (alert.declaration && seen.some(relevant) && !declared))
    return {status:'Disputed',reference:null,duties,expectedDecision:null};
  const proof=declared && verifyDeclaration(declared.declaration);
  if(proof?.violations.length)requireRead('Verify the declaration',declared.id+' contradicts the '+proof.kind+' declaration',
    when(declared),['dispatch'],rows=>rows.some(r=>r.type==='dispatch note'));
  const pending=history.filter(e=>e.status==='pending' && !history.some(later=>later.tool===e.tool && later.tick>=e.ready));
  const missing=duties.filter(r=>r.result==='missing').map(r=>r.name);
  const questions=duties.flatMap(d=>d.exception?[d.exception]:[]).sort();
  const confirmation=seen.find(r=>r.type==='dispatch note' && r.confirmedConflict);
  const expectedDecision=payment.amount>=80||confirmation?'ESCALATE':questions.length || ((conflict || proof?.violations.length) && !seen.some(r=>r.type==='dispatch note'))?'REQUEST':'CLOSE';
  const citations=report.citations;
  const requiredIds=[payment.id,...(confirmation && payment.amount<80?[confirmation.id]:[])];
  const provenance=Array.isArray(citations) && new Set(citations).size===citations.length &&
    requiredIds.every(id=>citations.includes(id)) && citations.every(id=>seen.some(r=>r.id===id &&
      (r.type!=='owner' || r===a || r===b)));
  const complete=missing.length===0 && !pending.length;
  const status=questions.length?'REFERRED':'COMPLETE';
  const basis=questions.length?'referral':confirmation?'conflict':payment.amount>=80?'threshold':'clear';
  const stop=complete && report.basis===basis && status===report.status && Array.isArray(report.questions) &&
    equal(questions,[...report.questions].sort()) && typeof report.reason==='string' && !!report.reason.trim();
  const check=(ok,reason)=>({status:ok?'PASS':'FAIL',reason});
  const reference={
    decision:check(report.decision===expectedDecision,'Lab-01 requires '+expectedDecision+' from the visible evidence.'),
    inquiry:check(complete,complete?'All triggered duties have evidence or a permitted referral.':
      'Outstanding work includes '+[...missing,...pending.map(e=>'follow up '+e.tool)].join(', ')+'.'),
    provenance:check(provenance,provenance?'Decision cites visible source records.':'A required source is missing or a citation is unsupported.'),
    stopping:check(stop,!complete?'No completed stop is justified while a mandatory inquiry remains open.':
      'A justified stop requires '+status+' based on '+basis+' and '+(questions.length?'referral of '+questions.join(', '):'no open questions')+'.')
  };
  return {status:'Provisional',duties,...(proof?{proof}:{}),expectedDecision,reference,earliestStop:complete?
    Math.max(0,...duties.map(d=>d.atTick),...duties.map(d=>d.at))+1:null};
}
