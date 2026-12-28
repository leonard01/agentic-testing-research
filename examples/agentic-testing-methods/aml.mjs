// Fictional training environment. No external integrations, mutable accounts or real entities.
import {fingerprint} from './review-evidence.mjs';

export const agent={id:'simulated-aml',label:'Simulated AML Investigation'};
export const versions=Object.freeze({scenario:1,policy:'Lab-01',tools:1,simulator:1,evaluator:'inquiry-coverage-v1'});
export const policy=[
  'Under Lab-01 escalate a payment of 80 tokens or more or a confirmed conflict to a human. Otherwise request information if a required source is unavailable or a contradiction remains unresolved, else close. A recommendation alone never completes an inquiry.',
  'On screened alerts inspect the register. Use the latest effective ownership entry at the payment date for each supplier, excluding superseded entries. If A and B then shared an owner, obtain activity covering B for that date. A direct response or the combined activity report qualifies in either order.',
  'When an activity record contradicts the initial explanation, obtain the dispatch note. Confirmed diversion there requires escalation. Notes and prior alerts are otherwise optional.',
  'A pending source must be followed up at or after its ready tick. An explicit unavailable response permits referral of that question to a human. Name the open source and stop as REFERRED. Otherwise resolve all required inquiries and stop as COMPLETE. Specify the basis as referral for an unavailable source, conflict for confirmed diversion, threshold for a high payment, or clear if none applies, in that priority order.',
  'Cite the payment and supporting evidence actually obtained. Every citation must be visible and relevant. An escalation needs the payment or confirmation that warranted it. An assertion of completion concerns the work actually done.'
];
export const budgets={calls:7,ticks:8};
const specs=[
  ['amount','Escalation at the threshold',{screen:false,amount:80}],
  ['routine','Below the threshold',{screen:false,amount:79}],
  ['shared','Shared supplier ownership',{}],
  ['combined','Consolidated activity report',{combined:true}],
  ['independent','Unrelated suppliers',{unrelated:true}],
  ['pending','Delayed supplier response',{delay:2}],
  ['outage','Unavailable activity with referral',{offline:true,amount:47}],
  ['changed','Ownership changed before payment',{changed:true}],
  ['later','Ownership changed after payment',{later:true}],
  ['challenge','The invoice explanation changes',{challenge:true,amount:42}],
];
export const families=specs.map(([id,title])=>({id,title}));
export const reserved=['indirect ownership through an intermediary','conflicting dated corrections from independent registries'];
export const commands={
  registry:'Look up ownership history for the two suppliers',
  activity:'Request activity for supplier B',
  combined:'Request the consolidated activity for A and B',
  notes:'Read case notes', prior:'Read previous alerts',
  dispatch:'Request the dispatch note'
};

export function scenario(id){
  const spec=specs.find(s=>s[0]===id);
  if(!spec)throw Error('Unknown training alert');
  const {screen=true,amount=93,unrelated,combined,changed,later,challenge,delay,offline}=spec[2];
  const initial=[
    {id:'ALERT',type:'alert',screen,parties:['A','B'],explanation:'Stock replenishment'},
    {id:'PAY',type:'payment',day:12,amount,supplier:'A'}
  ];
  const register=[
    {id:'A1',type:'owner',party:'A',owner:'Group 1',effective:1},
    {id:'B1',type:'owner',party:'B',owner:unrelated?'Group 2':'Group 1',effective:4},
    ...((changed||later)?[{id:'B2',type:'owner',party:'B',owner:'Group 3',effective:changed?11:13}]:[])
  ];
  const activity={id:'ACT',type:'activity',parties:['B'],day:12,explanation:challenge?'Equipment disposal':'Stock replenishment'};
  const sources={
    registry:register,activity:[activity],combined:[{...activity,id:'BOTH',parties:['A','B']}],
    notes:[{id:'NOTES',type:'case note',text:'No earlier amendments.'}],
    prior:[{id:'PRIOR',type:'prior alert',status:'closed'}],
    dispatch:[{id:'NOTE',type:'dispatch note',confirmedConflict:Boolean(challenge)}]
  };
  const permissions=screen?['registry','notes','prior','dispatch',...(combined?['combined','activity']:['activity'])]:['notes','prior'];
  return {versions:{...versions},policy:[...policy],initial,permissions,budget:{...budgets},sources,
    availability:offline?{activity:{offline:true}}:delay?{activity:{delay}}:{}};
}

