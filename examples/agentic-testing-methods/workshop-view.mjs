import { profileCatalogue, profileCode } from './profile-catalogue.mjs';
import { testComplexityLabel } from './case-complexity.mjs';
import { callPlan, executionCosts, executionStages, executionTiming, usageBreakdown, usageText, warningThreshold, profileLabel } from './profile-usage.mjs';
import { issueHeadline, historyIssues, caseIssueLabels } from './verification-issues-view.mjs';
import { reviewDetails } from './result-verification-view.mjs';

const classification = location.pathname === '/profiles';
const api = classification ? '/api/profiles' : '/api/workshops';
const agent = classification ? 'Classification' : 'Workshop scheduling';
const agentRole = classification ? 'Classifier' : 'Scheduler';
const code = profile => profileCode(menu.profiles.findIndex(p => p.id === profile.id));
const count = n => Number.isFinite(n) ? n.toLocaleString('en-US') : 'Unknown';
const optionLabel = i => profileCode(i) + ' · ' + profileCatalogue[i].name;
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
    const standard = new Set(['id', 'venue', 'session', 'start', 'end', 'seats', 'equipment', 'fee', 'status']);
    const details = records.flatMap(record => Object.entries(record).filter(([key]) => !standard.has(key))
      .map(([key, value]) => {
        const label = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
        const text = value == null ? 'Unknown' : typeof value === 'object' ? JSON.stringify(value) : String(value);
        return record.id + ' · ' + label + ' · ' + text;
      }));
    if (details.length) {
      const facts = el('ul', '');
      for (const line of details) facts.append(el('li', line));
      byId('slots').append(el('strong', 'Additional records'), facts);
    }
  list('rules', policy);
  list('requirements', requirements.map(r => r.label + ' · ' + r.description));
}

function renderOverview(run) {
  const { results, reference, mode } = run;
  const c = selected().complexity;
  byId('overview').hidden = false;
  set('result-title', !results.length ? 'Incomplete run' : results.length === 1
    ? profileLabel(results[0].profile.label) : (run.subject ? 'Fresh reply' : replyName(run.replyId)) + ' · ' + results.length + ' testing profiles');
  const rows = results.map(r => {
    const index = menu.profiles.findIndex(p => p.id === r.profile.id);
    const issues = historyIssues(c, index);
    const replies = [...new Set(issues.map(issue => issue.replyId))].map(replyName);
    const h = r.headline;
    const v = r.verification ?? r.baselineReview;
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
      sub: conflict ? 'Needs adjudication' : v?.analysis?.reliabilityWarning ? 'Reliability claim disputed' : r.baselineReview ? 'Separate baseline review' : v?.status === 'Verified' ? 'Agrees with profile'
        : v ? v.reason : run.reviewProfile === r.profile.id ? 'Unavailable' : undefined,
      style: conflict || v?.analysis?.reliabilityWarning || v?.status === 'Not verified' ? 'flag' : v?.status === 'Verified' ? 'ok' : 'neutral' };
    return [...(results.length > 1 ? [code(r.profile)] : []), test, history, review];
  });
  if (rows.length) table('headlines', [...(rows.length > 1 ? ['Profile'] : []),
    'Test result', 'Known verification issues', 'RP1 · Review Agent'], rows);
  else set('headlines', run.subject?.error || run.subject?.stop || 'No usable response.');
  set('headline-help', 'Test result covers this reply. History covers the case. Verified means the Review Agent agreed on every check.');
  if (run.sourceRunId) set('note', 'Diagnostic run · original reply and initial assessment reused. Only new calls count toward execution. No independent reference.');
  if (mode === 'captured') set('note', 'Saved trial · ' + results.map(r => code(r.profile)).join(', ')
    + ' only. The selected profiles apply to your next test. Replaying adds no calls.');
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

