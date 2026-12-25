import { callPlan, executionCosts } from './profile-usage.mjs';
import { issueHeadline } from './verification-issues-view.mjs';
import { reviewDetails } from './result-verification-view.mjs';

const classification = location.pathname === '/profiles';
const api = classification ? '/api/profiles' : '/api/workshops';
const agent = classification ? 'Classification' : 'Workshop scheduling';
const agentRole = classification ? 'Classifier' : 'Scheduler';
const code = profile => 'PF' + menu.profiles.findIndex(p => p.id === profile.id);
const count = n => Number.isFinite(n) ? n.toLocaleString('en-US') : 'Unknown';
const names = ['Decision only', 'One tester', 'Tester and reviewer', 'Blind second tester'];
const descriptions = ['Checks the decision label only. No model call.',
  'One tester checks the reply against each requirement.',
  'A reviewer sees the initial tester’s findings and can correct them.',
  'A blind tester sees the reply without earlier findings. One extra call reconciles only disagreements.'];
const byId = id => document.getElementById(id);
const set = (id, value) => { byId(id).textContent = value; };
const progress = message => set('progress', message);
const el = (name, value) => {
  const node = document.createElement(name);
  node.textContent = value;
  return node;
};
const json = value => JSON.stringify(value, null, 2);
const selected = () => menu.cases.find(c => c.caseId === byId('scenario').value);
const list = (id, items) => byId(id).replaceChildren(...items.map(t => el('li', t)));
const format = value => typeof value === 'string' ? value : JSON.stringify(value) ?? 'missing';
const change = value => Number.isFinite(value) ? ' (' + (value > 0 ? '+' : '') + value + '%)' : '';
let menu;

async function request(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not load comparison.');
  return data;
}

function table(id, headings, rows) {
  const table = el('table', '');
  const header = table.createTHead().insertRow();
  for (const h of headings) header.append(el('th', h));
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) {
      const cell = line.insertCell();
      cell.dataset.heading = headings[cell.cellIndex];
      const { text, sub, style } = typeof value === 'object' ? value : { text: value };
      if (value?.href) {
        const link = el('a', text);
        link.href = value.href;
        cell.append(link);
      } else cell.textContent = text;
      if (sub) cell.append(el('small', sub));
      if (style) cell.className = style;
    }
  }
  byId(id).replaceChildren(table);
}

function renderTask({ input: { request, constraints: c, records, policy }, requirements }) {
  set('request', request);
  if (classification) {
    set('constraints', 'Customer support · ' + records.length + ' records');
    set('inventory', 'Records and policy');
    byId('slots').replaceChildren(el('pre', json({ records, policy })));
    list('requirements', requirements.map(r => r.label + ' · ' + r.description));
    return;
  }
  set('constraints', c.sessions.map(s => s.name + ' (' + s.equipment + ')').join(' → ') + ' · ' + c.people + ' people · '
    + c.start + '–' + c.finish + ' · £' + c.budget + ' maximum' + (c.sessions.length > 1 ? ' · ' + c.minBreak + '–' + c.maxBreak + ' min break' : ''));
  set('inventory', records.length + ' slots and selection rules');
  table('slots', ['ID', 'Venue', 'Session', 'Time', 'Seats', 'Equipment', 'Fee', 'Status'], records.map(r =>
    [r.id, r.venue, r.session, r.start + '–' + r.end, r.seats, r.equipment.join(', '), '£' + r.fee, r.status]));
  list('rules', policy);
  list('requirements', requirements.map(r => r.label + ' · ' + r.description));
}

function historyIssues(c, index) {
  return c.historyByProfile?.[index] ?? c.profiles[index].issues;
}

