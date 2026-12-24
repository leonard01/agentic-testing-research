import { assessTestVerdict, blindSpotResultSteps, explainBlindSpotVerdict, replyVerificationLabel } from './blind-spot-verdict.mjs';
import { limitCaseOptions } from './case-options.mjs';
import { currentVerificationLabel, reviewDetails } from './result-verification-view.mjs';

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function jsonPanel(title, value) {
  const section = element('section', undefined, 'inspection-panel');
  section.append(element('h3', title), element('pre', typeof value === 'string' ? value : JSON.stringify(value, null, 2)));
  return section;
}

function verdictLine(label, verdict) {
  const citations = verdict.evidence?.length ? ' Records ' + verdict.evidence.join(', ') + '.' : '';
  return element('p', label + ' · ' + verdict.status + ' · ' + verdict.reason + citations);
}

function headingWithHelp(label, explanation) {
  const row = element('div', undefined, 'result-heading');
  const help = element('details', undefined, 'result-help');
  const icon = element('summary', '?');
  icon.setAttribute('aria-label', 'Help with ' + label.toLowerCase().replace(/\?$/, ''));
  help.append(icon, element('p', explanation));
  row.append(element('p', label, 'muted'), help);
  return row;
}

function renderStep(step, run, enhanced, highlighted = false) {
  const panel = element('section', undefined, 'inspection-panel' + (highlighted ? ' first-result-check' : ''));
  if (highlighted) panel.append(element('p', 'Check to look at first', 'muted'));
  if (step.kind === 'execution') {
    const title = { subject: 'Customer service agent could not complete', tester: 'Tester could not complete',
      reviewer: 'Reviewer could not complete' }[step.stage.role];
    panel.append(element('h3', title), element('p', step.stage.error));
    return panel;
  }
  if (step.kind === 'decision') {
    panel.append(element('h3', 'Decision label · ' + run.baseline.decision.status),
      element('p', 'Expected ' + run.baseline.expectedDecision + ' · Received ' + (run.baseline.decisionInput?.decision ?? 'none')));
    return panel;
  }
  const { check } = step;
  const { verdict, error } = check;
  panel.append(element('h3', check.label + ' · ' + (error ?? verdict?.status ?? 'Unresolved')),
    element('p', check.description));
  if (check.reference) panel.append(verdictLine('Saved reference', check.reference));
  const quote = enhanced ? check.finding?.quote ?? run.answer?.[check.field] : run.answer?.[check.field];
  if (typeof quote === 'string' && quote) panel.append(element('blockquote', quote));
  if (verdict) panel.append(verdictLine(enhanced ? 'Profile verdict' : 'Decision-only coverage', verdict));
  if (enhanced && check.verifiedFact) {
    panel.append(verdictLine('Fact verified from the records', check.verifiedFact));
    panel.append(element('p', 'The profile keeps the tester’s judgment for the full requirement.', 'muted'));
  }
  if (check.reviewAction) {
    panel.append(verdictLine('Initial profile check (PF1)', check.initialVerdict));
    if (check.initialFinding) panel.append(element('blockquote', check.initialFinding.quote),
      verdictLine('Tester', { status: check.initialFinding.verdict, reason: check.initialFinding.rationale,
        evidence: check.initialFinding.recordIds }));
    panel.append(verdictLine('Reviewer · ' + check.reviewAction, check.methods.agentOnly));
  } else if (enhanced && check.methods?.agentOnly && verdict?.source !== 'testing-agent') {
    panel.append(verdictLine('Original tester judgment', check.methods.agentOnly));
  }
  return panel;
}

function historyHeadline(history) {
  if (!history?.total) return 'No verified examples';
  const issues = [];
  if (history.falsePasses) issues.push('Known false pass');
  if (history.falseFails) issues.push('Known false fail');
  if (issues.length) return issues.join(' · ');
  return history.matches ? 'Matched saved references' : 'No conclusive verdicts';
}