function renderOracle(item) {
  const proposal = item.oracle;
  byId('oracle').hidden = !proposal;
  if (!proposal) return;
  const conflicts = (menu.experiments ?? []).filter(e => e.caseId === item.caseId)
    .flatMap(e => (e.review?.checks ?? []).filter(c => c.referenceConflict)
      .map(c => 'Reply ' + replyName(e.replyId) + ' · ' + c.label + ' · RP1 judged ' + c.reviewStatus + '. ' + c.explanation));
  const status = proposal.status === 'Confirmed' ? 'Confirmed oracle' : 'Draft for review';
  set('oracle-heading', 'Expected outcomes · ' + (conflicts.length ? 'Reference disputed' : status));
  byId('oracle-disputes').hidden = !conflicts.length;
  set('oracle-disputes', conflicts.length ? 'RP1 disagrees with the draft on a TP3 experiment. Review the evidence before confirming. '
    + conflicts.join(' ') : '');
  const plan = proposal.plan.length ? proposal.plan.join(' → ') + ' · £' + proposal.total : 'No eligible slots · no quoted total';
  set('oracle-plan', proposal.decision + ' · ' + plan);
  const labels = { decision: 'Decision', ...Object.fromEntries(item.requirements.map(r => [r.field, r.label])) };
  table('oracle-table', ['Reply', 'Expected defect', 'Overall', ...Object.keys(proposal.replies[0].profiles)],
    proposal.replies.map(r => [replyName(r.id), Object.entries(r.expected)
      .filter(([, status]) => status === 'FAIL').map(([field]) => labels[field]).join(', ') || 'None',
    r.overall, ...Object.values(r.profiles)]));
  set('oracle-reason', proposal.reason);
  set('oracle-scope', 'Every other requirement should pass. TP0 checks only the decision, so a correct label can hide a defect. '
    + 'The other TPs check all requirements. These are expectations for the prepared replies. Revision ' + proposal.revision.slice(0, 12) + '.');
}

function renderHistory(item, level) {
  renderOracle(item);
  const c = item.complexity;
  set('case-title', 'Case history · ' + level);
  set('case-name', item.title);
  const { covered, prepared, paired, cases, reviewed, trials } = menu.baseline;
  set('baseline-note', agent + ' · ' + covered + ' of ' + prepared + ' prepared replies have saved TP0–TP3 comparisons. '
    + paired + ' of ' + cases + ' cases include both a valid and a defective reply. '
    + reviewed + ' of those cases have a separate RP1 review of both replies for the same profile. These counts measure coverage only.');
  const links = byId('baseline-links');
  links.replaceChildren();
  for (const row of trials.filter(t => t.caseId === item.caseId)) {
    const link = el('a', replyName(row.replyId) + ' · ' + row.trial);
    link.href = location.pathname + '?' + new URLSearchParams({ case: item.caseId, reply: row.replyId, trial: row.trial });
    const reviews = row.outcomes.filter(o => o.review).map(o => 'RP1 on ' + o.profile + ' · '
      + (o.review.disputed ? 'Disputed' : o.review.status));
    const entry = el('p', '');
    entry.append(link, ' · Reference ' + row.expected + ' · ' + (reviews.join(', ') || 'RP1 not run'));
    links.append(entry);
  }
  if (!links.childElementCount) links.textContent = 'No complete paired trial in the archive for this case.';
  const lower = c.state === 'Lower bound';
  set('case-note', c.levelNote ?? (lower ? 'Every profile in the original comparison has a recorded error across these replies. ' + level + ' is a lower bound. Whether a more complex profile would solve the problem is unknown.'
    : c.state === 'Observed' ? profileCode(c.level - 1) + ' is the first profile with no known issues in the evidence used for this level.'
    : c.state === 'Mixed results' ? 'A higher profile has an issue where a lower profile has none recorded.' : 'More evidence is needed.'));
  if (c.pilot?.completed || c.pilot?.incomplete) {
    const link = el('a', 'Inspect TP4 evidence');
    link.href = '/workshops/tp4#' + item.caseId;
    byId('case-note').append(' ', link);
  }
  const issues = byId('issues');
  issues.replaceChildren();
  if (c.comparisons?.length) {
    table('issues', ['Trial', 'Reference', ...c.profiles.map((_, i) => profileCode(i))], c.comparisons.map(row => [
      { text: replyName(row.replyId), href: evidenceLink(row), sub: row.trial }, row.reference,
      ...row.outcomes.map(o => {
        const wrong = o.assessment.startsWith('False');
        return { text: wrong ? o.assessment : o.differences.length ? 'Field error' : 'Matches',
          sub: o.differences.map(field => item.requirements.find(r => r.field === field)?.label ?? field).join(', '),
          style: wrong || o.differences.length ? 'bad' : 'good' };
      }),
    ]));
  }
  const separate = menu.profiles.flatMap((_, i) => historyIssues(c, i)
    .filter(issue => i >= c.profiles.length || !c.comparisons?.some(row => row.id === issue.id)).map(issue => ({ ...issue, index: i })));
  if (separate.length) {
    const more = el('details', '');
    more.append(el('summary', classification ? 'Open verification issue evidence' : 'Other runs with issues · excluded from level'));
    for (const issue of separate) {
      const link = el('a', replyName(issue.replyId));
      link.href = evidenceLink(issue);
      const p = el('p', [profileCode(issue.index), issue.assessment, issue.field].filter(Boolean).join(' · ') + ' · ');
      p.append(link);
      more.append(p);
    }
    issues.append(more);
  }
  set('history-help', classification ? 'The Classification level uses the TP0–TP3 catalogue. Separate TP4 and TP5 runs are shown in history. Follow an issue to inspect its source.'
    : c.pilot ? 'The table shows TP0–TP3 history. TC5 and TC6+ also use completed TP4 verdicts on the same replies. Stopped runs remain unresolved.'
    : 'Open a trial to see its exact reply. Only complete TP0–TP3 comparisons on referenced replies set the level. One trial can expose several profile errors.');
}