function renderOverview(run) {
  const { results, reference, mode } = run;
  const c = selected().complexity;
  byId('overview').hidden = false;
  set('result-title', !results.length ? 'Incomplete run' : results.length === 1
    ? results[0].profile.label : (run.subject ? 'Fresh reply' : replyName(run.replyId)) + ' · ' + results.length + ' testing profiles');
  const rows = results.map(r => {
    const index = menu.profiles.findIndex(p => p.id === r.profile.id);
    const issues = historyIssues(c, index);
    const replies = [...new Set(issues.map(issue => issue.replyId))].map(replyName);
    const { headline: h, verification: v } = r;
    const conflict = v?.checks?.some(check => check.referenceConflict);
    const mismatch = h.assessment.startsWith('False') || r.differences.length;
    const test = { text: h.cannotComplete ? 'Incomplete' : h.verdict,
      sub: h.cannotComplete ? 'No verdict · ' + (r.stages.at(-1)?.stop ?? 'unresolved')
        : !reference ? 'No reference' : h.assessment.startsWith('False') ? h.assessment
        : mismatch ? 'Requirement mismatch' : 'Matches reference',
      style: h.cannotComplete || !reference ? 'neutral' : mismatch ? 'flag' : 'ok' };
    const history = { text: issueHeadline({ issues }), style: issues.length ? 'flag' : 'neutral',
      sub: replies.length ? replies.join(' · ') : 'Across this case' };
    const review = { text: conflict ? 'Reference disputed' : v?.status ?? 'Not run',
      sub: conflict ? 'Needs adjudication' : v?.status === 'Verified' ? 'Agrees with profile'
        : v ? v.reason : run.reviewProfile === r.profile.id ? 'Unavailable' : undefined,
      style: conflict || v?.status === 'Not verified' ? 'flag' : v?.status === 'Verified' ? 'ok' : 'neutral' };
    return [...(results.length > 1 ? [code(r.profile)] : []), test, history, review];
  });
  if (rows.length) table('headlines', [...(rows.length > 1 ? ['Profile'] : []),
    'Test result', 'Known verification issues', 'Review Agent'], rows);
  else set('headlines', run.subject?.error || run.subject?.stop || 'No usable response.');
  set('headline-help', 'Test result covers this reply. History covers the case. Verified means the Review Agent agreed on every check.');
  if (mode === 'captured') set('note', 'Saved trial · no new calls. The run settings apply to your next test.');
}

function replyName(id) {
  if (classification) return id?.replaceAll('-', ' ') ?? 'Unknown reply';
  const i = selected().replies.findIndex(r => r.id === id);
  return i < 0 ? 'Fresh reply' : i ? 'Reply B' : 'Reply A';
}

function evidenceLink(issue) {
  const params = new URLSearchParams({ case: selected().caseId, reply: issue.replyId });
  const row = menu.history.find(r => r.id === (issue.runId ?? issue.id));
  if (row) params.set('run', row.id);
  else if (classification) {
    if (issue.attemptId) params.set('attempt', issue.attemptId);
    return '/request-results?' + params;
  } else {
    const capture = menu.captures.find(r => r.id === issue.id);
    if (capture) params.set('trial', capture.trial);
  }
  return location.pathname + '?' + params;
}

