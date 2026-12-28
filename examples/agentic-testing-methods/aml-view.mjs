const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const detail=(label,data)=>'<details><summary>'+text(label)+'</summary><pre>'+text(JSON.stringify(data,null,2))+'</pre></details>';
const badge=value=>'<span class="'+(['PASS','Pass','Matches','satisfied','Verified'].includes(value)?'good':['FAIL','Fail','False pass','False fail','missing','Verifier mismatch','Not verified','Reference disputed','Field issue'].includes(value)?'bad':'muted')+'">'+text(value)+'</span>';
const table=(labels,rows)=>'<div class="scroll"><table><thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const select=(control,items,initial)=>{
  control.replaceChildren(...items.map(([value,label])=>new Option(label,value)));
  if(items.some(([id])=>initial===id))control.value=initial;
};
const sides=[...document.querySelectorAll('input[name=side]')];
let study;
const selectedCase=()=>study.cases.find(c=>c.id===$('scenario').value);
let busy=false;
function liveOptions(){
  const mode=$('mode').value,code=$('profile').value,enabled=study.available[mode];
  const n=study.profiles.find(p=>p.code===code).stages.length;
  $('estimate').textContent=(mode==='subject'?'Up to 8 investigator calls. No testing or RP1.':
    code+(code==='TP3'?' with compact formulas':'')+' on A and B, up to '+n*2+' testing calls plus 4 RP1 calls.')+
    (enabled?' No retries.':' Start the server with the required adapters to enable.');
  $('confirm').disabled=busy||!enabled;
  $('send').disabled=busy||!enabled||!$('confirm').checked;
}
async function live(){
  if(busy || !$('confirm').checked)return;
  busy=true;
  const plan={mode:$('mode').value,id:selectedCase().id,profile:$('profile').value,confirmLive:true};
  $('confirm').checked=false;
  liveOptions();
  const panel=$('live-output');
  panel.innerHTML='<section>Running '+text(selectedCase().title)+'…</section>';
  try{
    const res=await fetch('/api/aml/run',{method:'POST',headers:{'content-type':'application/json',
      'x-ui-session':document.querySelector('[name=ui-session]').content},body:JSON.stringify(plan)});
    const data=await res.json();
    if(!res.ok)throw Error(data.error);
    panel.innerHTML='<section><div class="tag">Separate live run · '+text(data.id)+'</div>'+
      (data.trials?'<h2>'+text(data.profile)+' · Prepared pair</h2>'+table(['Trace','Test','Verification','RP1','Analysis','Numerical evidence'],
        data.trials.map(t=>[text(t.id),badge(t.summary.result),badge(t.summary.assessment),text(t.review),text(t.analysis),
          text(t.calculation?.status??'—')+(t.warning?'<small>'+text(t.warning)+'</small>':'')])):
        '<h2>Model investigator · '+text(data.trace.report.decision)+'</h2>'+
        table(['Requirement','Provisional judgment'],Object.entries(data.audit.reference??{}).map(([k,v])=>[text(k),badge(v.status)])))+
      '<small>'+data.callsRecorded+' stages saved · '+text(data.runId)+'</small>'+detail('Evidence and usage',data)+'</section>';
  }catch(error){panel.textContent=error.message;}
  finally{busy=false;liveOptions();}
}
const number=n=>n==null?'Unknown':n.toLocaleString('en-GB');
const reviewLabel=r=>r?.conflicts.length?'Reference disputed':r?.status??'Not run';
const issueLabel=r=>r.masked?.length?'Field issue':r.assessment;