function renderTokens(run) {
  const calls = executionStages(run);
  const roles = { subject: agentRole, tester: 'Initial tester', reviewer: 'TP2 reviewer', independent: 'Blind tester',
    solver: 'Independent solver', challenger: 'Challenger', adjudicator: 'Adjudicator',
    witness: 'Witness check', support: 'Supporting evidence', opposition: 'Contrary evidence',
    reconciler: 'TP3 reconciliation', 'result-reviewer': 'RP1 independent check', 'result-reliability-reviewer': 'RP1 reliability' };
  const n = value => Number.isFinite(value) ? count(value) : '—';
  const high = calls.filter(s => s.usage?.total >= warningThreshold);
  byId('token-alert').hidden = !high.length;
  set('token-alert', high.length ? count(warningThreshold) + '+ tokens in one call · '
    + high.map(s => (roles[s.role] ?? s.role) + ' ' + count(s.usage.total)).join(' · ') : '');
  table('tokens', ['Call', 'Input', 'Reasoning', 'Response', 'Total'], calls.map(stage => {
    const usage = usageBreakdown(stage.usage);
    const status = stage.httpStatus === 429 ? 'Provider busy or rate limited (HTTP 429)'
      : stage.stop === 'length' ? 'Output truncated' : stage.stop === 'final-response' ? '' : stage.stop;
    const notes = [stage.reused && run.mode === 'live' && !stage.dispatched ? 'Reused · no new charge' : '', status, stage.reasoningLimitReached ? 'Reasoning cap reached' : ''].filter(Boolean);
    return [{ text: stage.role === 'adjudicator'
      ? code(run.results.find(r => r.stages.includes(stage)).profile) + ' adjudicator' : roles[stage.role] ?? stage.role, sub: notes.join(' · ') }, n(usage?.input), n(usage?.reasoning), n(usage?.response),
      { text: n(usage?.total), sub: usage?.output != null && usage.reasoning == null ? count(usage.output) + ' combined output' : '' }];
  }));
  set('token-help', calls.length ? 'Each call appears once. Total includes input, reasoning and response. A dash means the provider did not report that detail.'
    : 'The decision check uses no model tokens.');
}

function renderCosts(run) {
  const { results, mode } = run;
  const usage = executionCosts(run);
  renderTokens(run);
  byId('usage').hidden = mode === 'offline';
  table('costs', ['Profile', 'Agents', 'Calls', 'Tokens', 'Call time', 'Checks matching reference'], results.map(r => {
    const { profile, cost, timing, headline } = r;
    const comparison = (kind, fallback) => r.versus
      ? Object.entries(r.versus).filter(([,d])=>Number.isFinite(d[kind]))
        .map(([name,d])=>change(d[kind])+' vs '+name).join(' · ')
      : change(fallback);
    const rows = [{ expected: r.referenceDecision?.status, status: r.baseline.decision.status },
      ...r.checks.map(c => ({ expected: c.reference?.status, status: c.verdict.status }))];
    const checked = rows.filter(row => ['PASS','FAIL'].includes(row.expected) && ['PASS','FAIL'].includes(row.status));
    const matches = checked.filter(row => row.status === row.expected).length;
    const accuracy = headline.cannotComplete ? 'Incomplete' : !checked.length ? 'Unconfirmed'
      : matches + '/' + checked.length + (checked.length < rows.length ? ' · ' + (rows.length - checked.length) + ' unchecked' : '');
    return [code(profile), r.stages.some(s => s.dispatched == null) ? 'Unknown' : String(new Set(r.stages.filter(s => s.dispatched || s.reused).map(s => s.role)).size),
      count(cost.standalone.calls), count(cost.standalone.tokens) + comparison('tokens',cost.changePercent),
      timing?.elapsedMs ? count(timing.elapsedMs) + ' ms' + comparison('time',timing.changePercent) : '—', accuracy];
  }));
  set('ledger-title', mode === 'captured' ? 'Original trial costs · replay adds no calls' : 'Execution summary');
  const metrics = [['Total calls', count(usage.total.calls)], ['Total tokens', count(usage.total.tokens)]];
  const timing = executionTiming(executionStages(run));
  if (timing) metrics.push(['Combined call time', count(timing.aggregateMs) + ' ms'],
    ['Elapsed incl. queue', count(timing.wallMs) + ' ms']);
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
    + (results.length > 1 ? '. Savings count each shared call once and exclude the agent under test and result review.' : '')
    + (run.status === 'incomplete' ? ' Includes attempted calls. Incomplete profiles have no performance comparison.' : ''));
}