function renderHistory(item, level) {
  const c = item.complexity;
  set('case-title', 'Case history · ' + level);
  set('case-name', item.title);
  const lower = c.state === 'Lower bound';
  set('case-note', lower ? 'Every profile has a recorded error across these replies. ' + level + ' is a lower bound. Whether a more complex profile would solve the problem is unknown.'
    : c.state === 'Observed' ? 'PF' + (c.level - 1) + ' is the first profile with no known issues in the evidence used for this level.'
    : c.state === 'Mixed results' ? 'A higher profile has an issue where a lower profile has none recorded.' : 'More evidence is needed.');
  const issues = byId('issues');
  issues.replaceChildren();
  if (c.comparisons?.length) {
    table('issues', ['Trial', 'Reference', ...names.map((_, i) => 'PF' + i)], c.comparisons.map(row => [
      { text: replyName(row.replyId), href: evidenceLink(row), sub: row.trial }, row.reference,
      ...row.outcomes.map(o => {
        const wrong = o.assessment.startsWith('False');
        return { text: wrong ? o.assessment : o.differences.length ? 'Field error' : 'Matches',
          sub: o.differences.map(field => item.requirements.find(r => r.field === field)?.label ?? field).join(', '),
          style: wrong || o.differences.length ? 'bad' : 'good' };
      }),
    ]));
  }
  const separate = c.profiles.flatMap((_, i) => historyIssues(c, i)
    .filter(issue => !c.comparisons?.some(row => row.id === issue.id)).map(issue => ({ ...issue, index: i })));
  if (separate.length) {
    const more = el('details', '');
    more.append(el('summary', classification ? 'Open verification issue evidence' : 'Other runs with issues · excluded from level'));
    for (const issue of separate) {
      const link = el('a', replyName(issue.replyId));
      link.href = evidenceLink(issue);
      const p = el('p', ['PF' + issue.index, issue.assessment, issue.field].filter(Boolean).join(' · ') + ' · ');
      p.append(link);
      more.append(p);
    }
    issues.append(more);
  }
  set('history-help', classification ? 'The case level uses current Classification evidence. Follow an issue to inspect its source.'
    : 'Open a trial to see its exact reply. Only complete comparisons of all four profiles on referenced replies set the level. One trial can expose several profile errors.');
}

function renderCosts(run) {
  const { results, mode } = run;
  const usage = executionCosts(run);
  byId('usage').hidden = mode === 'offline';
  table('costs', ['Profile', 'Agents', 'Calls', 'Tokens', 'Elapsed', 'Checks matching reference'], results.map(r => {
    const { profile, cost, timing, headline } = r;
    const rows = [{ expected: r.referenceDecision?.status, status: r.baseline.decision.status },
      ...r.checks.map(c => ({ expected: c.reference?.status, status: c.verdict.status }))];
    const checked = rows.filter(row => ['PASS','FAIL'].includes(row.expected) && ['PASS','FAIL'].includes(row.status));
    const matches = checked.filter(row => row.status === row.expected).length;
    const accuracy = headline.cannotComplete ? 'Incomplete' : !checked.length ? 'Unconfirmed'
      : matches + '/' + checked.length + (checked.length < rows.length ? ' · ' + (rows.length - checked.length) + ' unchecked' : '');
    return [code(profile), r.stages.some(s => s.dispatched == null) ? 'Unknown' : String(new Set(r.stages.filter(s => s.dispatched || s.reused).map(s => s.role)).size),
      count(cost.standalone.calls), count(cost.standalone.tokens) + change(cost.changePercent),
      timing?.elapsedMs ? count(timing.elapsedMs) + ' ms' + change(timing.changePercent) : '—', accuracy];
  }));
  set('ledger-title', mode === 'captured' ? 'Original trial costs · replay adds no calls' : 'Execution summary');
  const metrics = [['Total calls', count(usage.total.calls)], ['Total tokens', count(usage.total.tokens)]];
  if (results.length > 1) metrics.push(['Standalone tests combined', count(usage.standalone.tokens)],
    ['Test tokens after sharing', count(usage.testing.tokens)],
    ['Test tokens saved', count(usage.savedTokens) + (usage.savedPercent == null ? '' : ' (' + usage.savedPercent + '%)')]);
  byId('ledger').replaceChildren(...metrics.map(([label, value]) => {
    const box = el('div', '');
    box.append(el('small', label), el('strong', value));
    return box;
  }));
  const detail = (label, row) => label + ' · ' + count(row.calls) + ' calls · ' + count(row.tokens) + ' tokens';
  set('extra', [detail(agentRole, usage.subject), detail('Testing', usage.testing), detail('Result review', usage.review)].join('  /  ')
    + (results.length > 1 ? '. Savings count the shared tester once and exclude the agent under test and result review.' : '')
    + (run.status === 'incomplete' ? ' Includes attempted calls. Incomplete profiles have no performance comparison.' : ''));
}