function renderRun(container, run, examples, history, knownFailure, pendingRecheck, openExample) {
  const card = element('article', undefined, 'panel');
  const saved = run.mode === 'saved';
  const enhanced = run.profile.id !== 'decision-only';
  card.append(element('h2', saved ? 'Saved reply' : 'Fresh reply from the agent under test'),
    element('p', run.title + ' · ' + run.profile.label, 'muted'));
  const explanation = explainBlindSpotVerdict(run);
  const headline = assessTestVerdict(run.baseline, explanation.rows, run.referenceDecision, !enhanced,
    Boolean(run.baseline) && run.status !== 'stopped');
  const verification = replyVerificationLabel(headline.referenceStatus);
  if (verification) {
    card.append(element('p', 'Saved reply reference · ' + verification, 'muted'));
  }
  const verdicts = element('div', undefined, 'result-headlines');
  const assessment = headline.cannotComplete ? 'Unresolved'
    : headline.assessment === 'Not established' ? 'Not independently checked' : headline.assessment;
  for (const [label, value, help] of [
    ['Test result', headline.verdict, 'Pass or Fail from the selected testing profile. Pass means its required checks passed. Fail can mean a check found a problem or could not complete.'],
    ['Current verification', currentVerificationLabel(headline), 'The profile’s result compared with the available reference for this exact reply.'],
    ['Review agent', run.verification?.status ?? 'Not verified', 'A separate agent makes its own judgment. Verified means its conclusions agree with the profile at the decision and requirement levels.'],
  ]) {
    const cell = element('div', undefined, 'verdict-summary');
    cell.append(headingWithHelp(label, help), element('h3', value));
    if (label === 'Current verification') cell.append(element('p', assessment, 'muted'));
    if (label === 'Test result' && (knownFailure || pendingRecheck)) {
      const issue = knownFailure ?? pendingRecheck;
      const warning = element('div', undefined, 'blind-spot-notice');
      const link = element('a', knownFailure ? 'See recorded failure' : 'Open reply to recheck');
      const params = new URLSearchParams({ case: run.caseId, reply: issue.replyId });
      if (issue.attemptId) params.set('attempt', issue.attemptId);
      link.href = '/request-results?' + params;
      warning.append(element('strong', knownFailure ? 'Known verification failure on this case' : 'Current profile needs a recheck on this case'), link);
      cell.append(warning);
    }
    if (label === 'Review agent' && run.verification) cell.append(reviewDetails(run.verification));
    verdicts.append(cell);
  }
  card.append(verdicts);
  if (!saved && history?.total) {
    const past = element('section', undefined, 'verdict-summary');
    past.append(element('p', 'Past results on this case', 'muted'), element('h3', historyHeadline(history)),
      element('p', history.source + ` · ${history.matches}/${history.total} matched · ${history.falsePasses} false passes · ${history.falseFails} false fails`, 'muted'));
    if (history.unresolved) past.append(element('p', `${history.unresolved} unresolved`, 'muted'));
    if (history.exampleText) past.append(element('blockquote', history.exampleText));
    const link = element('a', 'Show saved example');
    const params = new URLSearchParams({ case: run.caseId, reply: history.exampleId });
    if (history.attemptId) params.set('attempt', history.attemptId);
    link.href = '/request-results?' + params;
    past.append(link);
    card.append(past);
  }
  const steps = blindSpotResultSteps(run, explanation.rows);
  if (steps[0]?.priority < 4) card.append(renderStep(steps.shift(), run, enhanced, true));
  const summary = element('section', undefined, 'verdict-summary');
  summary.append(element('h3', explanation.title), element('p', explanation.explanation));
  const caseExample = examples.find(({ caseId, profileId }) => caseId === run.caseId && profileId === run.profile.id);
  if (!saved && caseExample && run.baseline && !history?.exampleId) {
    const link = element('a', 'Show a saved reply that exposes this gap');
    link.href = '#testing-saved-example';
    link.addEventListener('click', (event) => {
      event.preventDefault();
      openExample(caseExample.replyId, caseExample.caseId, caseExample.profileId);
    });
    summary.append(link);
  }
  card.append(summary);
  const known = run.knownBlindSpot ?? (saved && caseExample?.replyId === run.replyId ? caseExample : null);
  if (known) {
    const notice = element('div', undefined, 'blind-spot-notice');
    notice.append(element('strong', known.title), element('p', known.explanation));
    card.append(notice);
  }
  for (const step of steps) card.append(renderStep(step, run, enhanced));
  const inputs = element('div', undefined, 'inspection-columns');
  inputs.append(jsonPanel(saved ? 'Case input' : 'Request to agent under test', run.input),
    jsonPanel(saved ? 'Saved output' : 'Agent output', run.stages[0]?.outputText ?? run.answer ?? 'No reply received.'));
  const raw = element('details');
  raw.append(element('summary', 'Full request and agent output'), inputs);
  card.append(raw);
  if (run.stages.length) {
    const details = element('details');
    details.append(element('summary', run.capturedLive ? 'Saved live completions and token usage' : 'Live completions and token usage'));
    for (const stage of run.stages) {
      const role = { subject: 'Agent under test', tester: 'Tester', reviewer: 'Reviewer' }[stage.role];
      const usage = stage.usage ? stage.usage.input + ' input · ' + stage.usage.output + ' output · '
        + stage.usage.total + ' total tokens' : 'Token usage unavailable';
      details.append(element('p', role + ' · ' + stage.stop + ' · ' + usage
        + (stage.elapsedMs === undefined ? '' : ' · ' + stage.elapsedMs + ' ms')));
      if (stage.role !== 'subject') {
        const trace = element('details');
        const exchanges = element('div', undefined, 'inspection-columns');
        exchanges.append(jsonPanel(role + ' request', stage.input),
          jsonPanel(role + ' output', stage.outputText ?? stage.answer ?? 'No reply received.'));
        trace.append(element('summary', role + ' request and output'), exchanges);
        details.append(trace);
      }
    }
    card.append(details);
  }
  if (saved && enhanced) card.append(element('p', run.capturedLive
    ? 'Saved replay uses findings captured in a live run.' : 'Saved replay uses scripted tester findings.', 'muted'));
  if (run.saveWarning) card.append(element('p', run.saveWarning, 'fail'));
  const download = element('a', 'Download run evidence');
  download.href = '/runs/' + run.id + '.json';
  download.download = run.id + '.json';
  const permalink = element('a', 'Link to this run');
  permalink.href = '/?' + new URLSearchParams({ run: run.id });
  const links = element('div', undefined, 'actions');
  const comparison = element('a', 'Compare testing profiles for this reply');
  comparison.href = '/request-results?' + new URLSearchParams({ case: run.caseId, reply: run.replyId ?? run.id });
  links.append(download, permalink, comparison);
  card.append(links);
  container.replaceChildren(card);
}