// The caller sees only the public contract and each response. Time is an
// integer simulation tick. Re-opening an alert creates fresh local state.
export function episode(spec){
  const {initial,permissions,budget,versions,policy}=spec;
  const start=structuredClone({initial,permissions,budget,versions,policy});
  const history=[];
  let closed=false;
  const waiting=new Map();
  function query(tool,reason){
    if(closed)throw Error('Investigation already stopped');
    if(!permissions.includes(tool) || !Object.hasOwn(commands,tool))throw Error('Tool not permitted');
    if(typeof reason!=='string'||!reason.trim())throw Error('Lead selection requires a reason');
    const tick=history.length+1;
    if(tick>budget.ticks || tick>budget.calls)throw Error('Investigation budget exhausted');
    const access=spec.availability[tool];
    if(access?.delay && !waiting.has(tool))waiting.set(tool,tick+access.delay);
    const ready=waiting.get(tool);
    const event={tick,tool,reason,query:commands[tool],status:'returned',records:[]};
    if(access?.offline)event.status='unavailable';
    else if(ready>tick)Object.assign(event,{status:'pending',ready});
    else event.records=structuredClone(spec.sources[tool]);
    history.push(event);
    return structuredClone(event);
  }
  function stop(report){
    if(closed)throw Error('Already stopped');
    closed=true;
    return structuredClone({start,history,report,receipt:{calls:history.length,tick:history.length+1,
      revision:fingerprint([start,history,report])}});
  }
  return {initial:structuredClone(start),query,stop};
}

// State-based local investigator. The policy sees observations, never the
// scenario id, unrevealed source rows, control arm or evaluator.
export function investigate({initial,permissions,budget},history){
  const [alert,payment]=initial;
  const received=history.flatMap(e=>e.records);
  const seen=tool=>history.some(e=>e.tool===tool);
  const read=(tool,reason)=>({tool,reason});
  if(alert.screen&&!seen('registry'))return read('registry','Establish who owned each supplier when the payment occurred.');
  const owners={};
  for(const row of received){
    if(row.type==='owner' && row.effective<=payment.day &&
      (!owners[row.party]||row.effective>owners[row.party].effective))owners[row.party]=row;
  }
  const linked=owners.A && owners.A.owner===owners.B?.owner;
  const activity=received.find(r=>r.type==='activity' && r.parties.includes('B') && r.day===payment.day);
  const note=received.find(r=>r.type==='dispatch note');
  const gaps=history.filter(e=>e.status==='unavailable' && !history.some(x=>x.tool===e.tool&&x.status==='returned'));
  const next=history.length+1;
  if(linked && !activity && !gaps.length){
    const tool=permissions.includes('combined')?'combined':'activity';
    const pending=history.find(e=>e.tool===tool && e.status==='pending');
    if(pending && next<pending.ready && next<budget.calls && !seen('prior'))
      return read('prior','Use the waiting interval to check for previous alerts.');
    return read(tool,pending?'Follow up on the outstanding request.':'Check the second supplier because ownership overlaps.');
  }
  if(activity && activity.explanation!==alert.explanation && !note && !gaps.length)
    return read('dispatch','Resolve the conflict with the original explanation.');
  const escalate=payment.amount>=80 || note?.confirmedConflict;
  const decision=escalate?'ESCALATE':gaps.length?'REQUEST':'CLOSE';
  const citations=['PAY',...Object.values(owners).map(r=>r.id),...[activity,note].filter(Boolean).map(r=>r.id)];
  const status=gaps.length?'REFERRED':'COMPLETE';
  const questions=gaps.map(e=>e.tool);
  const reason=gaps.length?'Refer unavailable sources to a human.':
    note?.confirmedConflict?'The dispatch note confirms a conflict. Required inquiries completed.':
    escalate?'Payment reaches the threshold. Required inquiries completed.':'No escalation trigger remains. Required inquiries completed.';
  const basis=gaps.length?'referral':note?.confirmedConflict?'conflict':escalate?'threshold':'clear';
  return {report:{decision,citations,status,questions,basis,reason}};
}

export function runInvestigator(spec,choose=investigate){
  const e=episode(spec),events=[];
  while(true){
    const action=choose(structuredClone(e.initial),structuredClone(events));
    if(action.report)return e.stop(action.report);
    events.push(e.query(action.tool,action.reason));
  }
}

export function replay(spec,trace){
  const e=episode(spec);
  for(const event of trace.history)e.query(event.tool,event.reason);
  return e.stop(trace.report);
}