function renderResults(run) {
  const { answer: a, results, reference, subject } = run;
  const live = run.mode === 'live';
  const captured = run.mode === 'captured';
  byId('response').hidden = false;
  byId('evidence-guide').hidden = false;
  renderTask(run.request);
  set('source', captured ? 'Saved live comparison · offline replay' : live ? (subject ? 'Fresh reply · live test' : 'Prepared reply · new test') : 'Prepared reply · scripted control');
  set('reply-title', (run.subject ? 'New ' + agentRole.toLowerCase() + ' reply' : replyName(run.replyId)) + ' · requirement checks');
  if (classification) {
    set('answer', format(a?.decision));
    byId('why').replaceChildren(...run.request.requirements.map(r => el('p', r.label + ' · ' + format(a?.[r.field]))));
    set('action', '');
  } else {
    set('answer', a ? [format(a.decision), Array.isArray(a.plan) && !a.plan.length ? 'No slots' : Array.isArray(a.plan) ? a.plan.map(format).join(' → ') : format(a.plan),
      Number.isInteger(a.total) ? '£' + a.total : format(a.total)].join('  ·  ') : 'No usable reply');
    set('why', a ? format(a.explanation) : '');
    set('action', a ? 'Next step · ' + format(a.nextStep) : '');
  }
  const incomplete = run.status === 'incomplete';
  set('note', !live ? 'Scripted testers accept every field. This isolates deterministic checks. No model calls or evidence for case complexity.'
    : incomplete ? 'Run incomplete. A stopped or unresolved check cannot establish a verification failure.'
    : !reference ? 'Fresh reply without an independent reference. Correctness of the testers is unconfirmed.'
    : 'Compared with a provisional hand-written reference. Inspect any differences below.');
  set('evidence', json(run));
  byId('download').hidden = !live;
  if (live) byId('download').href = '/runs/' + run.id + '.json';
  for (const id of ['matrix', 'findings', 'reference', 'costs', 'extra']) byId(id).replaceChildren();
  byId('usage').hidden = !live && !captured;
  renderOverview(run);
  renderCosts(run);
  if (!results.length) {
    set('reference', subject?.error || subject?.stop || 'No assessment.');
    return;
  }
  const cell = (status, expected, sub) => ({ text: status, sub, style: expected && ['PASS', 'FAIL'].includes(status)
    ? expected === status ? 'good' : 'bad' : '' });
  const rows = [{ field: 'decision', label: 'Decision' }, ...run.request.requirements].map(({ field, label }) => {
    const expected = reference?.[field]?.status;
    const detail = el('details', '');
    detail.append(el('summary', label + ' · evidence'));
    if (expected) detail.append(el('p', 'Reference · ' + expected + ' · ' + reference[field].reason));
    if (field !== 'decision') detail.append(el('p', 'Requirement · ' + run.request.requirements.find(r => r.field === field).description));
    const cells = results.map(({ baseline, checks, profile, differences }) => {
      const i = menu.profiles.findIndex(p => p.id === profile.id);
      if (field === 'decision') return cell(baseline.decision.status, expected);
      const check = checks.find(r => r.field === field);
      const { verdict, methods } = check;
      if (!i) return '—';
      const raw = methods.agentOnly;
      if (check.independent) {
        detail.append(el('p', 'PF3 · Initial tester ' + check.independent[0].status),
          el('p', 'Blind assessment · ' + check.independent[1].status + ' · ' + check.independent[1].reason));
        if (check.disagreement) detail.append(el('p', 'Reconciliation · ' + raw.status + ' · ' + raw.reason));
      } else detail.append(el('p', 'PF' + i + ' · ' + raw.status + ' · ' + raw.reason));
      if (differences?.includes(field)) {
        detail.append(el('p', 'PF' + i + ' differs from the provisional reference. Check the wording and evidence.'));
        detail.open = true;
      }
      if (verdict.source !== 'testing-agent') detail.append(el('p', 'Final · ' + verdict.status + ' · ' + verdict.reason));
      return cell(verdict.status, expected, verdict.source === 'deterministic' ? 'Rule · raw ' + raw.status : check.disagreement ? (check.independent ? 'Reconciled' : 'Reviewed') : '');
    });
    if (field !== 'decision') byId('findings').append(detail);
    return [label, expected ?? '—', ...cells];
  });
  const expected = results[0].headline.referenceStatus;
  rows.push(['Overall', expected ?? '—', ...results.map(({ headline }) => headline.cannotComplete ? 'Incomplete'
    : cell(headline.verdict.toUpperCase(), expected, headline.assessment.startsWith('False') ? headline.assessment : ''))]);
  table('matrix', ['Requirement', 'Reference', ...results.map(r => code(r.profile))], rows);
  set('reference', Object.values(reference ?? {}).find(r => r.status === 'FAIL')?.reason ?? reference?.decision?.reason ?? '');
  if (!live && !captured) return;
  const experiments = captured && !classification ? menu.experiments.filter(r => r.replyId === run.replyId) : [];
  for (const experiment of experiments) {
    const panel = el('details', '');
    const { headline, checks, stages, original, tokenChange, timeChange, cost } = experiment;
    const verdict = headline.cannotComplete ? 'Unresolved' : headline.verdict;
    const display = el('div', '');
    const { withTable, projection } = experiment;
    display.id = withTable ? 'plan-table' : 'claim-check';
    const label = withTable ? 'Feasible plans' : 'Revised instructions';
    panel.append(el('summary', 'PF3 experiment · ' + label + ' · ' + original.headline.verdict + ' → ' + verdict),
      el('p', 'Projected level for this recorded pair · ' + projection + '. The active case level is unchanged.'),
      el('p', withTable
        ? 'Original instructions. The blind tester and reconciler also see an unranked list of feasible plans at the original terms.'
        : 'Same first tester. The blind tester and reconciler check the scope of claims and look for valid exceptions.'),
      display);
    for (const check of checks) {
      if (check.field !== 'explanation' && !check.disagreement) continue;
      panel.append(el('p', check.field + ' · Blind assessment · ' + check.independent[1].reason));
      if (check.review) panel.append(el('p', 'Reconciliation · ' + check.review.reason));
    }
    if (headline.cannotComplete) panel.append(el('p', 'No conclusive verdict · ' + stages.at(-1).stop));
    panel.append(el('p', 'Standalone PF3 · ' + cost.calls + ' calls · ' + (cost.tokens ?? 'unknown') + ' tokens'
      + change(tokenChange) + (timeChange == null ? '' : ' · Elapsed time' + change(timeChange))));
    const evidence = el('details', '');
    evidence.append(el('summary', 'Exact revision inputs and findings'), el('pre', json(stages)));
    panel.append(evidence);
    byId('findings').append(panel);
    table(display.id, ['Requirement', 'Reference', 'Current PF3', 'Revision'], checks.map(c => [
      c.field, c.reference.status, results[3].checks.find(old => old.field === c.field).verdict.status,
      cell(c.verdict.status, c.reference.status),
    ]));
  }
  const audit = captured && !classification && menu.replacements.find(r => r.caseId === run.caseId);
  if (audit) {
    const evidence = el('details', '');
    const grid = el('div', '');
    grid.id = 'replacements';
    evidence.append(el('summary', 'Check all ' + audit.scenarios.length + ' withdrawals · reference evidence'),
      el('p', 'The largest minimum replacement cost is £' + audit.ceiling + '. This separate calculation was withheld from testers and does not affect their scores.'),
      grid);
    byId('findings').append(evidence);
    const rows = audit.scenarios.toSorted((a, b) => b.cost - a.cost);
    table('replacements', ['Withdrawn', 'Best replacement', 'Cost'], rows.map(s =>
      [s.lost.join(', '), s.plan.join(' → '), '£' + s.cost]));
  }
  const rerun = captured && !classification && menu.wording.find(r => r.replyId === run.replyId);
  if (rerun) {
    const compare = el('details', '');
    const rule = rerun.request.requirements.find(r => r.field === 'nextStep');
    const status = r => r.results.slice(1).map(p => p.checks.find(c => c.field === rule.field).verdict.status);
    const names = ['PF1', 'PF2', 'PF3'];
    compare.append(el('summary', 'Follow-up · clarified next action'),
      el('p', 'Same reply and inventory. Only the wording of the requirement changed. This separate trial does not change the original case group.'),
      el('p', rule.description),
      el('p', names.map((name, i) => name + ' ' + status(run)[i] + ' → ' + status(rerun)[i]).join(' · ')),
      el('pre', json(rerun)));
    byId('findings').append(compare);
  }
  for (const r of results.filter(r => r.verification)) {
    const v = r.verification;
    const detail = reviewDetails(v);
    detail.append(el('p', v.analysis?.diagnosis?.recommendation ?? v.analysis?.reason ?? ''));
    byId('findings').prepend(detail);
  }
}
const comparing = () => document.querySelector('input[name=mode]:checked').value === 'compare';
function indices() {
  return comparing() ? [...byId('profiles').querySelectorAll('input:checked')].map(n => Number(n.value))
    : [Number(byId('profile').value)];
}