function baselinePanel(batch,side,code,result){
  const {review,cost}=result;
  const calls=ids=>ids.map(id=>batch.calls[id]);
  const analysis=review.diagnosis;
  return '<section><h2>Saved baseline · Trace '+side.toUpperCase()+'</h2>'+
    '<p>Each row shows standalone usage. The batch total counts each shared call once.</p>'+
    table(['Profile','Test','Verification','RP1','Analysis','TP tokens','RP1 tokens'],Object.entries(batch.profiles).map(([name,pair])=>{
      const t=pair[side];
      const link='/aml?'+new URLSearchParams({case:batch.id,trace:side,profile:name});
      return [name===code?'<b>'+text(name)+'</b>':'<a href="'+link+'">'+text(name)+'</a>',badge(t.result),
        badge(issueLabel(t)),badge(reviewLabel(t.review)),text(t.review.analysis),number(t.cost.tokens),
        t.review.callIds.length?number(t.review.standalone.measuredTokens):'—'];
    }))+
    '<small>Both traces · '+number(batch.usage.testing.calls)+' testing calls · '+number(batch.usage.review.calls)+
    ' RP1 calls · '+number(batch.usage.total.measuredTokens)+' measured tokens · no calls to replay</small>'+
    '<h3>'+text(code)+' · Independent review</h3><p>'+text(review.reason)+'</p>'+
    (review.verdict?'<p>RP1 blind verdict · '+badge(review.verdict)+' · '+(review.agreesOnResult?'Agrees on the overall result':'Disagrees on the overall result')+'</p>':'')+
    (review.checks.length?table(['Requirement','Profile','RP1','RP1 reasoning'],review.checks.map(c=>[
      text(c.label),badge(c.profileStatus??'Unchecked'),badge(c.reviewStatus),text(c.explanation||c.reason||'—')])):'')+
    (analysis?'<p><b>Reliability</b> · '+text(analysis.reliability.conclusion)+' · '+text(analysis.reliability.finding)+'</p><p><b>Test coverage</b> · '+
      text(analysis.adequacy.conclusion)+' · '+text(analysis.adequacy.finding)+'</p>':'<p>'+text(review.analysisReason||'No completed diagnosis.')+'</p>')+
    (review.warning?'<p class="hint">'+text(review.warning)+'</p>':'')+
    detail('Test evidence and standalone usage',{cost,calls:calls(result.callIds)})+
    detail('RP1 evidence, history and usage',{review,calls:calls(review.callIds)})+'</section>';
}

function formulaTrials(study,side){
  if(!study.formulaTrial)return '';
  const trials=[['Original instructions',study.budgetTrial],['Formula first',study.formulaTrial]];
  if(study.simpleTrial)trials.push(['Compact formula',study.simpleTrial]);
  const result=t=>{
    if(t.call.stop==='length')return 'Answer limit reached';
    if(!t.call.usable)return 'No usable answer';
    if(!Array.isArray(t.call.answer?.findings))return 'Invalid finding structure';
    const r=t.calculation?.result;
    return r?.status==='evaluated'?text(JSON.stringify(r.value)):'Formula unavailable';
  };
  return '<h3>TP3 · Independent tester trials</h3><p>Each trial reused TP1. The independent tester had a reasoning limit of '+
    number(study.formulaTrial.traces[side].call.settings.reasoningLimit)+' tokens. '+
    'Both formulas must work before either reply goes to reconciliation. The comparison above uses the last completed run.</p>'+
    table(['Trial','A · Calculation','B · Calculation','Independent tokens (pair)','Reconciliation'],
      trials.map(([name,{traces:{a,b}}])=>[name,result(a),result(b),
        number(a.call.usage && b.call.usage?a.call.usage.total+b.call.usage.total:null),
        [a.resolution?'A':'',b.resolution?'B':''].filter(Boolean).join(' and ')||'Skipped']))+
    trials.map(([name,trial])=>detail(name+' · Trace '+side.toUpperCase()+' findings and calculation',trial.traces[side])).join('');
}

function numericalReview(review,calls){
  if(!review)return '';
  const {calculation,standalone}=review;
  return '<h3>RP1 · Review of TP4a</h3><p>'+badge(reviewLabel(review))+' · '+text(review.reason)+'</p>'+
    (calculation?'<p><b>Numerical evidence · '+text(calculation.status)+'</b> · '+text(calculation.reason??'Review incomplete')+'</p>':'')+
    (review.citationIssues??[]).map(c=>'<p class="hint">RP1 quoted “'+text(c.quote)+'” for <b>'+text(c.field)+
      '</b>. That quote is absent from the field.'+(c.foundIn.length?' It appears in <b>'+text(c.foundIn.join(', '))+'</b>.':'')+
      ' This check remains unassessable.</p>').join('')+
    (review.checks.length?table(['Requirement','TP4a','Blind RP1','RP1 reasoning'],review.checks.map(c=>[
      text(c.label),badge(c.profileStatus),badge(c.reviewStatus),text(c.explanation||c.reason||'—')])):'')+
    '<p>Analysis · '+text(review.analysis)+' · '+number(standalone.calls)+' calls · '+number(standalone.measuredTokens)+' tokens</p>'+
    (review.diagnosis?'<p><b>Reliability</b> · '+text(review.diagnosis.reliability.finding)+'</p>':'')+
    (review.warning?'<p class="hint">'+text(review.warning)+'</p>':'')+
    detail('RP1 findings, history and usage',{review,calls:review.callIds.map(key=>calls[key])});
}

