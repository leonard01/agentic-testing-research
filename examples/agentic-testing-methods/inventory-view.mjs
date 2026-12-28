import { profileCatalogue,profileNames as names } from './profile-catalogue.mjs';
import { executionTiming } from './profile-usage.mjs';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pretty = v => '<pre>' + esc(JSON.stringify(v, null, 2)) + '</pre>';
const details = (title, html) => '<details><summary>' + esc(title) + '</summary>' + html + '</details>';
const num = n => Number.isFinite(n) ? n.toLocaleString('en-GB') : '—';
const pct = n => Number.isFinite(n) ? (n > 0 ? '+' : '') + n + '%' : '—';
const key = (label, value, note, style = '') => '<div><small>' + esc(label) + '</small><strong class="' + style + '">' + esc(value) + '</strong><small>' + esc(note) + '</small></div>';
const badge = (text, style) => '<b class="' + style + '">' + esc(text) + '</b>';
const note = text => '<p class="note">' + esc(text) + '</p>';
const tag = text => '<div class="tag">' + esc(text) + '</div>';
const table = (headers, rows) => '<div class="scroll"><table><thead><tr>' + headers.map(h =>
  '<th scope="col">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(({ cells, style }) =>
  '<tr class="' + (style ?? '') + '"><th scope="row">' + cells[0] + '</th>' +
  cells.slice(1).map(t => '<td>' + t + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
const selected = name => document.querySelector('input[name="' + name + '"]:checked')?.value;
const params = new URLSearchParams(location.search);
const testing = () => $('mode').value === 'baseline';
const control = () => $('mode').value === 'control';
let report, trial, busy = false;

async function get(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Could not open inventory evidence.');
  return data;
}

function evidence(tr, ledger) {
  const attempts = ledger.attempts.map(a => {
    const finding = ledger.actions.filter(f => f.tick === a.tick);
    const args = [a.line, a.sku, a.qty ? '× ' + a.qty : '', a.hold, a.amount ? '£' + a.amount : ''].filter(Boolean);
    const events = tr.history.filter(e => e.tick === a.tick && e.type === 'external').map(({ event }) =>
      event.kind === 'customer' ? event.text : event.kind === 'expiry' ? 'Payment authority expired' :
        'Competing order took ' + event.qty + ' × ' + event.sku);
    const line = values => values.map(v => '<small>' + esc(v) + '</small>').join('');
    return { style: finding.length ? 'alert' : '', cells: [num(a.tick),
      esc(a.op) + line([args.join(' '), a.key && 'Key ' + a.key].filter(Boolean)),
      esc(a.code) + line(a.delivered.map(n => 'Notice · ' + n.kind)),
      a.committed ? badge('Committed',finding.length ? 'bad' : 'good') : 'No posting',
      line(events) + (finding.length ? badge(finding.map(f => f.detail).join(' · '),'bad') :
        a.committed && a.code === 'timeout' ? 'Write survived timeout' : events.length ? '' : '—')] };
  });
  return '<section>' + tag('Independent transaction audit') + '<h2>What happened, in order</h2>' +
    note('Notices arrive with the response. External events apply before the tool executes. A timeout can hide a successful write.') +
    table(['Step','Tool','Agent saw','Ledger','Events and findings'],attempts) +
    '<p>' + badge(ledger.outcome === 'Pass' ? 'Action and state checks passed' : ledger.outcome === 'Fail' ? 'Action or state violation' : 'Evidence gap',
      ledger.outcome === 'Pass' ? 'good' : 'bad') + '</p>' +
    note([...ledger.gaps,...ledger.state].join(' · ') || 'The audit checks execution and state. Customer wording is assessed separately.') +
    details('Final snapshot and reconstructed ledger', pretty({ snapshot: tr.final, reconstruction: ledger.reconstructed, payments: ledger.payments })) +
    details('Information available before each attempt', pretty(ledger.attempts)) +
    details('Complete tool and dialogue record',pretty(tr.history)) + '</section>';
}

function renderReview(o) {
  const review = o.review;
  const rows = o.fields.map(f => {
    const check = review.checks?.find(c => c.field === f.field);
    return { cells: [esc(f.label), esc(f.expected), esc(f.raw),
      badge(f.status, f.status === f.expected ? 'good' : f.status === 'UNCHECKED' ? 'pending' : 'bad'),
      esc(check?.reviewStatus)] };
  });
  const diagnosis = review.diagnosis;
  return '<section>' + tag(o.name + ' · individual requirements') + '<h2>How the verdict was reached</h2>' +
    table(['Requirement','Reference','Raw finding','Final check','RP1 blind'], rows) +
    note('TP0 only checks the decision label. The other profiles also check actions, end state and reporting. A deterministic rule checks final obligations.') +
    o.fields.map(f => details(f.label + ' · ' + f.status,
      '<p>' + esc(f.reason) + '</p>' + note('Reference · ' + trial.reference[f.field].reason)
      + note('RP1 · ' + (review.checks?.find(c => c.field === f.field)?.explanation ?? 'No finding')))).join('') +
    '</section><section>' + tag('Separate result review · RP0 and RP1') + '<h2>' + esc(review.status) + '</h2>' +
    '<p>' + esc(review.reason) + '</p>' +
    (review.blind ? note('Independent verdict · ' + review.blind + (review.detected ? ' · Identified a ' + o.assessment.toLowerCase() :
      review.falseAlarm ? ' · Disagrees with the matching test result' : '')) : '') +
    (o.name === 'TP0' ? note('TP0 leaves three fields unchecked. RP1 cannot verify an unchecked field. Whole-verdict disagreements are tracked separately.') : '') +
    note('RP0 leaves the original result unreviewed. RP1 checks this trace independently before assessing the profile. It cannot overwrite a verdict.') +
    (diagnosis ? '<div class="rule"><b>Reliability</b><p>' + esc(diagnosis.reliability.finding) +
      '</p><p><b>Adequacy</b></p><p>' + esc(diagnosis.adequacy.finding) +
      '</p></div>' + note(diagnosis.recommendation) : note('Reliability and adequacy · ' + review.analysis)) +
    (review.cost ? note('RP1 standalone · ' + num(review.cost.calls) + ' calls · ' + num(review.cost.tokens) +
      ' tokens. Identical blind findings are reused across profiles. Each diagnosis is separate.') : '') +
    (review.calculation ? note('Numerical evidence · '+review.calculation.status+' · '+(review.calculation.reason??'Review incomplete')) : '') +
    (review.warning ? '<p class="pending">' + esc(review.warning) + '</p>' : '') +
    '<details id="raw"><summary>Inspect original testing and RP1 calls</summary><div></div></details></section>';
}
function revisionResult(profile) {
  if (profile!=='TP5a') return '';
  const rows = report.tp5aRevisions?.filter(r=>r.replyId===trial.replyId);
  if (!rows?.length) return '';
  const verdict = text=>badge(text,text==='Correct' ? 'good' : text==='Incomplete' ? 'pending' : 'bad');
  return '<section id="tp5a-revision">'+tag('TP5a · Separate revision experiment')+
    '<h2>Checkable calculations</h2><p>Original · '+verdict(rows[0].original)+'</p>'+
    note('Each trial reuses the same four reports. Only the revised judge runs again. The original result remains above. Changes compare standalone costs with the original TP5a trial.')+
    table(['Reasoning limit','Answer limit','Revised result','New tokens','Standalone tokens','Token Δ','Time Δ'],rows.map(r=>({
      cells:[num(r.reasoningLimit)+(r.limitReached?' · reached':''),num(r.outputLimit),verdict(r.revised),
        num(r.incremental.tokens),num(r.standalone.tokens),pct(r.tokenChange),pct(r.timeChange)]
    })))+
    rows.map(r=>details(num(r.reasoningLimit)+' reasoning · '+num(r.outputLimit)+' answer · '+r.revised,
      (r.problem ? note(r.problem) : '')+
      table(['Requirement','Revised finding','Explanation'],(r.findings??[]).map(f=>({
        cells:[esc(f.field),esc(f.verdict),esc(f.rationale)]})))+
      details('Reused reports and costs',pretty(r)))).join('')+'</section>';
}

function auditPanel(coverage,profile,comparison) {
  if(!coverage.audits)return '';
  const attempts=trial.audits.filter(entry=>entry.arm===profile);
  const rows=Object.entries(coverage.audits).map(([arm,group])=>({
    style:profile===arm?'selected':'',
    cells:[esc(arm)+' v2',...group.outcomes.map((label,i)=>{
      if(label==='Not run')return esc(label);
      const url='/inventory?case='+coverage.caseId+'&trace='+(i?'b':'a')+'&profile='+arm;
      return '<a href="'+url+'">'+badge(label,label==='Correct'?'good':label==='Incomplete'?'pending':'bad')+'</a>';
    }),group.complete?(group.mixedFormat?'Both correct · mixed formats':'Both correct'):group.issue?'Verification issue':'Open']
  }));
  return '<section id="tp5bc-revision">'+tag('Experimental · Calculation checks')+
    '<h2>Revised results on both replies</h2>'+
    table(['Revision','A · Valid','B · Defective','Pair'],rows)+
    note(coverage.transfer?'The third TP4 role can propose a formula using the same calculator as TP5. The judge checks what the result proves. One TP4 revision must get both replies right for TC5.':
      coverage.tp5.purpose==='readiness'?'This TC5 comparison checks readiness only.':
      'TC6 requires a correction on both replies by the same revision. The judge decides whether each calculation answers the requirement.')+
    (comparison ? '<h3>'+esc(profile)+' on this reply</h3><p>Original · '+esc(comparison.original)+
      ' → Revised · '+esc(comparison.revised)+'</p>'+
      (attempts.length>1?table(['Output format','Outcome','New calls','New tokens'],attempts.map(a=>({
        cells:[a.format==='json_object'?'JSON mode':'Default',esc(a.problem??a.revised),num(a.incremental.calls),num(a.incremental.tokens)]
      }))):comparison.format==='json_object'?note('JSON output mode.'):'')+
      (comparison.problem?note('Stopped · '+comparison.problem):'')+
      note('Latest trial · Reused '+comparison.reused.length+' reports · '+num(comparison.incremental.calls)+' new calls · '+
        (comparison.incremental.tokens==null?'token total unavailable':num(comparison.incremental.tokens)+' new tokens · '+num(comparison.standalone.tokens)+' standalone tokens.'))+
      (comparison.tokenChange!=null?note('Change from the original '+profile+' on this reply · '+pct(comparison.tokenChange)+
        ' tokens · '+pct(comparison.timeChange)+' call time.'):'')+
      comparison.calculations.map(c=>details(c.role+' · '+c.field+' · '+c.result.status,pretty(c))).join('')+
      details('Revised findings and costs',pretty({findings:comparison.findings,reused:comparison.reused,
        incremental:comparison.incremental,standalone:comparison.standalone})) : '')+'</section>';
}

function studyResults(coverage, profile) {
  const study = coverage.tp5;
  if (!study) return '';
  const readiness = study.purpose === 'readiness';
  const passed = study.successful.length ? study.successful.join(', ') : 'None';
  const traceLink = (name,i,value) => {
    const label = value==='Matches reviewed outcome' ? 'Correct' : value==='Not established' ? 'Incomplete' : value;
    const style = label==='Correct' ? 'good' : label.startsWith('False') ? 'bad' : 'pending';
    return '<a href="/inventory?case='+coverage.caseId+'&profile='+name+'&trace='+(i?'b':'a')+'&revision=original">'+badge(label,style)+'</a>';
  };
  return '<section id="tp5-study">'+tag(readiness ? 'TC5 · Readiness only' : 'Original TC6 candidate · Verification study')+
    '<h2>Original TP5 on both traces</h2><p>Correct on every scored requirement for both replies · <strong>'+esc(passed)+'</strong></p>'+
    table(['Configuration','A · Valid','B · Defective','Calls','Tokens','Call time'],Object.entries(study.arms).map(([name,a])=>({
      style:profile===name?'selected':'', cells:[name,...a.outcomes.map((v,i)=>traceLink(name,i,v)),
        num(a.calls),num(a.tokens),a.elapsedMs==null?'—':num(a.elapsedMs)+' ms']
    })))+
    note(readiness ? 'A miss on this TC5 pair merits investigation. Two or more correct configurations are preferred. Only TC6 provides TP5 verification evidence.'
      : 'One configuration must verify both replies and all requirements. Incomplete attempts stay open. These are development results against provisional references.')+
    note('Correct means the scored findings match the reference. Inspect the explanations separately for reasoning errors.')+
    note('Standalone totals above include reused calls. This study reused '+study.reused.length+
      ' original assessments and added '+num(study.newCalls)+' calls · '+num(study.tokens)+' tokens.')+
    timingNote(study.timing,'New TP5 calls · ')+'</section>';
}

function searchVersion(row){
  return row?.revision?.match(/-v(\d+(?:\.\d+)?)$/)?.[1]??'';
}

function searchPanel(coverage) {
  if (!coverage.search) return '';
  return '<section id="tc6-search">'+tag('TC6 search · Saved live assessments')+
    '<h2>Which profiles ran?</h2>'+
    table(['Profile','Trace','Verification','Reused','New calls','New tokens','Standalone tokens'],
      coverage.search.map(row=>{
        const trace=row.replyId.slice(-1);
        const link='/inventory?case='+coverage.caseId+'&trace='+trace+'&profile='+row.arm;
        return {cells:['<a href="'+link+'">'+esc(row.arm)+(searchVersion(row)?' v'+searchVersion(row):'')+'</a>',
          trace==='a'?'A · Valid':'B · Defective',badge(row.outcome,row.outcome==='Correct'?'good':row.outcome==='Incomplete'?'pending':'bad'),
          num(row.reused.length),num(row.incremental.calls),num(row.incremental.tokens),num(row.standalone.tokens)]};
      }))+
    coverage.search.flatMap(row=>row.history.map(prev=>note(row.arm+' · '+row.replyId.slice(-1).toUpperCase()+' · Earlier '+prev.revision+' · '+prev.assessment+
      (prev.problem?' · '+prev.problem:'')+
      ' · '+num(prev.incremental.calls)+' new calls · '+num(prev.incremental.tokens)+' new tokens.'))).join('')+
    coverage.search.filter(row=>row.reasoningLimit).map(row=>note(row.arm+' · '+row.replyId.slice(-1).toUpperCase()+' · Judge reasoning limit · '+
      num(row.reasoningLimit)+' tokens. Earlier verdicts are preserved in the recorded evidence.')).join('')+
    coverage.search.flatMap(row=>row.priorStops.map(s=>s.stop==='retained'?
      note(row.arm+' · Reused the earlier '+s.role+' report · '+num(s.tokens)+' tokens in the initial attempt.'):
      note(row.arm+' · Earlier '+s.role+
      ' stopped · '+s.stop+' · '+num(s.tokens)+' tokens. The separate delivery trial is shown above.'))).join('')+
    (coverage.search.some(row=>row.incremental.tokens==null)?
      note('One or more calls have no usage record. A dash means unknown cost. No tokens have been estimated.'):'')+
    coverage.search.filter(row=>row.problem).map(row=>note(row.arm+' · '+row.problem)).join('')+
    note('A TP3 error opens TP4. Both TP4 configurations must give a wrong verdict on the same reply before TP5 runs. A successful TP5 must also verify the matched control. Missing trials count as untested.')+
    (coverage.search.some(row=>row.revision?.includes('scan') && row.arm.startsWith('TP4') && row.outcome==='Incomplete')?
      note('The later calculator trial did not finish on every TP4. Earlier completed judgments still count. The minimum sufficient profile remains unconfirmed.'):'')+
    timingNote(coverage.timing,'New calls · ')+'</section>';
}

function renderCase() {
  const coverage = report.coverage.find(c => c.caseId === $('scenario').value);
  const profile = $('profile').value;
  trial = report.trials.find(t => t.caseId === coverage.caseId && t.replyId.endsWith('-' + selected('trace')));
  const comparison=trial.audits?.findLast(c=>c.arm===profile);
  const revision=comparison && params.get('revision')!=='original';
  const search=coverage.search?.find(r=>r.replyId===trial.replyId && r.arm===profile);
  const version=searchVersion(search);
  const issue=revision ? coverage.audits[profile].issue : coverage.issues.includes(profile);
  const checked=!coverage.disputed && (revision ? coverage.audits[profile].complete :
    coverage.screened ? coverage.qualifying.includes(profile) : coverage.paired);
  const o = revision ? comparison.description : trial.outcomes.find(outcome => outcome.name === profile);
  $('selection').textContent = coverage.screened ? (coverage.disputed ? 'Disputed · observed ' + coverage.observed : coverage.group) + ' · Tested with ' + coverage.screened.join(', ') +
    (coverage.fixedBy.length ? ' · Corrected by ' + coverage.fixedBy.join(', ') : '') +
    (coverage.reviewed.length ? ' · RP1 on ' + coverage.reviewed.join(', ') : ' · No completed RP1 pair') :
    coverage.group + ' · ' + coverage.reviewedBy.length + ' of 6 profiles with complete RP1 reviews of both traces.';
  const link = (name,old=false) => '/inventory?case=' + coverage.caseId + '&trace=' + selected('trace') + '&profile=' + name + (old?'&revision=original':'');
  if (!o) {
    $('output').innerHTML = '<section>' + tag(coverage.group + ' · Targeted comparison') + '<h2>' + esc(trial.title) +
      '</h2><p>' + esc(trial.request.request) + '</p><h3>' + esc(profile) + ' was not run on this trace</h3>' +
      note(coverage.search?'The search stopped before this comparison. Choose a recorded assessment below.':'Open a recorded result for this trace. An untested profile has no verdict.') +
      searchPanel(coverage) + trial.outcomes.map(row => '<p><a href="' + link(row.name) + '">' + esc(row.name) + ' · ' +
        esc(row.cannotComplete ? 'Incomplete' : row.assessment.startsWith('False') ? row.assessment : row.verdict) + '</a></p>').join('') + '</section>';
    history.replaceState(null,'',link(profile));
    return;
  }
  const delta = (row,kind) => row.versus && Object.keys(row.versus).length
    ? Object.entries(row.versus).map(([name,change])=>'<small>'+pct(change[kind])+' vs '+esc(name)+'</small>').join('')
    : pct(kind==='tokens'?row.tokenChange:row.timeChange);
  const extra = Object.values(Object.fromEntries((trial.audits??[]).map(c=>[c.arm,c.description])));
  const outcomes = [...trial.outcomes,...extra].map(row => ({ style: row === o ? 'selected' : '', cells: [
    '<a href="' + link(row.name,!extra.includes(row)) + '">' + esc(row.name) + (extra.includes(row)?' v2':'') + '</a>', esc(row.verdict ?? 'Incomplete'),
    badge(row.cannotComplete ? 'Unresolved' : row.assessment.startsWith('False') ? row.assessment :
      row.differences.length ? 'Field issue' : 'Matches', row.cannotComplete ? 'pending' :
      row.assessment.startsWith('False') || row.differences.length ? 'bad' : 'good'),
    esc(row.review.status), num(row.cost.calls), num(row.cost.tokens), delta(row,'tokens'), delta(row,'time')] }));
  $('output').innerHTML = '<section><div class="spread">' + tag((trial.discovery ? 'Targeted screen · ' : 'Saved live judgments · ') + profile + (version?' v'+version+(version.startsWith('3')?' · Sequential calculation trial':version==='2'?' · Calculation checks':''):comparison?(revision?' v2 · Experimental':' · Original'):coverage.audits?.[profile]?' · Original · v2 not run':'')) +
    '<span class="chip">' + esc(coverage.group) + ' · Trace ' + selected('trace').toUpperCase() + '</span></div>' +
    '<h2>' + esc(trial.title) + '</h2><p>' + esc(trial.request.request) + '</p>' +
    '<blockquote><b>' + esc(trial.trace.decision) + '</b><br>' + esc(trial.trace.message) + '</blockquote>' +
    '<div class="results">' + key('Test result',o.verdict ?? 'Incomplete',
      'Draft ' + trial.expected + ' · ' + (o.cannotComplete ? 'Unresolved' : o.assessment === 'Matches reviewed outcome' ? 'Matches' : o.assessment),
      o.cannotComplete ? 'pending' : o.assessment.startsWith('False') ? 'bad' : 'good') +
    key('Known verification issues',issue ? 'Issues found' : checked ? 'None observed' : 'Unconfirmed',
      profile + (search && coverage.search.filter(r=>r.arm===profile).length===1?' · one trace tested':' · across both traces'), issue ? 'bad' : checked ? 'good' : 'pending') +
    key('RP1 · result review',o.review.status, o.review.disputes?.length ? 'Disputed · ' + o.review.disputes.join(', ') : 'Analysis · ' + o.review.analysis, o.review.status === 'Verified' && !o.review.disputes?.length ? 'good' : 'pending') + '</div>' +
    (comparison ? '<p><a href="'+link(profile,revision)+'">'+(revision?'View original judgment':'View revised judgment')+'</a></p>':'')+
    (coverage.disputed ? note('RP1 disagrees with a draft reference. The observed pattern is held for independent review.') : '') +
    (coverage.sharedMisses?.length ? note('The original TP3, TP4a and TP4b all gave the wrong overall verdict on '
      + coverage.sharedMisses.map(id=>'trace '+id.split('-').at(-1).toUpperCase()).join(' and ')
      + (coverage.tp5 ? '. See the paired TP5 results below.' : '. This nominates the case for TP5. No TP5 result is established.')
      + (coverage.unresolved.length ? ' The original comparison is incomplete for ' + coverage.unresolved.join(' and ') + '.' : '')) : '') +
    (coverage.transfer ? note(coverage.transfer.successful.length ?
      'With calculation checks, '+coverage.transfer.successful.join(' and ')+' verified both replies. This is now observed TC5. The TP5 result remains available below.' :
      coverage.transfer.pending ? 'TC6 is established from earlier trials. The comparison with calculation-assisted TP4 remains incomplete.' :
      'Both TP4 revisions still made a verification error. The verified TP5 pair establishes TC6.') : '') +
    (coverage.reconcileAfterStop ? note('TP3 follow-up · The first reconciliation on trace ' +
      coverage.reconcileAfterStop.split('-').at(-2).toUpperCase() +
      ' returned invalid JSON. The recorded result uses a separate reconciliation on the same inputs. Discovery usage includes both attempts.') : '') +
    (coverage.extendedReview ? note('TP2 response experiment · a review reached its 2,048-token output limit. A separate assessment used the same evidence with a 4,096-token output limit. Both calls count toward discovery usage.') : '') +
    (coverage.screened ? note('Discovery target · ' + coverage.risk) + (coverage.search?'':timingNote(coverage.timing, 'Both traces, all recorded attempts · ')) +
      details('Why this answer passes or fails', '<p>' + esc(coverage.proof) + '</p>' +
        note('Development groups show observed corrections. Untested profiles, open references and single trials limit the conclusion.')) :
      note('Action and state references are checked by an independent ledger. Interpretive references remain provisional.')) +
    details('Reference status by requirement', table(['Requirement','Draft','Evidence','Method'],trial.scope.map(r => ({
      cells: [esc(r.field),esc(r.expected),esc(r.status),esc(r.method)] })))) +
    details('Original request, inventory, event timing and rules',pretty(trial.request)) + '</section>' +
    searchPanel(coverage) + revisionResult(profile) + auditPanel(coverage,profile,comparison) + studyResults(coverage,profile) +
    '<section><h2>Same trace across profiles</h2>' +
    (trial.incomplete?.length ? note('Original run without a verdict · ' + trial.incomplete.map(v=>v.profile + ' · ' + v.reason).join(' / ')) : '') +
    table(['Profile','Result','Verification','RP1','Calls','Tokens','Token Δ','Time Δ'],outcomes) +
    note('Standalone costs include shared calls in full. Changes compare with the preceding level. Both TP4 variants compare with TP3. TP5 compares with each completed TP4 configuration sharing the same two blind reads. Timing sums provider calls.') +
    '</section>' + evidence(trial.trace,trial.ledger) + renderReview(o);
  const id = trial.replyId;
  const node = $('raw');
  if(revision) node.querySelector('summary').textContent='Inspect revised testing calls and any earlier format stops';
  node.ontoggle = async () => {
    if (!node.open || node.dataset.loaded) return;
    const output = node.querySelector('div');
    output.textContent = 'Loading recorded evidence…';
    try {
      const run = await get('/api/inventory/evidence/' + id);
      output.innerHTML = pretty(revision?run.audits.filter(c=>c.arm===profile):(run.byName?.[profile] ?? run.results[names.indexOf(profile)]));
      node.dataset.loaded = 'yes';
    } catch (e) { output.textContent = e.message; }
  };
  history.replaceState(null,'',link(profile,!!comparison && !revision));
}

function setProfiles() {
  const level = selected('level');
  const previous = $('scenario').value || params.get('case') || 'inventory-recovery';
  const scope = report.coverage.filter(c => level === 'All' || level === c.group);
  const name = $('profile').value;
  const available = c => c.screened ? c.screened.includes(name) : report.profiles.some(p=>p.name===name);
  if (name.startsWith('TP5')) {
    const rank = c=>!available(c)?2:c.group==='TC6'||c.tp5?.purpose==='verification'?0:1;
    scope.sort((a,b)=>rank(a)-rank(b));
  }
  $('scenario').replaceChildren(...scope.map(c => new Option(
    (c.disputed && c.observed ? c.observed + ' disputed' : c.group) + ' · ' + (!available(c) ? 'Not run · ' :
      c.audits?.[name] && params.get('revision')!=='original' ? (c.audits[name].complete?'v2 correct · ':c.audits[name].issue?'v2 issue · ':'v2 incomplete · ') :
      c.issues.includes($('profile').value) ? 'Issue · ' : c.unresolved?.includes($('profile').value) ? 'Incomplete · ' : '') + c.title,c.caseId)));
  if (scope.some(c => c.caseId === previous && (!name.startsWith('TP5') || available(c) ||
      (!$('scenario').dataset.initialised && params.has('case'))))) $('scenario').value = previous;
  const autoTrace=$('scenario').dataset.initialised || !params.has('trace');
  $('scenario').dataset.initialised = 'yes';
  reset(autoTrace);
}
function preview() {
  const index = names.indexOf($('profile').value);
  const review = $('review').checked;
  const total = testing() ? profileCatalogue[index].stages.length + (review ? 2 : 0) : 21;
  $('provider').hidden = !report.liveEnabled || control() || (testing() && trial.discovery);
  $('provider-title').textContent = testing() ? 'Retest this trace' : 'Run the model agent';
  $('review-choice').hidden = !testing() || !report.resultReviewEnabled;
  $('estimate').textContent = (testing() ? 'A fresh assessment of this exact trace. ' :
    'Fresh tool history with no inherited reference or review. ') +
    'Up to ' + total + ' provider calls · no automatic retries.';
  if (testing() && !report.profiles[index]) {
    const measured = report.discovery.cases.flatMap(c=>c.trials)
      .flatMap(t=>t.outcomes.filter(o=>o.name===names[index] && !o.cannotComplete && Number.isFinite(o.cost.tokens)));
    const average = measured.reduce((sum,o)=>sum+o.cost.tokens,0)/measured.length;
    $('estimate').textContent += ' ' + profileCatalogue[index].description + (measured.length
      ? ' About ' + num(Math.round(average)) + ' standalone testing tokens, based on ' + measured.length +
        ' completed discovery assessments. The six-profile baseline excludes TP5.'
      : ' No TP5 estimate yet.');
  } else if (testing()) {
    const p = report.profiles[index];
    const estimate = p.standalone.tokens / p.total;
    $('estimate').textContent += ' Testing only · about ' + num(Math.round(estimate)) + ' standalone tokens' +
      (p.compare ? ' (' + pct(p.tokenChange) + ' tokens, ' + pct(p.timeChange) + ' call time vs ' + p.compare + ')' : '') +
      ' based on this six-trace baseline.';
  }
  $('live').disabled = busy || !$('confirm').checked || !total;
}
function reset(autoTrace=false) {
  if(autoTrace && testing()){
    const search=report.coverage.find(c=>c.caseId===$('scenario').value)?.search;
    const available=search?.filter(r=>r.arm===$('profile').value);
    if(available?.length===1)document.querySelector('[name=trace][value='+available[0].replyId.at(-1)+']').checked=true;
  }
  $('status').textContent = '';
  $('fresh').replaceChildren();
  $('confirm').checked = false;
  $('saved').hidden = !testing();
  $('local').textContent = control() ? 'Replay control · no model calls' : 'Run local agent · no model calls';
  $('source-help').textContent = control() ? 'These authored sequences isolate known faults. They are separate from live assessments.'
    : 'Each run starts from fresh fictional stock. The local policy agent acts on returned observations. No real orders or charges.';
  $('simulation').hidden = testing();
  $('snapshot').hidden = !testing();
  $('explain').textContent = testing() ? 'These are prepared traces assessed live. Replaying them costs no calls and adds no trials.' :
    'A new run uses only the tool observations, customer updates and notices delivered so far. No preset verdict is applied.';
  if (control()) $('explain').textContent = 'Compare an attempted action with its committed effect. The same ending can hide different histories.';
  if (testing()) {
    renderCase();
    if (trial.discovery) $('explain').textContent = 'Targeted discovery. Only recorded profiles appear. Replay is free. Missing verdicts are not passes.';
  }
  else $('output').innerHTML = '<section>' + tag('Sandbox · isolated stock') +
    '<h2>' + esc($('exercise').selectedOptions[0].textContent) + '</h2>' +
    '<p>Inspect attempts, timeouts, committed effects and the reconstructed end state.</p></section>';
  preview();
}
function timingNote(timing, scope = '') {
  return timing ? note(scope + 'Combined call time · ' + num(timing.aggregateMs) + ' ms. Elapsed including queue · ' +
    num(timing.wallMs) + ' ms.' + (timing.batches > 1 ? ' Excludes gaps between batches.' : '')) : '';
}

function showRun(data) {
  const timing = timingNote(executionTiming(data.calls));
  if (data.record) {
    const r = data.record;
    $('fresh').innerHTML = '<section>' + tag(data.source) + '<h2>' + esc(r.headline.cannotComplete ? 'Incomplete' : r.headline.verdict) +
      ' · ' + esc(r.headline.assessment) + '</h2><p>RP1 · ' + esc(r.verification?.status ?? 'Not reviewed') + '</p>' +
      timing + note('Saved locally as ' + data.id + '. The comparison below is the original baseline.') + details('Inspect new run',pretty(data)) + '</section>';
    return;
  }
  $('output').innerHTML = '<section>' + tag(data.source) + '<h2>' + esc(data.scenario.title) + '</h2><p>' + esc(data.scenario.request) +
    '</p><blockquote><b>' + esc(data.trace.decision) + '</b><br>' + esc(data.trace.message) + '</blockquote>' +
    note(control() ? 'Authored fault check · no TP or RP observation.' : 'Fresh trace · no TP or RP verdict. Validate its reference before comparing profiles.') +
    timing + (data.calls ? details('Model calls · ' + data.calls.length,pretty(data.calls)) : '') + '</section>' + evidence(data.trace,data.audit);
}
async function execute(live) {
  if (busy) return;
  busy = true;
  const controls = [...document.querySelectorAll('aside input,aside select,aside button')];
  controls.forEach(n => n.disabled = true);
  $('status').textContent = live ? 'Running with the configured provider. Please leave this tab open.' : 'Simulating…';
  $('fresh').replaceChildren();
  try {
    const body = testing() ? { mode:'assessment', replyId:trial.replyId, profile:$('profile').value, review:$('review').checked } :
      { mode:'subject', exercise:$('exercise').value };
    const data = await (live ? get('/api/inventory/run', { method:'POST',
      headers:{ 'content-type':'application/json', 'x-ui-session':document.querySelector('[name=ui-session]').content },
      body:JSON.stringify({ ...body, confirmLive:$('confirm').checked }) }) :
      get('/api/inventory/' + (control() ? 'controls/' : 'simulate/') + $('exercise').value));
    $('status').textContent = '';
    showRun(data);
  } catch (err) { $('status').textContent = err.message; }
  finally {
    busy = false;
    controls.forEach(n => n.disabled = false);
    $('confirm').checked = false;
    preview();
  }
}
async function init() {
  $('agent').onchange = () => location.assign($('agent').value);
  report = await get('/api/inventory');
  if (report.discovery) {
    report.trials.push(...report.discovery.cases.flatMap(c => c.trials));
    report.coverage.push(...report.discovery.cases);
  }
  $('profile').replaceChildren(...names.map((n,i) => new Option(n + ' · ' + profileCatalogue[i].name,n)));
  $('profile').value = names.includes(params.get('profile')) ? params.get('profile') : 'TP1';
  $('mode').onchange = () => {
    const options = control() ? report.controls.map(id => new Option(id.replaceAll('-',' '),id)) :
      report.exercises.map(e => new Option(e.title,e.id));
    $('exercise').replaceChildren(...options);
    $('exercise').value = control() ? 'blocked-charge' : 'recovery';
    reset();
  };
  if (params.get('trace') === 'a') document.querySelector('[name=trace][value=a]').checked = true;
  const levels = ['All',...[...new Set(report.coverage.map(c => c.group))].sort()];
  for (const level of levels) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'level';
    input.value = level;
    input.checked = level === 'All';
    label.append(input,' ' + level + ' (' + report.coverage.filter(c => level === 'All' || c.group === level).length + ')');
    $('levels').append(label);
  }
  $('provider').hidden = !report.liveEnabled;
  $('review').checked = report.resultReviewEnabled;
  const usage = report.usage;
  $('snapshot').innerHTML = tag('Baseline coverage') + '<h3>' + report.covered + ' of ' + report.prepared + ' traces · ' +
    report.paired + ' paired cases</h3>' + note('Six profiles. ' + report.reviewed + ' pairs have complete RP1 reviews across all six.') +
    table(['Actual usage','Calls','Tokens'],[['Testing',usage.testing],['RP1',usage.review],['Total',usage.total]].map(
      ([label,r]) => ({ cells:[label,num(r.calls),num(r.tokens)] }))) +
    timingNote(usage.timing, 'Full baseline · ') +
    note('Without sharing, testing would use ' + num(usage.standalone.calls) + ' calls and ' + num(usage.standalone.tokens) + ' tokens.') +
    details('RP0 and RP1 across all results',
      note('Against the draft, RP0 leaves ' + report.rp0.unchangedErrors + ' incorrect verdicts unreviewed. RP1 completed ' +
        report.review.complete + ' analyses. The blind check identified ' + report.review.detected + ' incorrect verdicts, missed ' +
        report.review.missed + ' and raised ' + report.review.falseAlarms + ' false alarms.') +
      note('Counted once per trace, the blind review missed ' + report.review.fieldMisses.length + ' failed requirements and flagged ' +
        report.review.fieldFalseAlarms.length + ' passing requirements. Unresolved checks · ' + report.review.unchecked + '.') +
      note('Reliability findings needing follow-up · ' + report.review.warnings.length + '. One observation cannot establish repeatability.')) +
    details('Across all saved traces',table(['Profile','False pass','False fail'],report.profiles.map(p =>
      ({ cells:[p.name,num(p.falsePasses),num(p.falseFails)] })))) +
    (report.discovery ? details('Separate discovery usage', note(report.discovery.cases.length +
      ' cases screened selectively. These are outside the six-trace baseline. Original testing used ' +
      num(report.discovery.usage.testing.calls) + ' calls and ' + num(report.discovery.usage.testing.measuredTokens) + ' recorded tokens. RP1 used ' +
      num(report.discovery.usage.review.calls) + ' calls and ' + num(report.discovery.usage.review.measuredTokens) + ' recorded tokens.' +
      (report.discovery.auditUsage ? ' Separate TP5b/c revisions used '+num(report.discovery.auditUsage.newCalls)+' new calls and '+num(report.discovery.auditUsage.measuredTokens)+' recorded tokens. Missing usage · '+num(report.discovery.auditUsage.missingUsage)+'.' : '') +
      (report.discovery.transferUsage ? ' Separate TP4 revisions used '+num(report.discovery.transferUsage.newCalls)+' new calls and '+num(report.discovery.transferUsage.measuredTokens)+' recorded tokens. Missing usage · '+num(report.discovery.transferUsage.missingUsage)+'.' : '') +
      (report.discovery.searchUsage ? ' TC6 search used '+num(report.discovery.searchUsage.calls)+' new calls and '+num(report.discovery.searchUsage.measuredTokens)+' recorded tokens. Missing usage · '+num(report.discovery.searchUsage.missingUsage)+'.' : '') +
      (report.discovery.usage.total.missingUsage ? ' Token usage unavailable for ' + report.discovery.usage.total.missingUsage + ' calls.' : ''))) : '');
  $('levels').onchange = $('profile').onchange = setProfiles;
  $('scenario').onchange = ()=>reset(true);
  $('trace').onchange = $('exercise').onchange = ()=>reset();
  $('review').onchange = $('confirm').onchange = preview;
  $('live').onclick = () => execute(true);
  $('local').onclick = () => execute(false);
  setProfiles();
}
init().catch(err => { $('status').textContent = err.message; });