let running = false;
function syncPlan() {
  const list = indices();
  const fresh = byId('reply').value === 'fresh';
  const compare = comparing();
  const valid = !compare || list.length >= 2;
  const review = byId('review');
  const prior = review.value;
  review.replaceChildren(new Option('Off', ''));
  if (menu.resultReviewEnabled) for (const i of list.filter(Boolean)) {
    const p = menu.profiles[i];
    review.add(new Option(p.label, p.id));
  }
  if ([...review.options].some(o => o.value === prior)) review.value = prior;
  review.disabled = running || review.options.length < 2;
  const plan = callPlan(list, fresh, review.value);
  byId('single').hidden = compare;
  byId('multi').hidden = !compare;
  set('setup', compare ? 'Compare profiles' : 'Single test');
  set('mode-help', compare ? 'Each selected profile judges the same reply. A new reply is generated once.'
    : 'Only the selected profile runs. Saved results show the profiles used at the time.');
  set('strategy', !valid ? 'Choose at least two profiles.' : compare
    ? (list.filter(Boolean).length > 1 ? 'One tester is shared. Each profile includes its full cost. ' : '')
      + (list.includes(3) ? 'PF3 never sees PF2’s review.' : '')
    : descriptions[list[0]]);
  set('review-help', review.value ? 'Checks one result independently, then assesses reliability. This selection adds up to two calls.'
    : 'Optional. Select a tested profile to verify its result separately.');
  set('budget', valid ? (plan.maximum ? 'Up to ' + plan.maximum + (plan.maximum === 1 ? ' call' : ' calls') : '0 calls · local check') : 'Select more profiles');
  const parts = [[agentRole, plan.subject], ['Initial tester', plan.tester], ['PF2 reviewer', plan.reviewer],
    ['PF3 blind tester', plan.blind], ['Reconciliation if needed', plan.reconciliation], ['Result review', plan.resultsReview]];
  set('breakdown', valid && plan.maximum ? parts.filter(([,n]) => n).map(([name,n]) => name + ' ' + n).join(' · ')
    + ' · ' + count(menu.perCallLimit) + ' tokens per call · no retries' : '');
  byId('live').hidden = !menu.liveEnabled && plan.maximum > 0;
  byId('offline').hidden = menu.liveEnabled || !plan.maximum;
  const consent = byId('consent');
  consent.parentElement.hidden = !plan.maximum;
  byId('run').disabled = running || !valid || Boolean(plan.maximum && (!menu.liveEnabled || !consent.checked));
  set('run', compare ? 'Compare selected profiles' : 'Run PF' + list[0]);
}