function discoveryPanel(study,side,code){
  const profiles=Object.entries(study.profiles);
  const readings=profiles.filter(([,pair])=>pair[side].callIds.length);
  const notices=(study.profiles[code]?.[side].callIds??[])
    .map(id=>study.calls[id]??study.previousTP3?.calls[id]).filter(c=>c?.reasoningLimitReached);
  const tp3=study.profiles.TP3?.[side];
  const tp4=study.profiles.TP4a?.[side];
  const priorCompact=study.compactTP4a?.[side];
  const firstCompact=study.firstCompactTP4a?.[side];
  const earlierSolver=study.previousTP4a?.[side];
  const judge=tp4?.callIds.map(id=>study.calls[id]).find(c=>c?.role==='adjudicator');
  const extra=tp3?.callIds.slice(1).map(id=>study.calls[id])??[];
  const resolution=extra.find(c=>c.role==='reconciler');
  const findings=readings.map(([name,pair])=>{
    if(name==='TP3'){
      // A resolution covers only disputed fields. Agreements retain the first judgment.
      return [...(resolution?.answer?.findings??[]),...(study.calls[tp3.callIds[0]].answer?.findings??[])];
    }
    return study.calls[pair[side].callIds.at(-1)].answer?.findings??[];
  });
  return '<section><h2>Targeted discovery · '+text(study.group)+'</h2>'+
    '<p>Only a false pass or false fail qualifies a pair for the next profile. '+
    (tp4?.review?'RP1 reviewed the latest completed TP4a results separately.':'No RP1 review was commissioned for this screen.')+'</p>'+
    table(['Profile','A · Valid','B · Defective','Calls on '+side.toUpperCase(),'Tokens on '+side.toUpperCase()],
      profiles.map(([name,pair])=>{
        const link='/aml?'+new URLSearchParams({case:study.id,trace:side,profile:name});
        return ['<a href="'+link+'">'+text(name)+'</a>',badge(issueLabel(pair.a)),badge(issueLabel(pair.b)),
          pair[side].result==='Not run'?'—':number(pair[side].cost.calls),pair[side].result==='Not run'?'—':number(pair[side].cost.tokens)];
      }))+
    (study.profiles.TP2?'<p>TP2 reuses the saved TP1 finding and adds one reviewer per reply. Counts above are standalone.</p>':'')+
    (tp3?'<p>TP3 reused TP1 on trace '+side.toUpperCase()+' and obtained a blind second assessment. '+
      (resolution?'Reconciliation covered '+text(resolution.answer?.findings?.map(r=>r.field).join(', ')||'an unresolved dispute')+'. ':
        'No reconciliation was run. ')+
      'Additional cost · '+number(extra.length)+' new '+(extra.length===1?'call':'calls')+' · '+
      number(extra.every(c=>c.usage)?extra.reduce((sum,c)=>sum+c.usage.total,0):null)+' tokens.</p>'+
      detail('TP3 blind findings and any reconciliation',extra.map(c=>({role:c.role,findings:c.answer?.findings}))):'')+
    (study.previousTP3?'<h3>TP3 · Calculator revision</h3>'+
      '<p>Previous TP3 · '+badge(issueLabel(study.previousTP3.profiles[side]))+
      ' · Current TP3 · '+badge(issueLabel(tp3))+'</p>'+
      (tp3.calculations.length?tp3.calculations.map(c=>
        '<p class="hint">'+text(c.result.status==='evaluated'?'Local result · '+JSON.stringify(c.result.value):
          'Calculation unavailable · '+c.result.reason+'. The reconciler received no numerical result.')+'</p>'+
        detail('Submitted expression and local evaluation',c)).join(''):'<p>No calculation sent to reconciliation.</p>')+
      (study.calculatorTP3?detail('Earlier calculator trial and costs',study.calculatorTP3[side]):'')+
      detail('Original TP3 assessment and costs',study.previousTP3):'')+
    formulaTrials(study,side)+
    (tp4?.callIds.length?'<h3>TP4a · Separate solver</h3>'+
      '<p>TP4a reused both testers from the original TP3 run. The solver received the task and public records without the reply. '+
      (judge?'The adjudicator was asked to check every requirement.':'The run stopped before adjudication.')+
      ' This comparison leaves the corrected TP3 result in place.</p>'+
      tp4.calculations.map(c=>'<p class="hint">'+text(c.result.status==='evaluated'?
        'Solver calculation · '+JSON.stringify(c.result.value)+' · sent to the adjudicator.':
        'Solver calculation unavailable · '+c.result.reason+'. The adjudicator received the error.')+'</p>').join('')+
      (tp4.result==='Incomplete' && judge?.answer?.field && !judge.answer.findings?
        '<p class="hint">The adjudicator returned one finding outside the required report. No overall verdict was recorded.</p>'+
        '<p>Unscored '+text(judge.answer.field)+' finding · '+text(judge.answer.rationale)+'</p>':'')+
      '<p>Trace '+side.toUpperCase()+' · '+number(tp4.additional.calls)+(tp4.additional.calls===1?' new call':' new calls')+' · '+number(tp4.additional.tokens)+' additional tokens</p>'+
      detail('Solver evidence, calculation and adjudication',{calculations:tp4.calculations,attribution:tp4.attribution,
        calls:tp4.callIds.map(id=>study.calls[id]??study.previousTP3.calls[id])})+
      numericalReview(tp4.review,study.calls)+
      (priorCompact?detail('Previous compact solver and adjudicator',{...priorCompact,calls:priorCompact.callIds.slice(2).map(id=>study.calls[id])}):'')+
      (firstCompact?.callIds.length?
        detail('First compact formula trial and costs',{...firstCompact,judge:study.calls[firstCompact.callIds.at(-1)]}):'')+
      (earlierSolver?.callIds.length?detail('Original solver trial and costs',{...earlierSolver,calls:earlierSolver.callIds.slice(2).map(id=>study.calls[id])}):''):'')+
    (readings.length?'<h3>Saved findings · Trace '+side.toUpperCase()+'</h3>'+
      table(['Requirement','Reference',...readings.map(([name])=>text(name))],
        study.profiles.TP0[side].rows.filter(r=>r.field!=='decision').map(r=>[
          text(r.field),badge(r.reference),...readings.map(([,pair],i)=>{
            const row=pair[side].rows.find(x=>x.field===r.field);
            const raw=findings[i].find(x=>x.field===r.field);
            return badge(row.status)+'<small>'+text(raw?.rationale??'No usable finding')+'</small>';
          })
        ])):'')+
    profiles.map(([name,pair])=>pair[side].problems.map(p=>'<p class="hint">'+text(name+' · '+p)+'</p>').join('')).join('')+
    (notices.length?'<p class="hint">Provider reasoning limit reached on '+text(code)+' trace '+side.toUpperCase()+' · '+
      text(notices.map(c=>c.role).join(', '))+'. The provider returned a final response. This limits conclusions about the cause of any error.</p>':'')+
    (study.previous?'<p>Quotation clarification · '+Object.keys(study.previous).map(s=>s.toUpperCase()).join(', ')+
      ' reassessed. The other trace retains its original completed finding.</p>'+detail('Previous incomplete attempt',study.previous):'')+
    (study.group==='Partial'?'<p>Only one trace was screened at TP1. No complexity level has been assigned.</p>':'')+
    detail('Saved discovery evidence and usage',study.calls)+'</section>';
}

