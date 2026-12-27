import { compactAdjudication, originalAdjudication, scopedAdjudication } from './tp4.mjs';

// Read-only evidence view. The comparison separates the matched trials
// from any later attempts to resolve a missing or malformed response.
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const num = value => Number.isFinite(value) ? value.toLocaleString('en-GB') : 'Unknown';
const delta = value => Number.isFinite(value) ? (value > 0 ? '+' : '') + value + '%' : '—';
const names = ['TP3', 'TP3 revision', 'TP4a'];
const formats = { original: 'Original trials', 'bounded-findings-v1': 'Short findings and unique citations',
  'bounded-findings-v2': 'Short findings with complete structured quotes' };
const stageNames = { tester: 'First tester', independent: 'Blind tester', reconciler: 'Reconciler',
  solver: 'Independent solver', challenger: 'Third blind tester', adjudicator: 'Adjudicator' };

function findings(result) {
  return result.stages.map(stage => {
    const fields = stage.answer?.findings ?? stage.answer?.evidence;
    const notes = Array.isArray(fields) ? fields.map(f =>
      '<li><b>' + escape(f?.field) + ' · ' + escape(f?.status ?? f?.verdict) + '</b> ' +
      escape(f?.reason ?? f?.rationale) + '</li>').join('') : '';
    return '<details><summary>' + stageNames[stage.role] + (stage.reused ? ' · reused' : '') + (stage.reasoningLimitReached ? ' · reasoning limit reached' : '') +
      ' · ' + (stage.usage ? num(stage.usage.total) + ' tokens' : 'usage unavailable') + '</summary>' +
      (notes ? '<ul>' + notes + '</ul>' : '<p>' + escape(stage.stop) + '</p>') +
      '<details><summary>Call input and response</summary><pre>' +
      escape(JSON.stringify({ input: stage.input, answer: stage.answer, stop: stage.stop, usage: stage.usage }, null, 2)) +
      '</pre></details></details>';
  }).join('');
}

function trial(run) {
  const paired = run.trial === 'Paired';
  const labels = paired ? run.results.map(r => {
    const profile = r.profile;
    if (!profile.configuration) return 'TP3';
    const revision = profile.adjudication === originalAdjudication ? 'original'
      : profile.adjudication === compactAdjudication ? 'format follow-up' : 'revised judge';
    return escape(profile.configuration + ' · ' + revision);
  }) : names;
  const match = run.referenceStatus === 'Confirmed' ? 'Matches reference' : 'Matches draft';
  const prior = run.historicalTP3;
  const history = prior
    ? 'Earlier TP3 · ' + escape(prior.assessment) + ' · ' + escape(prior.source)
    : 'Historical control · No recorded TP3 false pass or false fail. Replay only.';
  const lines = run.results.map((row, i) => {
    const cost = row.cost.standalone;
    const issue = row.problem ?? (row.errors.length ? 'Check ' + row.errors.join(', ') : '');
    const result = row.headline.cannotComplete ? 'Unresolved'
      : row.headline.assessment === 'Matches reviewed outcome' ? match : row.headline.assessment;
    const status = row.problem ? 'unknown' : issue || result !== match ? 'bad' : 'good';
    return '<tr><th scope="row">' + labels[i] + '</th><td>' + (row.headline.verdict ?? '—') + '</td><td class="' + status + '">' +
      result + (issue ? '<small>' + escape(issue) + '</small>' : '') + '</td><td>' + num(cost.calls) + '</td><td>' +
      num(cost.tokens) + '</td><td>' + (i ? delta(row.change.tokens) : 'Baseline') + '</td><td>' +
      (i ? delta(row.change.time) : 'Baseline') + '</td></tr>';
  }).join('');
  const details = run.results.map((row, i) => '<details><summary>' + labels[i] + ' · evidence by role</summary>' +
    '<p>' + row.checks.map(c => escape(c.label) + ' ' + escape(c.verdict.status)).join(' · ') + '</p>' +
    findings(row) + '</details>').join('');
  return '<article' + (paired ? ' id="' + escape(run.replyId) + '"' : '') + '><div class="tag">' + escape(run.replyId) + ' · ' + (paired ? 'Paired comparison' : 'Trial ' + run.trial) + ' · Timeout ' +
    run.timeoutMs / 1000 + 's · ' + escape(run.referenceStatus) + ' reference ' +
    escape(run.expected) + '</div><h2>' + escape(run.title) + '</h2><p class="muted">' + history + '</p><p>' + escape(run.reply.explanation) +
    '</p><details><summary>Reference and full reply</summary><p>' + escape(run.reference) + '</p><pre>' +
    escape(JSON.stringify(run.reply, null, 2)) + '</pre></details><div class="scroll"><table><thead><tr>' +
    '<th>Profile</th><th>Test result</th><th>Verification</th><th>Calls</th><th>Tokens</th><th>Token change</th><th>Time change</th>' +
    '</tr></thead><tbody>' + lines + '</tbody></table></div><p class="muted">' +
    (paired ? 'Calls beyond the archived sources · ' : 'Actual usage across all three profiles · ') +
    num(run.actual.calls) + (run.actual.calls === 1 ? ' call' : ' calls') + ' · ' +
    (run.actual.tokens === null ? 'usage incomplete' : num(run.actual.tokens) + ' tokens') + '</p>' + details + '</article>';
}