function resetConsent() {
  byId('consent').checked = false;
  syncPlan();
}

function showReply(requestedSource) {
  progress('');
  resetConsent();
  byId('history').value = '';
  const item = selected();
  const id = byId('reply').value;
  const captures = menu.captures.filter(r => r.replyId === id);
  const sources = byId('source-choice');
  sources.replaceChildren(...captures.map(r => new Option('Saved live · ' + r.trial, r.trial)));
  if (!classification) sources.add(new Option('Scripted acceptance control', 'offline'));
  if ([...sources.options].some(o => o.value === requestedSource)) sources.value = requestedSource;
  const capture = captures.find(r => r.trial === sources.value);
  const params = new URLSearchParams({ case: item.caseId, reply: id });
  if (comparing()) params.set('mode', 'compare');
  if (captures.length) params.set('trial', sources.value);
  history.replaceState(null, '', location.pathname + '?' + params);
  byId('recordings').hidden = !captures.length;
  if (capture) renderResults(capture);
  else if (id === 'fresh' || classification) {
    const prepared = item.replies.find(r => r.id === id);
    renderTask(prepared?.request ?? item);
    byId('overview').hidden = true;
    byId('response').hidden = true;
    if (prepared) {
      byId('response').hidden = false;
      set('reply-title', 'Prepared reply · ' + replyName(id));
      set('answer', format(prepared.answer.decision));
      byId('why').replaceChildren(...prepared.request.requirements.map(r => el('p', r.label + ' · ' + format(prepared.answer[r.field]))));
      for (const field of ['action','matrix','reference','findings','evidence']) byId(field).replaceChildren();
      set('reference', 'No paired recording for this reply. Run a profile to see its verdict.');
      byId('usage').hidden = byId('download').hidden = byId('evidence-guide').hidden = true;
      set('evidence', json(prepared));
    }
  } else renderResults(menu.controls.find(r => r.replyId === id));
}