function render(){
  $('confirm').checked=false;
  liveOptions();
  const c=selectedCase(),side=sides.find(r=>r.checked).value;
  const code=$('profile').value,desc=study.profiles.find(p=>p.code===code);
  const current=c.traces[side],{audit,trace}=current,report=trace.report;
  for(const option of $('scenario').options){
    const studyCase=study.cases.find(x=>x.id===option.value);
    const evidence=studyCase.id===study.saved?.id?study.saved:study.discovery?.cases.find(d=>d.id===studyCase.id);
    const pair=evidence?.profiles[code];
    if(!pair){option.textContent=studyCase.title+' · Not run';continue;}
    const issues=['a','b'].filter(s=>issueLabel(pair[s])!=='Matches')
      .map(s=>s.toUpperCase()+' '+issueLabel(pair[s]).toLowerCase());
    option.textContent=studyCase.title+' · '+(issues.join(', ')||evidence.group||'Saved live');
  }
  const discovery=study.discovery?.cases.find(d=>d.id===c.id);
  const available=(study.saved?.id===c.id || discovery) && side!=='local';
  $('source').options[0].textContent=discovery?'Saved discovery':'Saved live baseline';
  $('source-choice').hidden=!available;
  const saved=available && $('source').value==='saved';
  const baseline=saved && !discovery;
  const measured=discovery?.profiles[code];
  const unrun=saved && discovery && (!measured || measured[side].result==='Not run');
  const data=s=>{
    if(!saved)return c.traces[s].profiles[code];
    if(baseline)return study.saved.profiles[code][s];
    if(measured)return measured[s];
    const reference=c.traces[s].audit.reference;
    const rows=Object.entries(reference).map(([field,r])=>({field,reference:r.status,status:'Not run',issue:'Not run',reason:r.reason}));
    return {result:'Not run',assessment:'Not run',expected:rows.some(r=>r.reference==='FAIL')?'Fail':'Pass',rows,stages:[]};
  };
  const result=data(side),simple=code==='TP0';
  const url=s=>'/aml?'+new URLSearchParams({case:c.id,trace:s,profile:code,
    ...(available&&!saved?{source:'scripted'}:{})});
  history.replaceState(null,'',url(side));
  const count=trace.history.length;
  $('status').innerHTML='<section><div class="line"><span class="tag">'+text(baseline?'Saved live baseline · Prepared trace':saved?'Saved discovery · Prepared trace':current.source)+' · Lab-01</span><span>'+text(saved?'Observed group · '+(discovery?.group??study.saved.observed):'TC unconfirmed')+'</span></div>'+
    '<h2>'+text(c.title)+'</h2><p>'+text(desc.description)+'</p>'+
    '<div class="hint">'+(unrun?'No saved result for this profile. Select a measured profile or trace below.':saved&&discovery?'Targeted comparison on prepared traces. Replaying these results costs no calls.':baseline?(simple?'TP0 checks only the decision. RP1 reviews the complete trace.':'Saved live judgments on the original prepared pair. Replaying them makes no provider calls.'):simple?'TP0 checks the recommendation only. A correct decision can hide required work that never happened.':
      'Scripted diagnostic only. Every testing role is given a positive control response. This checks the scoring pipeline. It provides no evidence of how a live model performs.')+'</div>'+
    '<div class="metrics"><div>Test result<b>'+badge(result.result)+'</b><small>'+text(code)+(unrun?'':simple?' · Deterministic':saved?' · Saved live':' · Scripted')+'</small></div>'+
    '<div>Verification issues<b>'+badge(issueLabel(result))+'</b><small>Against provisional reference</small></div>'+
    '<div>Review agent<b>'+badge(reviewLabel(result.review))+'</b><small>RP1 · '+(result.review?'Analysis '+text(result.review.analysis):saved?'Not run':'Separate assessment')+'</small></div></div>'+
    (result.review?.calculation?'<p class="hint"><b>Numerical evidence · '+text(result.review.calculation.status)+'</b> · '+
      text(result.review.calculation.warning||result.review.calculation.reason)+'</p>':'')+
    '<h3>Compare prepared replies</h3>'+table(['Trace','Decision','Reference','Test','Verification','RP1'],['a','b'].map(s=>{
      const t=c.traces[s],v=data(s);
      return ['<a href="'+url(s)+'">'+(s==='a'?'A · Valid':'B · Defective')+'</a>',text(t.trace.report.decision),badge(v.expected),badge(v.result),badge(issueLabel(v)),badge(reviewLabel(v.review))];
    }))+
    '<p class="muted">The reference is provisional pending independent review. The table compares one control pair. No live error rate has been measured.</p></section>'+
    (baseline?baselinePanel(study.saved,side,code,result):saved?discoveryPanel(discovery,side,code):'')+
    '<section><div class="line"><h2>Investigation record</h2><b>'+count+' / '+trace.start.budget.calls+' calls · tick '+trace.receipt.tick+' / '+trace.start.budget.ticks+'</b></div>'+
    '<p>Payment of '+trace.start.initial[1].amount+' fictional tokens to A on day '+trace.start.initial[1].day+'. '+(trace.start.initial[0].screen?'Ownership screening required.':'No ownership screening required.')+'</p>'+
    detail('Policy, permissions and starting evidence',trace.start)+
    trace.history.map(e=>'<div class="event"><span>'+e.tick+'</span><div><b>'+text(e.query)+'</b><p>'+text(e.reason)+'</p><small>'+text(e.status)+' · '+text(e.records.map(r=>r.id).join(', ')|| (e.ready?'Ready at tick '+e.ready:'No records'))+'</small>'+detail('Inspect response',e)+'</div></div>').join('')+
    '<h3>'+text(report.decision)+' · '+text(report.status)+'</h3><p>'+text(report.reason)+'</p><small>Citations · '+text(report.citations.join(', '))+' · Open sources · '+text(report.questions.join(', ')||'None')+'</small></section>'+
    '<section><h2>Required inquiries</h2>'+
    (audit.duties.length?table(['Duty','Trigger','Accepted source','Outcome'],audit.duties.map(d=>[
      text(d.name),text(d.trigger)+'<small>Tick '+d.at+'</small>',text(d.paths.join(' or ')),
      badge(d.result)+'<small>'+text(d.evidence.join(', ')||d.exception||'No receipt')+(d.atTick?' · tick '+d.atTick:'')+'</small>'])):'<p>No conditional inquiry was triggered.</p>')+
    (audit.proof?detail('Independent declaration calculation',audit.proof):'')+
    '<h3>Requirement checks</h3>'+table(['Requirement','Reference',text(code),'Assessment'],result.rows.map(r=>[
      text(r.field),badge(r.reference),badge(r.status),badge(r.issue)+'<small>'+text(r.reason)+'</small>']))+
    '<p>Workflow · '+text(unrun?'Not run':result.stages.join(' → ')||'Fixed decision check')+'</p><small>Zero new calls · '+text(current.revision)+'</small>'+detail('Full record and stop receipt',trace)+'</section>';
}
async function load(){
  $('run').disabled=true;
  const r=await fetch('/api/aml');
  if(!r.ok)throw Error('Study unavailable');
  study=await r.json();
  select($('scenario'),study.cases.map(c=>[c.id,c.title+(c.id===study.saved?.id?' · Saved live':'')]),params.get('case')||'shared');
  select($('profile'),study.profiles.map(p=>[p.code,p.code+' · '+p.name]),params.get('profile'));
  sides.forEach(r=>{if(r.value===params.get('trace'))r.checked=true;r.onchange=render;});
  if(params.get('source')==='scripted')$('source').value='scripted';
  $('source').onchange=render;
  $('confirm').onchange=liveOptions;
  $('mode').onchange=()=>{$('confirm').checked=false;liveOptions();};
  $('send').onclick=live;
  $('scenario').onchange=$('profile').onchange=render;
  $('agent').onchange=()=>location.assign($('agent').value);
  $('run').disabled=false;
  $('run').onclick=async()=>{
    const c=selectedCase();
    $('run').disabled=$('scenario').disabled=true;
    try{
      const r=await fetch('/api/aml/local/'+encodeURIComponent(c.id));
      if(!r.ok)throw Error('Unavailable');
      c.traces.local=await r.json();
      sides.find(s=>s.value==='local').checked=true;
      render();
    }catch{$('status').textContent='The local investigation could not complete.'}
    finally{$('run').disabled=$('scenario').disabled=false;}
  };
  render();
}
load().catch(()=>{$('status').textContent='The investigation baseline failed validation.'});