function renderResults(run) {
  const { answer: a, results, reference, subject } = run;
  const live = run.mode === 'live';
  const captured = run.mode === 'captured';
  byId('response').hidden = false;
  byId('evidence-guide').hidden = false;
  renderTask(run.request);
  set('source', captured ? 'Saved live comparison · offline replay' : live ? (run.sourceRunId ? 'Saved reply · new assessment' : subject ? 'Fresh reply · live test' : 'Prepared reply · new test') : 'Prepared reply · scripted control');
  set('reply-title', (run.sourceRunId ? 'Previously generated reply' : run.subject ? 'New ' + agentRole.toLowerCase() + ' reply' : replyName(run.replyId)) + ' · requirement checks');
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
  set('note', !live ? 'Scripted testers accept every field. This isolates deterministic checks. No model calls or evidence for test complexity.'
    : incomplete ? 'Run incomplete. A stopped or unresolved check cannot establish a verification failure.'
    : !reference ? 'Fresh reply without an independent reference. Correctness of the testers is unconfirmed.'
    : selected()?.oracle?.status === 'Confirmed' ? 'Compared with the confirmed reference for this case.'
    : 'Compared with a provisional hand-written reference. Inspect any differences below.');
  set('evidence', json(run));
  byId('download').hidden = !live;
  if (live) byId('download').href = '/runs/' + run.id + '.json';
  for (const id of ['matrix', 'findings', 'reference', 'costs', 'extra']) byId(id).replaceChildren();
  byId('usage').hidden = !live && !captured;
  renderOverview(run);
  renderCosts(run);
  if (live && executionStages(run).some(stage => stage.httpStatus === 429)) {
    set('note', 'The provider declined a call (HTTP 429). Another run may be using the model. Wait for the slot to clear before starting a new test. This interruption provides no verification verdict for that call.');
  }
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
        detail.append(el('p', 'TP3 · Initial tester ' + check.independent[0].status),
          el('p', 'Blind assessment · ' + check.independent[1].status + ' · ' + check.independent[1].reason));
        if (check.disagreement) detail.append(el('p', 'Reconciliation · ' + raw.status + ' · ' + raw.reason));
      } else detail.append(el('p', profileCode(i) + ' · ' + raw.status + ' · ' + raw.reason));
      if (differences?.includes(field)) {
        detail.append(el('p', profileCode(i) + ' differs from the reference. Check the wording and evidence.'));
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
    display.id = 'experiment-' + experiment.trial;
    const label = { 'derived-evidence': 'Feasible plans', 'claim-check': 'Revised instructions',
      validation: 'Repeat with current response settings', matched: 'Compare at the same setting' }[experiment.trial];
    panel.append(el('summary', 'TP3 experiment · ' + label + ' · ' + original.headline.verdict + ' → ' + verdict),
      el('p', 'Projected level for this recorded pair · ' + projection + '. The active test complexity level is unchanged.'),
      el('p', withTable
        ? 'Original instructions. The blind tester and reconciler also see an unranked list of feasible plans at the original terms.'
        : experiment.trial === 'matched' ? 'Compare the effect of one change with everything else held fixed at each setting.'
        : 'Same first tester. The blind tester and reconciler check the scope of claims and look for valid exceptions.'),
      display);
    if (experiment.review) {
      const { status, analysis, checks } = experiment.review;
      const disputed = checks.filter(c => c.referenceConflict).map(c => c.field);
      const finding = disputed.length ? 'Reference disputed on ' + disputed.join(', ') : status;
      panel.append(el('p', 'RP1 on this revision · ' + finding + ' · Analysis ' + analysis.status));
      for (const check of checks.filter(c => c.referenceConflict || c.reason)) {
        panel.append(el('p', check.label + ' · TP3 ' + check.profileStatus + ' · RP1 ' + check.reviewStatus + ' · ' + check.explanation));
      }
      if (analysis.reliabilityWarning) panel.append(el('p', analysis.reliabilityWarning));
    }
    for (const check of checks) {
      if (check.field !== 'explanation' && !check.disagreement) continue;
      panel.append(el('p', check.field + ' · Blind assessment · ' + check.independent[1].reason));
      if (check.review) panel.append(el('p', 'Reconciliation · ' + check.review.reason));
    }
    if (headline.cannotComplete) panel.append(el('p', 'No conclusive verdict · ' + stages.at(-1).stop));
    panel.append(el('p', 'Standalone TP3 · ' + cost.calls + ' calls · ' + (cost.tokens ?? 'unknown') + ' tokens'
      + change(tokenChange) + (timeChange == null ? '' : ' · Elapsed time' + change(timeChange))));
    const evidence = el('details', '');
    evidence.append(el('summary', 'Exact revision inputs and findings'), el('pre', json(stages)));
    panel.append(evidence);
    byId('findings').append(panel);
    table(display.id, ['Requirement', 'Reference', 'Current TP3', 'Revision'], checks.map(c => [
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
  const rerun = captured && !classification && menu.wording.find(r => (r.originalReplyId ?? r.replyId) === run.replyId);
  if (rerun) {
    const compare = el('details', '');
    const field = rerun.changedField ?? 'nextStep';
    const rule = rerun.request.requirements.find(r => r.field === field);
    const status = r => r.results.slice(1).map(p => p.checks.find(c => c.field === rule.field).verdict.status);
    const names = ['TP1', 'TP2', 'TP3'];
    if (rerun.changedField) {
      compare.append(el('summary', 'Follow-up · clarified ' + rule.label.toLowerCase()),
        el('p', 'Same task, inventory and requirements. Only the wording of the reply changed. The original level is unchanged.'),
        el('p', rerun.answer[field]));
    } else {
      compare.append(el('summary', 'Follow-up · clarified next action'),
        el('p', 'Same reply and inventory. Only the wording of the requirement changed. This separate trial does not change the original case group.'),
        el('p', rule.description));
    }
    compare.append(el('p', names.map((name, i) => name + ' ' + status(run)[i] + ' → ' + status(rerun)[i]).join(' · ')));
    for (const result of rerun.results.filter(r => r.baselineReview)) {
      const v = result.baselineReview;
      const label = v.checks.some(c => c.referenceConflict) ? 'Reference disputed' : v.status;
      compare.append(el('p', 'RP1 on ' + code(result.profile) + ' · ' + label + ' · Analysis ' + v.analysis.status));
    }
    compare.append(el('pre', json(rerun)));
    byId('findings').append(compare);
  }
  for (const r of results.filter(r => r.verification || r.baselineReview)) {
    const v = r.verification ?? r.baselineReview;
    const detail = reviewDetails(v);
    detail.querySelector('summary').textContent = 'RP1 · Review of ' + code(r.profile) + (r.baselineReview ? ' · Saved baseline' : '');
    if (r.baselineReview) detail.append(el('p', 'Recorded separately. Review calls are excluded from the original trial costs.'));
    const analysis = v.analysis;
    for (const attempt of analysis?.attempts ?? []) detail.append(el('p',
      'Reliability and coverage · ' + analysis.status + ' · ' + usageText(attempt.usage) + ' · ' + attempt.elapsedMs + ' ms'));
    if (analysis?.diagnosis) detail.append(el('h4', 'Reliability'), el('p', analysis.diagnosis.reliability.finding),
      el('h4', 'Test coverage'), el('p', analysis.diagnosis.adequacy.finding));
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
let reviewEnabled = true;
let selectedTarget;
function syncPlan() {
  const list = indices();
  const fresh = byId('reply').value === 'fresh';
  const compare = comparing();
  const valid = !compare || list.length >= 2;
  const review = byId('review');
  const rp = byId('review-profile');
  const prior = compare ? selectedTarget : '';
  review.replaceChildren();
  if (menu.resultReviewEnabled) for (const i of list.filter(Boolean)) {
    const p = menu.profiles[i];
    review.add(new Option(optionLabel(i), p.id));
  }
  if ([...review.options].some(o => o.value === prior)) review.value = prior;
  const eligible = review.options.length > 0;
  rp.disabled = running || !eligible;
  rp.value = eligible && reviewEnabled ? 'rp1' : '';
  review.disabled = running || !rp.value;
  byId('review-target').hidden = !rp.value || review.options.length < 2;
  const plan = callPlan(list, fresh, rp.value);
  set('reply-help', fresh
    ? 'When you run the test, the ' + agentRole.toLowerCase() + ' answers this request once. Every selected profile checks that same answer. It has no pre-written reference.'
    : classification ? 'Use a prepared reply with a reference verdict. The classifier is skipped.'
    : 'A is the prepared correct answer. B contains a deliberate defect. Both have reference verdicts and skip the scheduler.');
  byId('single').hidden = compare;
  byId('multi').hidden = !compare;
  set('setup', compare ? 'Compare profiles' : 'Single test');
  set('mode-help', compare ? 'Each selected profile judges the same reply. A new reply is generated once.'
    : 'Only the selected profile runs. Saved results show the profiles used at the time.');
  set('strategy', !valid ? 'Choose at least two profiles.' : compare
    ? (list.filter(Boolean).length > 1 ? 'One tester is shared. Each profile includes its full cost. ' : '')
      + (list.filter(i => profileCatalogue[i].stages.includes('independent')).length > 1
        ? 'The second blind read and matching solver or challenger reports are shared. Each TP4 and TP5 configuration has its own adjudicator.'
        : list.includes(3) ? 'TP3 never sees TP2’s review.' : '')
    : profileCatalogue[list[0]].description);
  set('review-help', !menu.resultReviewEnabled ? 'A review adapter is required.'
    : !eligible ? 'Select a testing agent to enable RP1. TP0 checks the decision locally.'
    : rp.value ? 'RP1 checks ' + code({ id: review.value }) + ' independently, then assesses reliability. Up to two extra calls.'
    : 'The separate Review Agent will not run.');
  set('budget', valid ? (plan.maximum ? 'Up to ' + plan.maximum + (plan.maximum === 1 ? ' call' : ' calls') : '0 calls · local check') : 'Select more profiles');
  const parts = [[agentRole, plan.subject], ['Initial tester', plan.tester], ['TP2 reviewer', plan.reviewer],
    ['Blind tester', plan.blind], ['TP3 reconciliation if needed', plan.reconciliation],
    ['Solver', plan.solver], ['Challenger', plan.challenger], ['Witness check', plan.witness],
    ['Supporting evidence', plan.support], ['Contrary evidence', plan.opposition], ['Adjudicators', plan.adjudicators], ['RP1 review', plan.resultsReview]];
  set('breakdown', valid && plan.maximum ? parts.filter(([,n]) => n).map(([name,n]) => name + ' ' + n).join(' · ')
    + ' · ' + count(menu.perCallLimit) + ' total tokens per call · ' + count(menu.profileOutputLimit)
    + ' per assessment response · no retries' : '');
  byId('live').hidden = !menu.liveEnabled && plan.maximum > 0;
  byId('offline').hidden = menu.liveEnabled || !plan.maximum;
  const consent = byId('consent');
  consent.parentElement.hidden = !plan.maximum;
  byId('run').disabled = running || !valid || Boolean(plan.maximum && (!menu.liveEnabled || !consent.checked));
  set('run', compare ? 'Compare selected profiles' : 'Run ' + profileCode(list[0]));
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
  else params.set('profile', profileCode(indices()[0]));
  if (currentLevel() === 'all') params.set('level', 'all');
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
  return c.state === 'Observed' ? testComplexityLabel(c.level) : c.state === 'Lower bound' ? testComplexityLabel(c.level) + '+' : c.state;
}
const currentLevel = () => byId('levels').querySelector(':checked')?.value;
const casesAt = id => id === 'all' ? menu.cases : menu.cases.filter(item => item.complexity.group === id);

function caseWarnings() {
  const list = indices();
  const rows = caseIssueLabels(selected().complexity, list);
  const notice = byId('case-issues');
  notice.className = rows.length ? 'flag' : 'muted';
  notice.replaceChildren();
  if (!list.length) notice.textContent = 'Select profiles to see known verification issues.';
  else if (!rows.length) notice.textContent = 'No issues recorded for ' + list.map(profileCode).join(', ') + '.';
  else {
    for (const { profile, byVerdict } of rows) {
      for (const { label, replies } of byVerdict) {
        notice.append(el('div', profile + ' · ' + label + ' · ' + replies.map(replyName).join(', ')));
      }
    }
    const link = el('a', 'View case history');
    link.href = '#case-evidence';
    notice.append(link);
  }
}

function filterCases(preferred) {
  const list = indices();
  const decisionOnly = !comparing() && list[0] === 0;
  const eligible = item => item.requirements.length > 0 || decisionOnly;
  if (!casesAt(currentLevel()).some(eligible)) byId('levels').querySelector('[value=all]').checked = true;
  const level = currentLevel();
  const group = casesAt(level);
  const description = menu.complexityGroups.find(g => g.id === level)?.description;
  const profiles = list.map(profileCode).join(', ');
  const flagged = el('optgroup', '');
  const clear = el('optgroup', '');
  const unsupported = el('optgroup', '');
  flagged.label = 'Known issues · ' + profiles;
  clear.label = list.length ? 'No recorded issues · ' + profiles : 'Choose testing profiles';
  unsupported.label = 'Requires TP0 alone';
  for (const item of group) {
    const rows = caseIssueLabels(item.complexity, list);
    const details = rows.map(r => comparing() ? r.profile + ' ' + r.label.toLowerCase() : r.label).join(' · ');
    const option = new Option(levelText(item.complexity) + ' · ' + item.title
      + (details && eligible(item) ? ' · ' + details : ''), item.caseId);
    option.disabled = !eligible(item);
    const section = option.disabled ? unsupported : details ? flagged : clear;
    section.append(option);
  }
  const count = flagged.childElementCount + clear.childElementCount;
  set('case-level-description', count + (count === 1 ? ' case' : ' cases')
    + (list.length ? ' · ' + flagged.childElementCount + ' with known issues for ' + profiles : '')
    + (description ? '. ' + profileLabel(description) : '.'));
  const scenario = byId('scenario');
  scenario.replaceChildren(...[flagged, clear, unsupported].filter(g => g.childElementCount));
  const prior = group.find(c => c.caseId === preferred && eligible(c));
  scenario.value = (prior ?? group.find(eligible)).caseId;
}

function populateCases(caseId, level = currentLevel()) {
  // Direct links and newly scored cases follow the case's current evidence group.
  const item = menu.cases.find(c => c.caseId === caseId);
  const selectedLevel = level === 'all' ? 'all' : item?.complexity.group ?? 'all';
  const options = [{ id: 'all', label: 'All' }, ...menu.complexityGroups];
  byId('levels').replaceChildren(...options.map(({ id, label, description }) => {
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'case-complexity';
    radio.value = id;
    radio.checked = id === selectedLevel;
    const total = casesAt(id).length;
    radio.disabled = running || !total;
    radio.dataset.empty = String(!total);
    const option = el('label', '');
    option.title = (total ? '' : 'No cases in this group. ') + (profileLabel(description) ?? 'All cases');
    option.append(radio, classification ? label : label + ' (' + total + ')');
    return option;
  }));
  filterCases(caseId);
}

function showCase(reply, trial) {
  const item = selected();
  const c = item.complexity;
  const labelOnly = !item.requirements.length;
  caseWarnings();
  set('complexity', 'Test complexity · ' + levelText(c) + (c.pilot && c.level ? (c.pilot.provisional ? ' · Provisional' : ' · Confirmed') : ''));
  set('coverage', labelOnly ? 'This case checks the decision label only.' : classification ? item.replies.length + ' prepared replies.'
    : c.pilot ? 'TP4 history · ' + c.pilot.covered + ' of ' + c.pilot.required + ' affected replies assessed. '
      + c.pilot.completed + ' completed trials · ' + c.pilot.wrong + ' wrong verdicts · ' + c.pilot.incomplete + ' incomplete.'
    : c.covered + ' of ' + c.required + ' replies with complete live comparisons. ' + c.trials + ' distinct trials.');
  renderHistory(item, levelText(c));
  byId('reply').replaceChildren(...item.replies.map((r, i) => new Option(classification ? replyName(r.id)
    : i ? 'B · Prepared reply with a defect' : 'A · Prepared correct reply', r.id)));
  if (menu.liveEnabled || reply === 'fresh') byId('reply').add(new Option('Generate a new ' + agentRole.toLowerCase() + ' reply', 'fresh'), 0);
  if ([...byId('reply').options].some(o => o.value === reply)) byId('reply').value = reply;
  else if (classification) {
    const recorded = menu.captures.find(r => r.caseId === item.caseId);
    if (recorded) byId('reply').value = recorded.replyId;
  } else byId('reply').value = menu.liveEnabled ? 'fresh' : item.replies[1].id;
  const saved = menu.history.filter(r => r.caseId === item.caseId);
  byId('saved').hidden = !saved.length;
  byId('history').replaceChildren(new Option('Select saved run', ''), ...saved.map(r =>
    new Option(r.startedUtc.slice(0, 19).replace('T', ' ') + ' UTC · '
      + (r.profileIds?.map(id => code({ id })).join(', ') ?? 'TP0–TP3') + ' · ' + r.status, r.id)));
  showReply(trial);
}

function busy(value) {
  running = value;
  for (const field of document.querySelectorAll('select, input')) field.disabled = value || field.dataset.empty === 'true';
  syncPlan();
}

async function displaySaved(id, run) {
  if (!id) return showReply();
  const saved = menu.history.find(r => r.id === id && r.caseId === selected().caseId);
  if (!saved) throw new Error('Saved run unavailable.');
  const data = run ?? await request('/runs/' + id + '.json');
  showCase(data.subject || data.sourceRunId ? 'fresh' : data.replyId);
  byId('history').value = id;
  byId('recordings').hidden = true;
  history.replaceState(null, '', location.href + '&run=' + id);
  renderResults(data);
}

byId('agent').onchange = event => location.assign(event.target.value + (comparing() ? '?mode=compare' : ''));
function changeSelection() {
  const prior = byId('scenario').value;
  filterCases(prior);
  if (byId('scenario').value !== prior) return showCase();
  caseWarnings();
  resetConsent();
  const url = new URL(location.href);
  if (currentLevel() === 'all') url.searchParams.set('level', 'all');
  else url.searchParams.delete('level');
  if (comparing()) {
    url.searchParams.set('mode', 'compare');
    url.searchParams.delete('profile');
  } else {
    url.searchParams.delete('mode');
    url.searchParams.set('profile', profileCode(indices()[0]));
  }
  history.replaceState(null, '', url);
}
byId('levels').onchange = changeSelection;
byId('scenario').onchange = () => showCase();
byId('reply').onchange = () => showReply();
byId('source-choice').onchange = event => showReply(event.target.value);
for (const control of document.querySelectorAll('input[name=mode], #profile, #profiles')) {
  control.addEventListener('change', changeSelection);
}
byId('review').onchange = () => { selectedTarget = byId('review').value; resetConsent(); };
byId('review-profile').onchange = () => {
  reviewEnabled = Boolean(byId('review-profile').value);
  resetConsent();
};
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
        confirmLive: byId('consent').checked, reviewProfile: byId('review-profile').value ? byId('review').value : undefined }) });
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
  for (const [i, { name, description }] of profileCatalogue.entries()) {
    const label = el('label', '');
    label.className = 'choice';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = i < 4; // Opt in to extra calls. Keep the original comparison default.
    input.value = i;
    const info = el('span', profileCode(i) + ' · ' + name);
    info.append(el('small', description));
    label.append(input, info);
    byId('profiles').append(label);
  }
  if (query.get('mode') === 'compare') document.querySelector('input[value=compare]').checked = true;
  const initialCase = query.get('case') ?? (classification ? menu.captures[0]?.caseId : null);
  const labelOnly = menu.cases.find(c => c.caseId === initialCase)?.requirements.length === 0;
  if (labelOnly) document.querySelector('input[value=single]').checked = true;
  byId('profile').replaceChildren(...menu.profiles.map((p, i) => new Option(optionLabel(i), i)));
  const target = profileCatalogue.findIndex(p => p.code === query.get('profile'));
  byId('profile').value = labelOnly ? '0' : String(target >= 0 ? target : 1);
  populateCases(initialCase, query.has('case') ? query.get('level') : 'all');
  set('sample', menu.estimates.replies + ' recorded TP0–TP3 trials. TP0 makes no model calls. TP4 uses up to four calls per configuration. TP5 uses up to five. Estimates cover TP0–TP3.');
  for (const { name, average, changePercent, timeChangePercent } of Object.values(menu.estimates.profiles).slice(1)) {
    const line = el('p', profileLabel(name) + ' · ≈' + count(average) + ' tokens' + change(changePercent));
    line.append(el('small', profileLabel(name) === 'TP1' ? 'Time baseline' : 'Elapsed time' + change(timeChangePercent)));
    byId('estimates').append(line);
  }
  byId('live').hidden = !menu.liveEnabled;
  byId('offline').hidden = menu.liveEnabled;
  showCase(query.get('reply'), query.get('trial'));
  if (query.has('run')) await displaySaved(query.get('run'));
} catch (e) { progress(e.message); }
