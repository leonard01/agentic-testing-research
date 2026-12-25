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
      const { text, sub, style } = typeof value === 'object' ? value : { text: value };
      cell.textContent = text;
      if (sub) cell.append(el('small', sub));
      if (style) cell.className = style;
    }
  }
  byId(id).replaceChildren(table);
}

function renderTask({ input: { request, constraints: c, records, policy }, requirements }) {
  set('request', request);
  set('constraints', c.sessions.map(s => s.name + ' (' + s.equipment + ')').join(' → ') + ' · ' + c.people + ' people · '
    + c.start + '–' + c.finish + ' · £' + c.budget + ' maximum' + (c.sessions.length > 1 ? ' · ' + c.minBreak + '–' + c.maxBreak + ' min break' : ''));
  set('inventory', records.length + ' slots and selection rules');
  table('slots', ['ID', 'Venue', 'Session', 'Time', 'Seats', 'Equipment', 'Fee', 'Status'], records.map(r =>
    [r.id, r.venue, r.session, r.start + '–' + r.end, r.seats, r.equipment.join(', '), '£' + r.fee, r.status]));
  list('rules', policy);
  list('requirements', requirements.map(r => r.label + ' · ' + r.description));
}

function renderResults(run) {
  const { answer: a, results, reference, subject } = run;
  const live = run.mode === 'live';
  const captured = run.mode === 'captured';
  byId('response').hidden = false;
  renderTask(run.request);
  set('source', captured ? 'Saved live comparison · offline replay' : live ? (subject ? 'Live scheduler and testers' : 'Prepared reply · live testers') : 'Prepared reply · scripted control');
  set('answer', a ? [format(a.decision), Array.isArray(a.plan) && !a.plan.length ? 'No slots' : Array.isArray(a.plan) ? a.plan.map(format).join(' → ') : format(a.plan),
    Number.isInteger(a.total) ? '£' + a.total : format(a.total)].join('  ·  ') : 'No usable reply');
  set('why', a ? format(a.explanation) : '');
  set('action', a ? 'Next step · ' + format(a.nextStep) : '');
  const incomplete = run.status === 'incomplete';
  set('note', captured ? 'Recorded live findings against provisional references. Replaying these judgments adds no calls or repeats.' : !live ? 'Scripted testers accept every field. This isolates deterministic checks. No model calls or evidence for case complexity.'
    : incomplete ? 'Run incomplete. A stopped or unresolved check cannot establish a verification failure.'
    : !reference ? 'Fresh reply without an independent reference. Correctness of the testers is unconfirmed.'
    : 'One paired trial against provisional hand-written references. A flagged difference needs inspection.');
  set('evidence', json(run));
  byId('download').hidden = !live;
  if (live) byId('download').href = '/runs/' + run.id + '.json';
  for (const id of ['matrix', 'findings', 'reference', 'costs', 'extra']) byId(id).replaceChildren();
  byId('usage').hidden = !live && !captured;
  if (!results.length) {
    set('reference', subject?.error || subject?.stop || 'No assessment.');
    return;
  }
  const cell = (status, expected, sub) => ({ text: status, sub, style: expected && ['PASS', 'FAIL'].includes(status)
    ? expected === status ? 'good' : 'bad' : '' });
  const rows = [{ field: 'decision', label: 'Decision' }, ...run.request.requirements].map(({ field, label }) => {
    const expected = reference?.[field].status;
    const detail = el('details', '');
    detail.append(el('summary', label + ' · evidence'));
    if (expected) detail.append(el('p', 'Reference · ' + expected + ' · ' + reference[field].reason));
    if (field !== 'decision') detail.append(el('p', 'Requirement · ' + run.request.requirements.find(r => r.field === field).description));
    const cells = results.map(({ baseline, checks }, i) => {
      if (field === 'decision') return cell(baseline.decision.status, expected);
      const check = checks.find(r => r.field === field);
      const { verdict, methods } = check;
      if (!i) return '—';
      const raw = methods.agentOnly;
      if (check.independent) {
        detail.append(el('p', 'PF3 · Shared PF1 finding ' + check.independent[0].status),
          el('p', 'Blind assessment · ' + check.independent[1].status + ' · ' + check.independent[1].reason));
        if (check.disagreement) detail.append(el('p', 'Reconciliation · ' + raw.status + ' · ' + raw.reason));
      } else detail.append(el('p', 'PF' + i + ' · ' + raw.status + ' · ' + raw.reason));
      if (results[i].differences?.includes(field)) {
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
  table('matrix', ['Requirement', 'Reference', 'PF0', 'PF1', 'PF2', 'PF3'], rows);
  set('reference', Object.values(reference ?? {}).find(r => r.status === 'FAIL')?.reason ?? reference?.decision.reason ?? '');
  if (!live && !captured) return;
  const experiments = captured ? menu.experiments.filter(r => r.replyId === run.replyId) : [];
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
  const audit = captured && menu.replacements.find(r => r.caseId === run.caseId);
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
  const rerun = captured && menu.wording.find(r => r.replyId === run.replyId);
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
  table('costs', ['Profile', 'Calls', 'Tokens', 'Elapsed'], results.map(({ cost, timing }, i) => ['PF' + i,
    cost.standalone.calls ?? '—', (cost.standalone.tokens ?? '—') + change(cost.changePercent),
    timing?.elapsedMs ? timing.elapsedMs + ' ms' + change(timing.changePercent) : '—']));
  const outside = subject ? ['Scheduler · ' + (subject.usage?.total ?? 'unknown') + ' tokens'] : [];
  for (const r of results.filter(r => r.verification)) {
    const v = r.verification;
    outside.push('Review · ' + [v.stage, ...v.analysis.attempts].map(s => s.usage?.total ?? 'unknown').join(' + ') + ' tokens');
    const detail = el('details', '');
    detail.append(el('summary', 'Result review · ' + r.profile.label + ' · ' + v.status), el('p', v.reason),
      el('p', v.analysis.diagnosis?.recommendation ?? v.analysis.reason));
    byId('findings').append(detail);
  }
  set('extra', 'Standalone profile costs. Changes compare with the previous profile. The actual trial shares PF1 once. ' + outside.join(' · '));
}

function resetConsent() {
  byId('consent').checked = false;
  byId('run').disabled = true;
  const max = 4 + Number(byId('reply').value === 'fresh') + (byId('review').value ? 2 : 0);
  set('budget', 'Up to ' + max + ' calls · ' + menu.perCallLimit.toLocaleString() + ' tokens per call · no retries');
}

function showReply(requestedSource) {
  progress('');
  resetConsent();
  byId('history').value = '';
  const item = selected();
  const id = byId('reply').value;
  const captures = menu.captures.filter(r => r.replyId === id);
  const sources = byId('source-choice');
  sources.replaceChildren(...captures.map(r => new Option('Saved live · ' + r.trial, r.trial)),
    new Option('Scripted acceptance control', 'offline'));
  if ([...sources.options].some(o => o.value === requestedSource)) sources.value = requestedSource;
  const capture = captures.find(r => r.trial === sources.value);
  history.replaceState(null, '', '/workshops?case=' + item.caseId + '&reply=' + id
    + (captures.length ? '&trial=' + sources.value : ''));
  byId('recordings').hidden = !captures.length;
  if (capture) renderResults(capture);
  else if (id === 'fresh') {
    renderTask(item);
    byId('response').hidden = true;
  } else renderResults(menu.controls.find(r => r.replyId === id));
}

function populateCases(caseId) {
  byId('scenario').replaceChildren(...menu.cases.map(({ title, caseId, complexity: c }) => {
    const level = c.state === 'Observed' ? 'C' + c.level : c.state === 'Lower bound' ? 'C' + c.level + '+'
      : c.state === 'Mixed results' ? 'Mixed' : c.state;
    return new Option(level + ' · ' + title, caseId);
  }));
  if (menu.cases.some(c => c.caseId === caseId)) byId('scenario').value = caseId;
}

function showCase(reply, trial) {
  const item = selected();
  const c = item.complexity;
  set('complexity', 'Case complexity · ' + (c.state === 'Observed' ? 'C' + c.level : c.state === 'Lower bound' ? 'C' + c.level + ' or higher' : c.state));
  set('coverage', c.covered + ' of ' + c.required + ' replies with complete live comparisons. ' + c.trials + ' distinct trials.');
  set('issues', json(c.observations));
  byId('reply').replaceChildren(...item.replies.map((r, i) => new Option(i ? 'B · Modified reply' : 'A · Matched control', r.id)));
  if (menu.liveEnabled || reply === 'fresh') byId('reply').add(new Option('New scheduler response', 'fresh'));
  if ([...byId('reply').options].some(o => o.value === reply)) byId('reply').value = reply;
  else byId('reply').selectedIndex = 1;
  const saved = menu.history.filter(r => r.caseId === item.caseId);
  byId('saved').hidden = !saved.length;
  byId('history').replaceChildren(new Option('Select live run', ''), ...saved.map(r =>
    new Option(r.startedUtc.slice(0, 19).replace('T', ' ') + ' UTC · ' + r.status, r.id)));
  showReply(trial);
}

function busy(value) {
  for (const node of document.querySelectorAll('select, input')) node.disabled = value;
  byId('run').disabled = value || !byId('consent').checked;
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

byId('agent').onchange = event => location.assign(event.target.value);
byId('scenario').onchange = () => showCase();
byId('reply').onchange = () => showReply();
byId('source-choice').onchange = event => showReply(event.target.value);
byId('review').onchange = resetConsent;
byId('consent').onchange = event => { byId('run').disabled = !event.target.checked; };
byId('history').onchange = async event => {
  busy(true);
  try { await displaySaved(event.target.value); } catch (e) { progress(e.message); } finally { busy(false); }
};
byId('run').onclick = async () => {
  const id = crypto.randomUUID();
  busy(true);
  progress('Running one paired comparison…');
  try {
    const run = await request('/api/workshops/run', { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-UI-Session': document.querySelector('meta[name=ui-session]').content },
      body: JSON.stringify({ id, caseId: selected().caseId, replyId: byId('reply').value, mode: 'live',
        confirmLive: byId('consent').checked, reviewProfile: byId('review').value || undefined }) });
    menu = await request('/api/workshops');
    populateCases(run.caseId);
    await displaySaved(id, run);
    progress(run.saveWarning ?? 'Saved locally · ' + run.status);
  } catch (e) { progress(e.message); } finally { resetConsent(); busy(false); }
};

try {
  menu = await request('/api/workshops');
  const query = new URLSearchParams(location.search);
  populateCases(query.get('case'));
  set('sample', menu.estimates.replies + ' recorded trials on ' + new Set(menu.captures.map(r => r.replyId)).size
    + ' distinct replies. Changes compare with the previous profile. PF0 makes no model calls.');
  for (const { name, average, changePercent, timeChangePercent } of Object.values(menu.estimates.profiles).slice(1)) {
    const line = el('p', name + ' · ≈' + average.toLocaleString() + ' tokens' + change(changePercent));
    line.append(el('small', name === 'PF1' ? 'Time baseline' : 'Elapsed time' + change(timeChangePercent)));
    byId('estimates').append(line);
  }
  byId('live').hidden = !menu.liveEnabled;
  byId('offline').hidden = menu.liveEnabled;
  byId('review').add(new Option('Off', ''));
  if (menu.resultReviewEnabled) for (const p of menu.profiles.slice(1)) byId('review').add(new Option(p.label, p.id));
  showCase(query.get('reply'), query.get('trial'));
  if (query.has('run')) await displaySaved(query.get('run'));
} catch (e) { progress(e.message); }
