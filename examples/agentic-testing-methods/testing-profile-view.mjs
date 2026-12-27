import { profileCatalogue } from './profile-catalogue.mjs';
import { executionCosts, usageText, profileLabel } from './profile-usage.mjs';
import { assessTestVerdict, blindSpotResultSteps, explainBlindSpotVerdict, replyVerificationLabel } from './blind-spot-verdict.mjs';
import { testComplexityLabel } from './case-complexity.mjs';
import { caseComplexityDetails, reviewAnalysis, reviewDetails } from './result-verification-view.mjs';
import { timingDetails, tokenBasis, tokenIndicator } from './profile-token-view.mjs';
import { issueDetails, issueHeadline, saveVerificationIssue } from './verification-issues-view.mjs';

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
      independent: 'Independent assessment could not complete', reconciler: 'Reconciliation could not complete',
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
  if (enhanced && check.deliveryCheck) {
    panel.append(element('p', check.deliveryCheck.reason), jsonPanel('Delivery evidence', check.deliveryCheck));
  }
  if (enhanced && check.verifiedFact) {
    panel.append(verdictLine('Fact verified from the records', check.verifiedFact));
    if (verdict?.source === 'testing-agent') {
      panel.append(element('p', 'The profile keeps the tester’s judgment for the full requirement.', 'muted'));
    }
  }
  if (check.independent) {
    check.independent.forEach((value, i) => panel.append(verdictLine('Tester ' + (i + 1), value)));
    if (check.review) panel.append(verdictLine('Reconciliation', check.review));
  } else if (check.reviewAction) {
    panel.append(verdictLine('Initial profile check (TP1)', check.initialVerdict));
    if (check.initialFinding) panel.append(element('blockquote', check.initialFinding.quote),
      verdictLine('Tester', { status: check.initialFinding.verdict, reason: check.initialFinding.rationale,
        evidence: check.initialFinding.recordIds }));
    panel.append(verdictLine('Reviewer · ' + check.reviewAction, check.methods.agentOnly));
  } else if (enhanced && check.methods?.agentOnly && verdict?.source !== 'testing-agent') {
    panel.append(verdictLine('Original tester judgment', check.methods.agentOnly));
  }
  return panel;
}