function levelText(c) {
  return c.state === 'Observed' ? 'C' + c.level : c.state === 'Lower bound' ? 'C' + c.level + '+' : c.state;
}
function populateCases(caseId) {
  byId('scenario').replaceChildren(...menu.cases.map(item =>
    new Option(levelText(item.complexity) + ' · ' + item.title, item.caseId)));
  if (menu.cases.some(c => c.caseId === caseId)) byId('scenario').value = caseId;
}

function showCase(reply, trial) {
  const item = selected();
  const c = item.complexity;
  const labelOnly = !item.requirements.length;
  const comparison = document.querySelector('input[value=compare]');
  comparison.disabled = labelOnly;
  if (labelOnly) document.querySelector('input[value=single]').checked = true;
  const prior = byId('profile').value;
  byId('profile').replaceChildren(...menu.profiles.slice(0, labelOnly ? 1 : 4).map((p, i) => new Option(p.label, i)));
  byId('profile').value = labelOnly ? '0' : prior || '1';
  set('complexity', 'Case complexity · ' + levelText(c));
  set('coverage', labelOnly ? 'This case checks the decision label only.' : classification ? item.replies.length + ' prepared replies.'
    : c.covered + ' of ' + c.required + ' replies with complete live comparisons. ' + c.trials + ' distinct trials.');
  renderHistory(item, levelText(c));
  byId('reply').replaceChildren(...item.replies.map((r, i) => new Option(classification ? replyName(r.id)
    : i ? 'B · Modified reply' : 'A · Matched control', r.id)));
  if (menu.liveEnabled || reply === 'fresh') byId('reply').add(new Option('New ' + agentRole.toLowerCase() + ' response', 'fresh'));
  if ([...byId('reply').options].some(o => o.value === reply)) byId('reply').value = reply;
  else if (classification) {
    const recorded = menu.captures.find(r => r.caseId === item.caseId);
    if (recorded) byId('reply').value = recorded.replyId;
  } else byId('reply').selectedIndex = 1;
  const saved = menu.history.filter(r => r.caseId === item.caseId);
  byId('saved').hidden = !saved.length;
  byId('history').replaceChildren(new Option('Select saved run', ''), ...saved.map(r =>
    new Option(r.startedUtc.slice(0, 19).replace('T', ' ') + ' UTC · '
      + (r.profileIds?.map(id => code({ id })).join(', ') ?? 'PF0–PF3') + ' · ' + r.status, r.id)));
  showReply(trial);
}