function group(runs, index, groups) {
  const accepted = runs.filter(r => r.results[0].stages.length > 1).length;
  const rows = names.map((name, i) => {
    const results = runs.map(r => r.results[i]);
    const finished = results.filter(r => !r.headline.cannotComplete);
    const count = label => finished.filter(r => r.headline.assessment === label).length;
    return '<tr><th scope="row">' + name + '</th><td>' + finished.length + '/' + runs.length +
      '</td><td>' + count('Matches reviewed outcome') + '</td><td>' + count('False pass') +
      '</td><td>' + count('False fail') + '</td><td>' + (runs.length - finished.length) + '</td></tr>';
  }).join('');
  const first = groups.findIndex(([r]) => r.caseId === runs[0].caseId) === index;
  return (first ? '<h2 id="' + 'archive-' + escape(runs[0].caseId) + '">' : '<h2>') +
    escape(runs[0].title) + ' · ' + escape(formats[runs[0].contract]) + '</h2>' +
    '<p>Shared first tester produced usable findings on <b>' + accepted + '/' + runs.length +
    '</b> attempts. These cover ' + new Set(runs.map(r => r.replyId)).size + ' distinct replies.</p>' +
    '<div class="scroll"><table><thead><tr><th>Profile</th><th>Completed</th><th>Matches draft</th>' +
    '<th>False pass</th><th>False fail</th><th>Unresolved</th></tr></thead><tbody>' + rows +
    '</tbody></table></div>' + runs.map(trial).join('');
}

function overview(comparisons) {
  const label = row => {
    if (!row) return ['unknown', 'No trial'];
    if (row.headline.cannotComplete) return ['unknown', 'Incomplete'];
    return row.headline.assessment === 'Matches reviewed outcome'
      ? ['good', 'Verified'] : ['bad', escape(row.headline.assessment)];
  };
  const outcome = (row, followup) => {
    const [status, text] = label(row);
    const [nextStatus, nextText] = label(followup);
    const extra = followup ? '<small class="' + nextStatus + '">Format follow-up · ' + nextText + '</small>' : '';
    return '<td class="' + status + '">' + text + extra + '</td>';
  };
  return '<h2>Same replies, different arrangements</h2>' +
    '<p>Each row starts with an actual TP3 error. Both TP4 arrangements use those two tester findings and the same revised adjudication criteria. Format follow-ups appear separately below.</p>' +
    '<div class="scroll"><table><thead><tr><th>Reply</th><th>Reference</th><th>TP3</th><th>TP4a</th><th>TP4b</th></tr></thead><tbody>' +
    comparisons.map(run => {
      const arm = name => {
        const pick = revision => run.results.find(r => r.profile.configuration === name && r.profile.adjudication === revision);
        return outcome(pick(scopedAdjudication), pick(compactAdjudication));
      };
      return '<tr><th scope="row"><a href="#' + escape(run.replyId) + '">' + escape(run.title) + ' · ' + escape(run.replyId.slice(-1).toUpperCase()) +
        '</a></th><td>' + escape(run.expected) + '<small>' + escape(run.referenceStatus) + '</small></td>' +
        outcome(run.results[0]) + arm('TP4a') + arm('TP4b') + '</tr>';
    }).join('') + '</tbody></table></div>';
}