function renderRun(container, run, examples, changeIssue, reviewOptions) {
  const card = element('article', undefined, 'panel');
  const saved = run.mode === 'saved';
  const enhanced = run.profile.id !== 'decision-only';
  card.append(element('h2', saved ? 'Saved reply' : 'Fresh reply from the agent under test'),
    element('p', run.title + ' · ' + profileLabel(run.profile.label), 'muted'));

  const prior = run.complexityAtAssessment;
  if (prior && (prior.state !== run.caseComplexity?.state || prior.level !== run.caseComplexity?.level)) {
    card.append(element('p', 'At assessment · ' + prior.state + (prior.level ? ' · ' + testComplexityLabel(prior.level) : ''), 'muted'));
  }
  const explanation = explainBlindSpotVerdict(run);
  const headline = assessTestVerdict(run.baseline, explanation.rows, run.referenceDecision, !enhanced,
    Boolean(run.baseline) && run.status !== 'stopped');
  const verification = replyVerificationLabel(headline.referenceStatus);
  if (verification) {
    card.append(element('p', 'Saved reply reference · ' + verification, 'muted'));
  }
  const verdicts = element('div', undefined, 'result-headlines');
  for (const [label, value, help] of [
    ['Test result', headline.cannotComplete ? 'Incomplete' : headline.verdict, 'Pass or Fail from the selected testing profile. Pass means its required checks passed. Fail means a check found a problem. Incomplete means a required check could not finish.'],
    ['Known verification issues', issueHeadline(run.issueView), 'Confirmed false passes or false fails for this profile on the case. A pass on another reply does not resolve them.'],
    ['RP1 · Review Agent', run.verification?.checks?.some(c => c.referenceConflict) ? 'Reference disputed'
      : run.verification?.stage ? run.verification.status : 'Not run', 'A separate agent makes its own judgment. Verified means its conclusions agree with the profile at the decision and requirement levels.'],
  ]) {
    const cell = element('div', undefined, 'verdict-summary');
    cell.append(headingWithHelp(label, help), element('h3', value));
    if (label === 'Known verification issues') cell.append(issueDetails(run.issueView, { caseId: run.caseId }, changeIssue));
    if (label === 'RP1 · Review Agent' && run.verification) cell.append(reviewDetails(run.verification));
    verdicts.append(cell);
  }
  card.append(verdicts);
  if (!saved || run.capturedLive) {
    const subject = run.stages.find(s => s.role === 'subject');
    const stages = run.stages.filter(s => s.role !== 'subject');
    const usage = executionCosts({ mode: saved ? 'captured' : 'live', subject,
      results: [{ stages, verification: run.verification }] });
    const count = n => n?.toLocaleString('en-US') ?? 'unknown';
    const cost = row => count(row.calls) + (row.calls === 1 ? ' call · ' : ' calls · ') + count(row.tokens) + ' tokens';
    card.append(element('p', 'Standalone profile · ' + cost(usage.standalone)));
    if (!saved) card.append(element('p', 'Total run · ' + cost(usage.total) + ' including classifier ('
      + cost(usage.subject) + ') and separate result review (' + cost(usage.review) + ').', 'muted'));
  }
  if (run.timing) card.append(timingDetails(run.timing));
  card.append(caseComplexityDetails(run.caseComplexity), reviewAnalysis(run.verification, reviewOptions));
  const steps = blindSpotResultSteps(run, explanation.rows);
  if (steps[0]?.priority < 4) card.append(renderStep(steps.shift(), run, enhanced, true));
  const summary = element('section', undefined, 'verdict-summary');
  summary.append(element('h3', explanation.title), element('p', explanation.explanation));
  const caseExample = examples.find(({ caseId, profileId }) => caseId === run.caseId && profileId === run.profile.id);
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
      const role = { subject: 'Agent under test', tester: 'Tester', independent: 'Independent assessor', reconciler: 'Reconciliation', reviewer: 'Reviewer' }[stage.role];
      const usage = usageText(stage.usage);
      details.append(element('p', role + ' · ' + stage.stop + ' · ' + usage
        + (stage.elapsedMs == null ? '' : ' · ' + stage.elapsedMs + ' ms')));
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
  comparison.href = run.comparisonLink ?? '/request-results?' + new URLSearchParams({ case: run.caseId, reply: run.replyId ?? run.id });
  links.append(download, permalink, comparison);
  card.append(links);
  container.replaceChildren(card);
}

