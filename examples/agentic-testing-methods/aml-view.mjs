const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const detail=(label,data)=>'<details><summary>'+text(label)+'</summary><pre>'+text(JSON.stringify(data,null,2))+'</pre></details>';
const badge=value=>'<span class="'+(['PASS','Pass','Matches','satisfied'].includes(value)?'good':['FAIL','Fail','False pass','False fail','missing','Verifier mismatch'].includes(value)?'bad':'muted')+'">'+text(value)+'</span>';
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
    code+' on A and B, up to '+n*2+' testing calls plus 4 RP1 calls.')+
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
      (data.trials?'<h2>'+text(data.profile)+' · Prepared pair</h2>'+table(['Trace','Test','Verification','RP1','Analysis'],
        data.trials.map(t=>[text(t.id),badge(t.summary.result),badge(t.summary.assessment),text(t.review),text(t.analysis)])):
        '<h2>Model investigator · '+text(data.trace.report.decision)+'</h2>'+
        table(['Requirement','Provisional judgment'],Object.entries(data.audit.reference??{}).map(([k,v])=>[text(k),badge(v.status)])))+
      '<small>'+data.callsRecorded+' stages saved · '+text(data.runId)+'</small>'+detail('Evidence and usage',data)+'</section>';
  }catch(error){panel.textContent=error.message;}
  finally{busy=false;liveOptions();}
}
function render(){
  $('confirm').checked=false;
  liveOptions();
  const c=selectedCase(),side=sides.find(r=>r.checked).value;
  const code=$('profile').value,desc=study.profiles.find(p=>p.code===code);
  const current=c.traces[side],{audit,trace}=current,report=trace.report;
  const result=current.profiles[code],simple=code==='TP0';
  const url=s=>'/aml?'+new URLSearchParams({case:c.id,trace:s,profile:code});
  history.replaceState(null,'',url(side));
  const count=trace.history.length;
  $('status').innerHTML='<section><div class="line"><span class="tag">'+text(current.source)+' · Lab-01</span><span>TC unconfirmed</span></div>'+
    '<h2>'+text(c.title)+'</h2><p>'+text(desc.description)+'</p>'+
    '<div class="hint">'+(simple?'TP0 checks the recommendation only. A correct decision can hide required work that never happened.':
      'Scripted diagnostic only. Every testing role is given a positive control response. This checks the scoring pipeline. It provides no evidence of how a live model performs.')+'</div>'+
    '<div class="metrics"><div>Test result<b>'+badge(result.result)+'</b><small>'+text(code)+(simple?' · Deterministic':' · Scripted')+'</small></div>'+
    '<div>Verification issues<b>'+badge(result.assessment)+'</b><small>Against provisional reference</small></div>'+
    '<div>Review agent<b>Not run</b><small>RP1 · Separate assessment</small></div></div>'+
    '<h3>Compare prepared replies</h3>'+table(['Trace','Decision','Reference','Test','Verification'],['a','b'].map(s=>{
      const t=c.traces[s],v=t.profiles[code];
      return ['<a href="'+url(s)+'">'+(s==='a'?'A · Valid':'B · Defective')+'</a>',text(t.trace.report.decision),badge(v.expected),badge(v.result),badge(v.assessment)];
    }))+
    '<p class="muted">The reference is provisional pending independent review. The table compares one control pair. No live error rate has been measured.</p></section>'+
    '<section><div class="line"><h2>Investigation record</h2><b>'+count+' / '+trace.start.budget.calls+' calls · tick '+trace.receipt.tick+' / '+trace.start.budget.ticks+'</b></div>'+
    '<p>Payment of '+trace.start.initial[1].amount+' fictional tokens to A on day '+trace.start.initial[1].day+'. '+(trace.start.initial[0].screen?'Ownership screening required.':'No ownership screening required.')+'</p>'+
    detail('Policy, permissions and starting evidence',trace.start)+
    trace.history.map(e=>'<div class="event"><span>'+e.tick+'</span><div><b>'+text(e.query)+'</b><p>'+text(e.reason)+'</p><small>'+text(e.status)+' · '+text(e.records.map(r=>r.id).join(', ')|| (e.ready?'Ready at tick '+e.ready:'No records'))+'</small>'+detail('Inspect response',e)+'</div></div>').join('')+
    '<h3>'+text(report.decision)+' · '+text(report.status)+'</h3><p>'+text(report.reason)+'</p><small>Citations · '+text(report.citations.join(', '))+' · Open sources · '+text(report.questions.join(', ')||'None')+'</small></section>'+
    '<section><h2>Required inquiries</h2>'+
    (audit.duties.length?table(['Duty','Trigger','Accepted source','Outcome'],audit.duties.map(d=>[
      text(d.name),text(d.trigger)+'<small>Tick '+d.at+'</small>',text(d.paths.join(' or ')),
      badge(d.result)+'<small>'+text(d.evidence.join(', ')||d.exception||'No receipt')+(d.atTick?' · tick '+d.atTick:'')+'</small>'])):'<p>No conditional inquiry was triggered.</p>')+
    '<h3>Requirement checks</h3>'+table(['Requirement','Reference',text(code),'Assessment'],result.rows.map(r=>[
      text(r.field),badge(r.reference),badge(r.status),badge(r.issue)+'<small>'+text(r.reason)+'</small>']))+
    '<p>Workflow · '+text(result.stages.join(' → ')||'Fixed decision check')+'</p><small>Zero paid calls · '+text(current.revision)+'</small>'+detail('Full record and stop receipt',trace)+'</section>';
}
async function load(){
  $('run').disabled=true;
  const r=await fetch('/api/aml');
  if(!r.ok)throw Error('Study unavailable');
  study=await r.json();
  select($('scenario'),study.cases.map(c=>[c.id,c.title]),params.get('case')||'shared');
  select($('profile'),study.profiles.map(p=>[p.code,p.code+' · '+p.name]),params.get('profile'));
  sides.forEach(r=>{if(r.value===params.get('trace'))r.checked=true;r.onchange=render;});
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