function busy(value) {
  running = value;
  for (const field of document.querySelectorAll('select, input')) field.disabled = value;
  document.querySelector('input[value=compare]').disabled = value || !selected().requirements.length;
  syncPlan();
}

async function displaySaved(id, run) {
  if (!id) return showReply();
  const saved = menu.history.find(r => r.id === id && r.caseId === selected().caseId);
  if (!saved) throw new Error('Saved run unavailable.');
  const data = run ?? await request('/runs/' + id + '.json');
  showCase(data.subject ? 'fresh' : data.replyId);
  byId('history').value = id;
  byId('recordings').hidden = true;
  history.replaceState(null, '', location.href + '&run=' + id);
  renderResults(data);
}

byId('agent').onchange = event => location.assign(event.target.value + (comparing() ? '?mode=compare' : ''));
byId('scenario').onchange = () => showCase();
byId('reply').onchange = () => showReply();
byId('source-choice').onchange = event => showReply(event.target.value);
for (const control of document.querySelectorAll('input[name=mode], #profile, #profiles, #review')) {
  control.addEventListener('change', resetConsent);
}
byId('consent').onchange = syncPlan;
byId('history').onchange = async event => {
  busy(true);
  try { await displaySaved(event.target.value); } catch (e) { progress(e.message); } finally { busy(false); }
};
byId('run').onclick = async () => {
  if (byId('run').disabled) return;
  const id = crypto.randomUUID();
  const profileIds = indices().map(i => menu.profiles[i].id);
  busy(true);
  progress(comparing() ? 'Testing one reply across the selected profiles…' : 'Running the selected profile…');
  try {
    const run = await request(api + '/run', { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-UI-Session': document.querySelector('meta[name=ui-session]').content },
      body: JSON.stringify({ id, caseId: selected().caseId, replyId: byId('reply').value, mode: 'live', profileIds,
        confirmLive: byId('consent').checked, reviewProfile: byId('review').value || undefined }) });
    menu = await request(api);
    populateCases(run.caseId);
    await displaySaved(id, run);
    progress(run.saveWarning ?? 'Saved locally · ' + run.status);
  } catch (e) { progress(e.message); } finally { resetConsent(); busy(false); }
};

try {
  const query = new URLSearchParams(location.search);
  byId('agent').value = location.pathname;
  document.title = agent + ' · Agentic Testing';
  set('title', agent);
  menu = await request(api);
  for (const [i, name] of names.entries()) {
    const label = el('label', '');
    label.className = 'choice';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = true;
    input.value = i;
    const info = el('span', 'PF' + i + ' · ' + name);
    info.append(el('small', descriptions[i]));
    label.append(input, info);
    byId('profiles').append(label);
  }
  if (query.get('mode') === 'compare') document.querySelector('input[value=compare]').checked = true;
  const initialCase = query.get('case') ?? (classification ? menu.captures[0]?.caseId : null);
  populateCases(initialCase);
  set('sample', menu.estimates.replies + ' recorded trials. Changes compare with the previous profile. PF0 makes no model calls.');
  for (const { name, average, changePercent, timeChangePercent } of Object.values(menu.estimates.profiles).slice(1)) {
    const line = el('p', name + ' · ≈' + count(average) + ' tokens' + change(changePercent));
    line.append(el('small', name === 'PF1' ? 'Time baseline' : 'Elapsed time' + change(timeChangePercent)));
    byId('estimates').append(line);
  }
  byId('live').hidden = !menu.liveEnabled;
  byId('offline').hidden = menu.liveEnabled;
  showCase(query.get('reply'), query.get('trial'));
  if (query.has('run')) await displaySaved(query.get('run'));
} catch (e) { progress(e.message); }