export async function mountBlindSpotWorkflow(root, nonce) {
  const response = await fetch('/api/blind-spots', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load blind spot cases.');
  const menu = await response.json();
  const atLevel = (item, level) => item.comparisonLevel === level;
  for (const counter of root.querySelectorAll('[data-help-case-level]')) {
    const level = Number(counter.dataset.helpCaseLevel);
    const count = menu.cases.filter((item) => atLevel(item, level)).length;
    counter.textContent = ` · ${count} ${count === 1 ? 'case' : 'cases'}`;
  }
  const by = (selector) => root.querySelector(selector);
  const choose = by('#blind-spot-case');
  const levelControls = [...root.querySelectorAll('input[name="case-complexity"]')];
  const levelDescription = by('#case-level-description');
  const profile = by('#blind-spot-profile');
  const source = by('#blind-spot-source');
  const reply = by('#blind-spot-reply');
  const confirm = by('[data-blind-confirm]');
  const run = by('[data-blind-run]');
  const status = by('[data-blind-status]');
  const result = by('[data-blind-result]');
  let busy = false;

  profile.append(...menu.profiles.map(({ label, id }) => new Option(label, id)));
  source.options[1].disabled = !menu.liveEnabled;
  by('[data-live-unavailable]').hidden = menu.liveEnabled;
  const chosenCase = () => menu.cases.find(({ id }) => id === choose.value);
  const chosenProfile = () => menu.profiles.find(({ id }) => id === profile.value);

  function loadCases(preferred = choose.value, linkedCase = null) {
    const level = Number(levelControls.find(({ checked }) => checked).value);
    const method = chosenProfile();
    const group = menu.cases.filter((item) => atLevel(item, level));
    const selected = method ? linkedCase ?? group.find(({ id }) => id === preferred) : null;
    const shown = method ? limitCaseOptions(group, selected) : [];
    const markedCase = (item) => {
      const failures = item.verificationIssues[method.id] ?? [];
      const issues = [...new Set(failures.map(({ assessment }) => assessment.toLowerCase()))];
      const marker = issues.length ? ' · Known ' + issues.join(' and ') : '';
      return new Option(item.title + (item.comparisonSource ? ' · ' + item.comparisonSource : '') + marker, item.id);
    };
    const placeholder = !method ? 'Select a testing profile first' : shown.length ? 'Select a case' : 'No cases at this level';
    choose.replaceChildren(new Option(placeholder, ''), ...shown.map(markedCase));
    if (selected) choose.value = selected.id;
    levelDescription.textContent = `${menu.complexityLevels.find(({ id }) => id === level).description} `
      + `${group.length} ${group.length === 1 ? 'comparison case' : 'comparison cases'}.`
      + (method && group.length > shown.length ? ` Showing ${shown.length}.` : '');
    loadReplies();
  }

  function selectGroupedCase(item) {
    const control = levelControls.find(({ value }) => Number(value) === (item?.comparisonLevel ?? item?.complexityLevel));
    if (!control) return false;
    control.checked = true;
    loadCases(item.id, item);
    return true;
  }

  function sync() {
    const item = chosenCase();
    const method = chosenProfile();
    const live = source.value === 'live';
    for (const control of levelControls) control.disabled = busy;
    choose.disabled = busy || !method || choose.options.length === 1;
    profile.disabled = busy;
    source.disabled = busy || !method || !item;
    reply.disabled = busy || !method || !item || live;
    confirm.disabled = busy;
    by('[data-saved-choice]').hidden = !method || !item || live;
    by('[data-blind-live-plan]').hidden = !method || !item || !live;
    by('[data-case-request]').hidden = !item;
    by('[data-case-request]').textContent = item?.request ?? '';
    const issues = item?.verificationIssues[method?.id] ?? [];
    const caseNote = issues.length ? 'Saved evidence shows a false verdict for this profile. A fresh run may still be correct.' : '';
    const livePatterns = item?.livePatterns ?? [];
    const patternBox = by('[data-case-patterns]');
    patternBox.replaceChildren(...livePatterns.map(({ caseId, replyId, runId, field, pattern }) => {
      const link = element('a', pattern + ' · ' + field);
      const params = new URLSearchParams({ case: caseId, reply: replyId });
      if (runId) params.set('attempt', runId);
      link.href = '/request-results?' + params;
      const row = element('p');
      row.append(link);
      return row;
    }));
    by('[data-case-known-gap]').hidden = !caseNote;
    by('[data-case-known-gap]').textContent = caseNote;
    by('[data-profile-description]').hidden = !method;
    by('[data-profile-description]').textContent = method?.description ?? '';
    if (live && method) {
      const testing = method.completions === 1 ? '1 live completion for the agent under test'
        : 'Up to ' + method.completions + ' live completions · agent under test, tester'
          + (method.completions === 3 ? ' and reviewer' : '');
      const count = menu.resultReviewEnabled ? 'up to ' + (method.completions + 1)
        + ' live completions, including one for independent result review' : testing;
      by('[data-blind-budget]').textContent = 'Confirm ' + count + ' · ' + menu.perCallLimit.toLocaleString()
        + ' tokens per call · no retries';
    }
    run.textContent = live ? 'Run live case' : 'Replay saved reply';
    run.disabled = busy || !item || !method || (live ? !menu.liveEnabled || !confirm.checked : !reply.value);
  }

  function reset() {
    confirm.checked = false;
    result.replaceChildren();
    status.textContent = '';
    sync();
  }

  function loadReplies(linkedReply) {
    const item = chosenCase();
    const previous = reply.value;
    const replies = item?.replies ?? [];
    reply.replaceChildren(...replies.map(({ label, id, referenceStatus }) => {
      const verification = replyVerificationLabel(referenceStatus);
      return new Option(verification ? label + ' · ' + verification : label, id);
    }));
    const profileIssue = item?.verificationIssues[chosenProfile()?.id]?.[0]?.replyId;
    const demonstration = (item?.comparisonSource || item?.comparisonLevel === 4) ? item.comparisonReplies[0] : null;
    const preferred = linkedReply ?? (replies.some(({ id }) => id === previous) ? previous : demonstration ?? profileIssue ?? item?.comparisonReplies[0]);
    if (replies.some(({ id }) => id === preferred)) reply.value = preferred;
  }

  function showRun(run) {
    const item = menu.cases.find(({ id }) => id === run.caseId);
    const history = item?.profileLiveHistory[run.profile.id] ?? item?.profileHistory[run.profile.id];
    renderRun(result, run, menu.knownBlindSpots, history, item?.verificationIssues[run.profile.id]?.[0],
      item?.profileRechecks[run.profile.id]?.[0], openExample);
  }

  async function execute() {
    if (run.disabled) return;
    const mode = source.value;
    const body = { id: crypto.randomUUID(), caseId: choose.value, profileId: profile.value, mode };
    if (mode === 'saved') body.replyId = reply.value;
    else body.confirmLive = confirm.checked;
    busy = true;
    reset();
    status.textContent = mode === 'live' ? 'Running the live case…' : 'Replaying the selected reply…';
    try {
      const response = await fetch('/api/blind-spots/run', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce }, body: JSON.stringify(body) });
      const run = await response.json();
      if (!response.ok) throw new Error(run.error);
      showRun(run);
      status.textContent = run.status === 'complete' ? 'Run saved.' : 'Run stopped. Available evidence was saved.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      sync();
    }
  }

  function openExample(replyId, caseId, selectedProfile) {
    if (busy) return;
    const item = menu.cases.find((item) => (!caseId || item.id === caseId) && item.replies.some(({ id }) => id === replyId));
    if (!item) return;
    profile.value = selectedProfile ?? menu.profiles.find(({ completions }) => completions === (item.hasRequirements ? 2 : 1)).id;
    if (!selectGroupedCase(item)) return;
    source.value = 'saved';
    loadReplies(replyId);
    reply.value = replyId;
    reset();
    void execute();
  }

  const distinctExamples = new Map();
  for (const example of menu.knownBlindSpots) {
    if (!distinctExamples.has(example.replyId)) distinctExamples.set(example.replyId, example);
  }
  by('[data-blind-example-list]').append(...[...distinctExamples.values()].map(({ caseId, profileId, replyId, title, explanation }) => {
    const card = element('article', undefined, 'blind-spot-notice');
    const link = element('a', 'Show saved example');
    link.href = '#testing-saved-example';
    link.setAttribute('aria-label', 'Show saved example for ' + title);
    link.addEventListener('click', () => openExample(replyId, caseId, profileId));
    card.append(element('strong', title), element('p', explanation), link);
    return card;
  }));
  by('[data-blind-examples]').hidden = false;
  for (const control of levelControls) control.addEventListener('change', () => {
    loadCases();
    reset();
  });
  choose.addEventListener('change', () => {
    loadReplies();
    reset();
  });
  profile.addEventListener('change', () => {
    loadCases();
    reset();
  });
  source.addEventListener('change', reset);
  reply.addEventListener('change', reset);
  confirm.addEventListener('change', sync);
  run.addEventListener('click', execute);
  loadCases();
  reset();
  function openLinkedReply() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has('reply')) openExample(params.get('reply'), params.get('case'));
  }
  window.addEventListener('hashchange', openLinkedReply);
  const savedRunId = new URLSearchParams(location.search).get('run');
  if (!savedRunId) {
    openLinkedReply();
    return;
  }
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(savedRunId)) throw new Error('Invalid run link.');
  const savedResponse = await fetch('/api/blind-spots/current-run/' + savedRunId, { cache: 'no-store' });
  const savedRun = await savedResponse.json();
  if (!savedResponse.ok) throw new Error(savedRun.error ?? 'This run is unavailable on this machine.');
  if (savedRun.schema !== 'at-005-case-run@1') throw new Error('This link does not contain a saved case run.');
  profile.value = menu.profiles.find(({ id }) => id === savedRun.profile.id)?.id
    ?? menu.profiles.find(({ completions }) => completions === 2)?.id ?? '';
  selectGroupedCase(menu.cases.find(({ id }) => id === savedRun.caseId));
  source.value = savedRun.mode;
  if (savedRun.replyId) {
    loadReplies(savedRun.replyId);
    reply.value = savedRun.replyId;
  }
  sync();
  showRun(savedRun);
  status.textContent = 'Saved run loaded.';
}