export async function mountBlindSpotWorkflow(root, nonce) {
  const response = await fetch('/api/blind-spots', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load blind spot cases.');
  const menu = await response.json();
  const atLevel = (item, level) => item.caseComplexity.group === level;
  const by = (selector) => root.querySelector(selector);
  const choose = by('#blind-spot-case');
  const defaultLevel = menu.complexityGroups.find(({ id }) => menu.cases.some((item) => atLevel(item, id)))?.id ?? 'unconfirmed';
  const levelControls = menu.complexityGroups.map(({ id, label, description }) => {
    const radio = element('input');
    radio.type = 'radio';
    radio.name = 'case-complexity';
    radio.value = id;
    radio.checked = id === defaultLevel;
    const option = element('label');
    option.append(radio, ' ' + label);
    by('[data-case-complexity-options]').append(option);
    const count = menu.cases.filter((item) => atLevel(item, id)).length;
    const help = element('dt', label + ' · ' + count);
    help.dataset.complexityCount = id;
    by('[data-help-case-complexity]').append(help, element('dd', profileLabel(description)));
    return radio;
  });
  const levelDescription = by('#case-level-description');
  const profile = by('#blind-spot-profile');
  const source = by('#blind-spot-source');
  const reply = by('#blind-spot-reply');
  const confirm = by('[data-blind-confirm]');
  const includeReview = by('[data-include-review]');
  includeReview.checked = menu.resultReviewEnabled;
  function openRunner(options) {
    const params = new URLSearchParams(options);
    if (chosenCase()?.hasRequirements) {
      params.set('case', choose.value);
      if (source.value === 'live' || reply.value) params.set('reply', source.value === 'live' ? 'fresh' : reply.value);
    }
    location.assign('/profiles?' + params);
  }
  by('#execution-mode').addEventListener('change', event => {
    if (event.target.value === 'compare') openRunner({ mode: 'compare' });
  });
  const run = by('[data-blind-run]');
  const status = by('[data-blind-status]');
  const result = by('[data-blind-result]');
  const calibration = element('a', 'Open scripted review calibration');
  calibration.href = menu.calibrationLink;
  const calibrationNav = element('p');
  calibrationNav.append(calibration);
  result.before(calibrationNav);
  let busy = false;

  profile.append(...menu.profiles.map(({ label, id }) => new Option(profileLabel(label), id)));
  // The original walkthrough only has scripted examples for TP0–TP3.
  // Open the common live runner for additional profiles without dispatching a call.
  const extra = profileCatalogue.slice(menu.profiles.length);
  profile.append(...extra.map(({ code, name }) => new Option(code + ' · ' + name + ' (profile runner)', code)));
  const estimates = by('[data-token-grid]');
  estimates.before(tokenBasis(menu.tokenEstimates));
  for (const { id } of menu.profiles) {
    const estimate = menu.tokenEstimates.profiles[id];
    if (!estimate) continue;
    const indicator = tokenIndicator(estimate, true);
    indicator.dataset.profile = id;
    estimates.append(indicator);
  }
  source.options[1].disabled = !menu.liveEnabled;
  by('[data-live-unavailable]').hidden = menu.liveEnabled;
  const chosenCase = () => menu.cases.find(({ id }) => id === choose.value);
  const chosenProfile = () => menu.profiles.find(({ id }) => id === profile.value);
  const profileIssues = (item, method) => item?.caseComplexity.profiles[menu.profiles.indexOf(method)]?.issues ?? [];

  function loadCases(preferred = choose.value, linkedCase = null) {
    const level = levelControls.find(({ checked }) => checked).value;
    const method = chosenProfile();
    const group = menu.cases.filter((item) => atLevel(item, level));
    const selected = method ? linkedCase ?? group.find(({ id }) => id === preferred) : null;
    const shown = method ? group : [];
    const markedCase = (item) => {
      const failures = profileIssues(item, method);
      const issues = [...new Set(failures.map(({ assessment }) => assessment.toLowerCase()))];
      const marker = issues.length ? ' · Known ' + issues.join(' and ') : '';
      return new Option(item.title + (item.comparisonSource ? ' · ' + item.comparisonSource : '') + marker, item.id);
    };
    const placeholder = !method ? 'Select a testing profile first' : shown.length ? 'Select a case' : 'No cases in this group';
    choose.replaceChildren(new Option(placeholder, ''), ...shown.map(markedCase));
    if (selected) choose.value = selected.id;
    levelDescription.textContent = `${profileLabel(menu.complexityGroups.find(({ id }) => id === level).description)} `
      + `${group.length} ${group.length === 1 ? 'comparison case' : 'comparison cases'}.`
      + (method && group.length > shown.length ? ` Showing ${shown.length}.` : '');
    loadReplies();
  }

  function selectGroupedCase(item) {
    const control = levelControls.find(({ value }) => value === item?.caseComplexity.group);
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
    by('#execution-mode').disabled = busy;
    includeReview.disabled = busy;
    by('[data-optional-review]').hidden = !live || !menu.resultReviewEnabled || !method || !item;
    by('[data-saved-choice]').hidden = !method || !item || live;
    by('[data-blind-live-plan]').hidden = !method || !item || !live;
    by('[data-case-request]').hidden = !item;
    by('[data-case-request]').textContent = item?.request ?? '';
    const issues = profileIssues(item, method);
    const caseNote = issues.length ? 'Saved evidence shows a false verdict for this profile. A fresh run may still be correct.' : '';
    const livePatterns = item?.livePatterns ?? [];
    const patternBox = by('[data-case-patterns]');
    patternBox.replaceChildren(...livePatterns.map(({ caseId, replyId, runId, field, pattern }) => {
      const link = element('a', profileLabel(pattern) + ' · ' + field);
      const params = new URLSearchParams({ case: caseId, reply: replyId });
      if (runId) params.set('attempt', runId);
      link.href = '/request-results?' + params;
      const row = element('p');
      row.append(link);
      return row;
    }));
    by('[data-case-known-gap]').hidden = !caseNote;
    by('[data-case-known-gap]').textContent = caseNote;
    by('[data-case-complexity]').replaceChildren(caseComplexityDetails(item?.caseComplexity));
    for (const indicator of estimates.children) {
      indicator.setAttribute('aria-current', String(indicator.dataset.profile === profile.value));
    }
    by('[data-profile-description]').hidden = !method;
    by('[data-profile-description]').textContent = profileLabel(method?.description) ?? '';
    if (live && method) {
      const testing = method.completions === 1 ? '1 live completion for the agent under test'
        : 'Up to ' + method.completions + ' live completions · agent under test, tester'
          + (method.completions === 4 ? ', independent assessor and optional reconciliation' : method.completions === 3 ? ' and reviewer' : '');
      const count = menu.resultReviewEnabled && includeReview.checked ? 'up to ' + (method.completions + 2)
        + ' live completions, including two for RP1' : testing;
      by('[data-blind-budget]').textContent = 'Confirm ' + count + ' · ' + menu.perCallLimit.toLocaleString()
        + ' total tokens per call · 2,048 per assessment response · no retries';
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
    if (item && run.caseComplexity && item.caseComplexity.group !== run.caseComplexity.group) {
      item.caseComplexity = run.caseComplexity;
      for (const { id, label } of menu.complexityGroups) {
        const count = menu.cases.filter((entry) => atLevel(entry, id)).length;
        by('[data-complexity-count="' + id + '"]').textContent = label + ' · ' + count;
      }
      selectGroupedCase(item);
      loadReplies(run.replyId);
      sync();
    } else if (item && run.caseComplexity) {
      item.caseComplexity = run.caseComplexity;
      by('[data-case-complexity]').replaceChildren(caseComplexityDetails(item.caseComplexity));
    }
    const refresh = async () => {
      const response = await fetch('/api/blind-spots/current-run/' + run.id, { cache: 'no-store' });
      const updated = await response.json();
      if (!response.ok) throw new Error(updated.error);
      showRun(updated);
    };
    renderRun(result, run, menu.knownBlindSpots, run.calibration ? undefined : async (change) => {
      await saveVerificationIssue(nonce, { caseId: run.caseId, replyId: run.replyId ?? run.id, profileId: run.profile.id }, change);
      await refresh();
    }, { caseId: run.caseId, nonce: menu.resultReviewEnabled ? nonce : undefined, perCallLimit: menu.perCallLimit, refresh });
  }

  async function execute() {
    if (run.disabled) return;
    const mode = source.value;
    const body = { id: crypto.randomUUID(), caseId: choose.value, profileId: profile.value, mode };
    if (mode === 'saved') body.replyId = reply.value;
    else {
      body.confirmLive = confirm.checked;
      body.includeReview = menu.resultReviewEnabled && includeReview.checked;
    }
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
    if (extra.some(p => p.code === profile.value)) return openRunner({ profile: profile.value });
    loadCases();
    reset();
  });
  source.addEventListener('change', reset);
  reply.addEventListener('change', reset);
  includeReview.addEventListener('change', reset);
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