export function tp4Page({ runs, comparisons = [] }) {
  const paired = Object.entries(Object.groupBy(comparisons, r => r.caseId)).map(([caseId, rows]) =>
    '<section id="' + escape(caseId) + '">' + rows.map(trial).join('') + '</section>').join('');
  const order = Object.keys(formats);
  const groups = Object.values(Object.groupBy(runs, r => r.contract + '/' + r.caseId))
    .sort(([a], [b]) => order.indexOf(b.contract) - order.indexOf(a.contract));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>TP4 pilot · Workshop scheduling</title>
    <style>
      * { box-sizing:border-box } body { margin:0; background:#f3f6f9; color:#193044; font:16px/1.5 "Segoe UI",sans-serif }
      main,header div { max-width:1010px; margin:auto; padding:22px }
      header { background:#122a3e; color:white; border-bottom:4px solid #4ab6aa } a { color:#bce6df }
      h1 { font-size:clamp(26px,4vw,38px); letter-spacing:-.04em; margin:10px 0 0 } h2 { margin:5px 0; font-size:21px }
      p { margin:6px 0 14px } article { background:white; padding:20px; margin:20px 0; border:1px solid #d6e0eb; border-radius:10px }
      .tag { color:#17655f; font-weight:700; font-size:13px; text-transform:uppercase; letter-spacing:.04em }
      main a { color:#135c77 } main > h2 { margin-top:22px } section, article { scroll-margin-top:12px }
      .muted,small { color:#496276; font-size:14px } small { display:block; font-weight:400 }
      .scroll { overflow-x:auto } table { width:100%; border-collapse:collapse; font-size:15px; margin-top:12px }
      td,th { text-align:left; vertical-align:top; padding:9px 6px; border-bottom:1px solid #d6e0eb }
      thead { background:#f3f6f9 } .good { color:#0c6856 } .bad { background:#fff2e5; color:#973c1c } .unknown { background:#f3f6f9 }
      summary { cursor:pointer; padding:5px 0; color:#135c77; font-weight:600 }
      details details { padding-left:14px; border-left:2px solid #d6e0eb } pre,li { overflow-wrap:anywhere; white-space:pre-wrap }
      @media(max-width:600px){main,article{padding:12px} th,td{min-width:95px}}
    </style></head><body><header><div><a href="/workshops">← Workshop scheduling</a>
    <h1>TP4a · Independent solver and TP4b · Three blind testers</h1></div></header><main>
    <p><b>Development evidence</b> · Each case shows its reference status. Completed TP4 verdicts on earlier TP3 failures inform Workshop TC5 and TC6+. RP1 did not review these trials.</p>
    <p>TP3 reconciles disagreements. The revision asks its blind tester for decisive evidence.
    TP4a adds a solver that cannot see the reply and an adjudicator that checks even unanimous findings.</p>
    <p><b>Activation policy · Always</b> runs the independent solver in TP4a or a third independent tester in TP4b whenever both initial assessments are usable. Each arrangement has its own final adjudication.</p>
    <p class="muted">Each profile includes the full cost of shared calls. Changes compare standalone tokens and summed call times with TP3 on the same reply.
    A dash means a comparison is unavailable. Each table counts final verdicts, including repeated attempts.
    Open a role to check its reasoning. A correct verdict can contain a mistaken calculation.</p>
    ${paired ? overview(comparisons) + paired : ''}
    <h2>Earlier pilot trials</h2>
    ${groups.map(group).join('')}</main></body></html>`;
}
