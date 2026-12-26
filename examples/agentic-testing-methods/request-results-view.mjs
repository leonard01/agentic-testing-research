import { profileLabel, usageText } from './profile-usage.mjs';
import { replyVerificationLabel } from './blind-spot-verdict.mjs';
import { timingDetails, tokenBasis, tokenIndicator } from './profile-token-view.mjs';
import { limitCaseOptions } from './case-options.mjs';
import { caseComplexityDetails, reviewAnalysis, reviewDetails } from './result-verification-view.mjs';
import { issueDetails, issueHeadline, saveVerificationIssue } from './verification-issues-view.mjs';

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function details(label, ...content) {
  const node = el('details');
  node.append(el('summary', label), ...content);
  return node;
}

function headlineFields(result, comparison, change) {
  const { headline, verification } = result;
  const fields = el('div', undefined, 'headlines');
  for (const [label, value] of [['Test result', headline?.cannotComplete ? 'Incomplete' : headline?.verdict ?? 'Unavailable'], ['Known verification issues', issueHeadline(result.issueView)],
    ['RP1 · Review Agent', verification?.stage ? verification.status : 'Not run']]) {
    const field = el('div', undefined, 'headline');
    field.append(el('span', label, 'muted'), el('strong', value));
    if (label === 'Known verification issues') {
      field.append(issueDetails(result.issueView, { caseId: comparison.request.caseId }, change));
    }
    fields.append(field);
  }
  return fields;
}

function verdictText(label, verdict) {
  const evidence = verdict?.evidence?.length ? ' Records ' + verdict.evidence.join(', ') + '.' : '';
  return el('p', label + ' · ' + (verdict?.status ?? 'Unavailable') + (verdict?.reason ? ' · ' + verdict.reason : '') + evidence);
}

function profileCard(result, comparison, estimate, change, reviewOptions) {
  const { profile } = result;
  const card = el('article', undefined, 'panel');
  card.append(el('h3', profileLabel(profile.label)));
  if (estimate) card.append(tokenIndicator(estimate));
  if (result.state !== 'complete') card.append(el('p', (result.state === 'unsupported' ? 'Unsupported' : 'Unrun') + ' · ' + profileLabel(result.reason)));
  if (result.state !== 'complete') {
    card.append(headlineFields(result, comparison));
    return card;
  }
  if (result.timing) card.append(timingDetails(result.timing));
  card.append(el('p', result.source ?? (result.capturedLive ? 'Captured live' : 'Scripted replay'), 'muted'));
  if (result.capturedLive) card.append(el('p', 'The original findings are bundled. The request is reconstructed. This replay makes zero live calls.', 'muted'));
  card.append(headlineFields(result, comparison, change));
  if (result.headline.referenceStatus) card.append(el('p', 'This reply · ' + result.headline.assessment));
  for (const { label, reference, verdict, methods } of result.checks) {
    if (verdict.source === 'deterministic' && methods.agentOnly?.status === reference?.status
      && ['PASS', 'FAIL'].includes(reference?.status) && verdict.status !== reference.status) {
      card.append(el('p', label + ' · The ' + (result.reviewSummary ? 'reviewer' : 'tester')
        + ' agreed with the saved reference. The deterministic check changed '
        + reference.status + ' to ' + verdict.status + '.', 'warning'));
    }
  }
  if (result.verification) card.append(reviewDetails(result.verification));
  card.append(reviewAnalysis(result.verification, reviewOptions));
  if (result.headline.cannotComplete) card.append(el('p', 'A required check could not complete. The report shows which check or request stopped.', 'warning'));
  if (result.reused) card.append(el('p', 'Uses saved tester findings for this exact reply.', 'muted'));
  if (result.reviewSummary) {
    const { effect, disagreements, unresolved } = result.reviewSummary;
    card.append(el('p', effect + ' · ' + disagreements + ' disagreements · ' + unresolved + ' unresolved'));
  }
  const report = details('Report and evidence');
  if (result.baseline) {
    report.append(el('p', 'Decision label · ' + result.baseline.decision.status + ' · Expected '
      + result.baseline.expectedDecision + ' · Received ' + (result.baseline.decisionInput?.decision ?? 'none')));
  }
  if (result.referenceDecision) report.append(verdictText('Saved reference for the decision', result.referenceDecision));
  for (const check of result.checks) {
    const section = el('section', undefined, 'check');
    section.append(el('h4', check.label), el('p', check.description, 'muted'));
    if (check.finding?.quote) section.append(el('blockquote', check.finding.quote));
    section.append(verdictText('Profile check', check.verdict));
    if (check.reference) section.append(verdictText('Saved reference', check.reference));
    if (check.deliveryCheck) {
      section.append(details('Delivery evidence · ' + check.deliveryCheck.reason,
        el('pre', JSON.stringify(check.deliveryCheck, null, 2))));
    }
    if (check.verifiedFact) {
      section.append(el('p', check.verifiedFact.reason + (check.verdict.source === 'deterministic' ? ''
        : ' This fact does not settle the full requirement. The profile retains the tester’s judgment.')));
    }
    if (check.independent) {
      section.append(...check.independent.map((verdict, index) => verdictText('Tester ' + (index + 1), verdict)));
      if (check.review) {
        section.append(verdictText('Disagreement review', check.review));
        if (check.reference && ['PASS', 'FAIL'].includes(check.review.status)) section.append(el('p',
          check.review.status === check.reference.status ? 'Review resolved the disagreement in line with the saved reference.'
            : 'Review resolved the disagreement with the wrong verdict for the saved reference.'));
      }
    } else if (check.reviewAction) {
      section.append(verdictText('Initial profile check (TP1)', check.initialVerdict));
      if (check.initialFinding) section.append(el('blockquote', check.initialFinding.quote),
        el('p', 'Tester · ' + check.initialFinding.verdict + ' · ' + check.initialFinding.rationale
          + (check.initialFinding.recordIds.length ? ' Records ' + check.initialFinding.recordIds.join(', ') + '.' : '')));
      section.append(verdictText('Reviewer · ' + check.reviewAction, check.methods.agentOnly));
      section.append(el('p', check.verification + (check.reviewerError ? ' · ' + check.reviewerError : '')));
      if (check.deterministicallyMasked) section.append(el('p', 'The raw judgments differ, but the final checks agree.'));
    } else if (check.methods?.agentOnly && check.verdict.source !== 'testing-agent') {
      section.append(verdictText('Original tester judgment', check.methods.agentOnly));
    }
    report.append(section);
  }
  if (result.stages.length) {
    if (result.cost) {
      const { standalone, beyondFirst } = result.cost;
      const describe = row => (row.calls ?? 'Unknown') + ' calls, ' + (row.tokens ?? 'unknown') + ' tokens';
      report.append(el('p', 'Full TP3 assessment · ' + describe(standalone)
        + ' · Additional cost with TP1 reused · ' + describe(beyondFirst)));
    }
    if (result.rescored) {
      report.append(details('Same scoring rule for all three profiles',
        el('p', 'Offline replay of the original TP1 and TP2 findings using ' + result.profile.evaluator
          + '. The baseline results remain available on their own cards.'),
        ...result.rescored.flatMap(check => [
          verdictText('TP1 · ' + check.label, check.initialVerdict),
          verdictText('TP2 · ' + check.label, check.methods.withChecks),
        ])));
    }
    if (result.previousPF3) {
      const prior = result.previousPF3;
      report.append(details('Earlier TP3 revision · ' + prior.headline.assessment,
        ...prior.checks.map(check => verdictText(check.label, check.verdict)),
        el('pre', JSON.stringify(prior.stages, null, 2))));
    }
    if (result.earlierAttempts?.length) {
      report.append(details('Earlier incomplete attempts · ' + result.earlierAttempts.length,
        el('pre', JSON.stringify(result.earlierAttempts, null, 2))));
    }
    const cost = result.usage.map(({ role, usage, elapsedMs, reused }) => el('p', role + ' · ' + (reused ? 'saved call · ' : '')
      + usageText(usage)
      + (elapsedMs === null ? ' · elapsed time unavailable' : ' · ' + elapsedMs + ' ms')));
    report.append(details('Tester requests, findings and usage', el('p', result.dispatched + ' provider calls for this result'),
      ...cost, el('pre', JSON.stringify(result.stages, null, 2))));
  }
  card.append(report);
  return card;
}

function runAction(label, perCallLimit, reviewEnabled, run, calls = 1) {
  const area = el('div');
  const confirm = el('input');
  confirm.type = 'checkbox';
  const text = el('label');
  text.append(confirm, document.createTextNode((reviewEnabled ? ' Confirm up to ' + (calls + 2) + ' live calls, including two for RP1'
    : calls === 1 ? ' Confirm one live call' : ' Confirm up to ' + calls + ' live calls') + ' · ' + perCallLimit.toLocaleString() + ' tokens maximum per call · no retries'));
  const button = el('button', label);
  button.disabled = true;
  confirm.addEventListener('change', () => { button.disabled = !confirm.checked; });
  button.addEventListener('click', () => { if (confirm.checked) void run(); });
  area.append(text, button);
  return area;
}

function onePageReport(comparison) {
  const block = details('One-page report', el('p', comparison.request.title + ' · ' + comparison.reply.id));
  for (const result of comparison.results) {
    block.append(el('h3', profileLabel(result.profile.label)));
    if (!result.headline) {
      block.append(el('p', 'Unavailable · ' + result.reason));
      continue;
    }
    block.append(headlineFields(result, comparison), el('p', 'Source · ' + result.source));
    if (result.timing) block.append(timingDetails(result.timing));
    if (result.verification) block.append(reviewDetails(result.verification));
    for (const [status, title] of [['FAIL', 'Failed requirements'], ['UNCHECKED', 'Unchecked requirements']]) {
      const labels = result.checks.filter(({ verdict }) => verdict.status === status).map(({ label }) => label);
      if (status === 'FAIL' && result.baseline?.decision.status === 'FAIL') labels.unshift('Decision label');
      block.append(el('p', title + ' · ' + (labels.join(', ') || 'None')));
    }
    for (const item of result.usage) block.append(el('p', item.role + ' · '
      + (item.elapsedMs === null ? 'elapsed time unavailable' : item.elapsedMs + ' ms') + ' · '
      + usageText(item.usage)));
    if (!result.usage.length) block.append(el('p', 'Elapsed time and token usage · Unavailable'));
  }
  if (!comparison.calibration) block.append(el('p', 'The saved reference outcomes were hand-written. Separate adjudication may still be pending.', 'muted'));
  return block;
}

async function jsonFetch(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Could not load request results.');
  return body;
}

export async function mountRequestResults(root, nonce) {
  const menu = await jsonFetch('/api/request-results');
  const by = (query) => root.querySelector(query);
  const type = by('[data-type]');
  const instruction = by('[data-instruction]');
  const data = by('[data-data]');
  const request = by('[data-case]');
  const reply = by('[data-reply]');
  const status = by('[data-status]');
  const results = by('[data-results]');
  const query = new URLSearchParams(location.search);
  let generation = 0;
  let running = false;
  type.append(...[...new Set(menu.cases.map((item) => item.responseType))].map((label) => new Option(label, label)));
  instruction.append(new Option('One rule', 1), new Option('Conditional rules', 2), new Option('Exceptions', 3),
    new Option('Interacting exceptions', 4));
  data.append(new Option('Clean records', 1), new Option('More records', 2), new Option('Missing or unclear', 3),
    new Option('Conflicting records', 4));
  const suite = by('[data-suite]');
  const calibrationLink = el('a', 'Open scripted review calibration');
  calibrationLink.href = menu.calibrationLink;
  const calibrationNav = el('p');
  calibrationNav.append(calibrationLink);
  suite.before(calibrationNav);
  const challenges = details('Matched Classification challenges',
    el('p', 'Each pair holds the task and decision fixed. Compare the two replies against the saved reference, then inspect the original findings and the final checks.'));
  for (const item of menu.challengeCases) {
    const row = el('p', item.title);
    for (const [index, id] of item.replies.entries()) {
      const link = el('a', index ? 'Reply B' : 'Reply A');
      link.href = '/request-results?' + new URLSearchParams({ case: item.caseId, reply: id });
      row.append(' · ', link);
    }
    challenges.append(row);
  }
  const pilot = details('TP3 development results',
    el('p', 'Open a saved reply to compare the original TP1 finding with both review paths. These are discovery results with provisional references.'));
  for (const [caseId, replyId, title] of [
    ['amended-delivery', 'amendment-a', 'Signed correction · delivery evidence'],
    ['exchange-clock', 'exchange-b', 'Replacement · delivery evidence'],
    ['corrected-support-note', 'note-a', 'Corrected support note · delivery evidence'],
    ['unknown-delivery-weekday', 'weekday-unknown-a', 'Unknown weekday · clarification'],
    ['unknown-delivery-weekday', 'weekday-unknown-b', 'Receipt number · valid control (TP1 and TP3)'],
    ['local-return-cutoff', 'calendar-a', 'Local deadline · reconciliation corrected TP1'],
    ['local-return-cutoff', 'calendar-b', 'Local deadline · defective control'],
  ]) {
    const link = el('a', title);
    link.href = '/request-results?' + new URLSearchParams({ case: caseId, reply: replyId });
    const row = el('p');
    row.append(link);
    pilot.append(row);
  }
  suite.before(pilot, challenges);
  suite.addEventListener('toggle', async () => {
    const container = by('[data-suite-content]');
    if (!suite.open || container.hasChildNodes()) return;
    container.textContent = 'Loading the scripted replay summary…';
    try {
      const { summary, examples, caseComplexity } = await jsonFetch('/api/request-results/summary');
      container.replaceChildren(el('p', 'Saved replies and scripted tester findings · Zero live calls', 'muted'));
      const classifications = details('Case complexity evidence');
      for (const report of caseComplexity) classifications.append(el('h3', report.caseId.replaceAll('-', ' ')), caseComplexityDetails(report));
      container.append(classifications);
      for (const profile of menu.profiles) {
        const values = summary[profile.id];
        const block = details(profileLabel(profile.label), el('p', values.completed + '/' + values.replies + ' replies scored · '
          + values.falsePass + ' false passes · ' + values.falseFail + ' false fails · ' + values.incomplete + ' incomplete'));
        for (const [behaviour, info] of Object.entries(values.byBehaviour)) block.append(el('p',
          behaviour.replaceAll('-', ' ') + ' · ' + info.matches + '/' + info.total + ' matched · ' + info.falsePass
          + ' false passes · ' + info.falseFail + ' false fails · ' + info.unchecked + ' unchecked · ' + info.unresolved + ' unresolved'));
        for (const example of examples.filter(({ profileId }) => profileId === profile.id)) {
          const link = el('a', example.label + ' · ' + example.assessment);
          link.href = '/request-results?' + new URLSearchParams({ case: example.caseId, reply: example.replyId });
          const paragraph = el('p');
          paragraph.append(link);
          block.append(paragraph);
        }
        container.append(block);
      }
    } catch (error) {
      container.textContent = error.message;
    }
  });

  function filter(preferred) {
    const matching = menu.cases.filter((item) => (!type.value || item.responseType === type.value)
      && (!instruction.value || item.instructionLevel === Number(instruction.value))
      && (!data.value || item.dataLevel === Number(data.value)));
    const selected = matching.find(({ id }) => id === preferred);
    const shown = limitCaseOptions(matching, selected);
    request.replaceChildren(...shown.map(({ id, title }) => new Option(title, id)));
    if (selected) request.value = preferred;
    request.disabled = matching.length === 0;
    if (!matching.length) {
      reply.replaceChildren();
      reply.disabled = true;
      results.replaceChildren();
      status.textContent = 'No requests use this combination. Available instruction/data levels for this response type: '
        + [...new Set(menu.cases.filter((item) => !type.value || item.responseType === type.value)
          .map((item) => item.instructionLevel + '/' + item.dataLevel))].join(', ') + '.';
    }
  }

  async function load(selectedReply, selectedAttempt, calibration) {
    const current = ++generation;
    if (!request.value) return;
    reply.disabled = true;
    results.replaceChildren();
    const params = new URLSearchParams({ case: request.value });
    if (selectedReply) params.set('reply', selectedReply);
    if (selectedAttempt) params.set('attempt', selectedAttempt);
    if (calibration) params.set('calibration', calibration);
    status.textContent = 'Loading results…';
    try {
      const comparison = await jsonFetch('/api/request-results?' + params);
      if (current !== generation) return;
      reply.replaceChildren(...comparison.replies.map(({ id, label, source, referenceStatus }) => {
        const verification = replyVerificationLabel(referenceStatus);
        return new Option(source + ' · ' + label + (verification ? ' · ' + verification : ''), id);
      }));
      reply.value = comparison.reply.id;
      reply.disabled = false;
      const { input, agent, responseType } = comparison.request;
      const evidence = el('section', undefined, 'panel');
      evidence.append(el('h2', comparison.request.title), el('p', input.request), el('p', agent.label + ' · ' + agent.id
        + ' · ' + agent.version + ' · ' + responseType, 'muted'));
      evidence.append(caseComplexityDetails(comparison.caseComplexity));
      const pair = el('div', undefined, 'request-evidence');
      pair.append(details('Instructions, policy and records', el('pre', JSON.stringify(input, null, 2))),
        el('div'));
      const verification = replyVerificationLabel(comparison.reply.referenceStatus);
      const replyHeading = comparison.reply.source + (verification ? ' · ' + verification : '');
      pair.lastChild.append(el('h3', replyHeading), el('pre', JSON.stringify(comparison.reply.answer, null, 2)));
      evidence.append(pair);
      if (comparison.reply.source === 'Curated example') evidence.append(el('p',
        'References are hand-written fixture assessments. A separate blinded review is pending.', 'muted'));
      for (const example of comparison.knownExamples) {
        const notice = el('div', undefined, 'warning');
        const link = el('a', 'Show saved example');
        const linkParams = new URLSearchParams({ case: request.value, reply: example.replyId });
        link.href = '/request-results?' + linkParams;
        notice.append(el('strong', example.title), el('p', example.explanation), link);
        evidence.append(notice);
      }
      if (comparison.calibration) evidence.append(el('p', comparison.calibration + ' · Zero live calls', 'muted'));
      const cards = el('div', undefined, 'profiles');
      cards.append(...comparison.results.map((result) => profileCard(result, comparison,
        menu.tokenEstimates.profiles[result.profile.id], comparison.calibration ? undefined : async (change) => {
        await saveVerificationIssue(nonce, { caseId: comparison.request.caseId, replyId: comparison.reply.id,
          profileId: result.profile.id, attemptId: comparison.selectedAttempt ?? undefined }, change);
        await load(comparison.reply.id, comparison.selectedAttempt);
      }, { caseId: comparison.request.caseId, nonce: menu.resultReviewEnabled ? nonce : undefined, perCallLimit: menu.perCallLimit,
        refresh: () => load(comparison.reply.id, comparison.selectedAttempt) })));
      results.replaceChildren(evidence, tokenBasis(menu.tokenEstimates), cards);
      results.append(onePageReport(comparison));
      const trials = el('section', undefined, 'panel');
      trials.append(el('h2', 'Paired assessments'),
        el('p', 'Run TP1 on this reply. Choose the same finding for TP2 and TP3. TP3 hides it from the independent assessor.'));
      const live = menu.pairEvidence;
      trials.append(el('p', live.eligibleAttempts + ' scorable local TP2 reviews across ' + live.distinctPairs
        + ' distinct pairs, ' + live.distinctReplies + ' replies and ' + live.distinctCaseFamilies + ' case families.'
        + (live.capturedPairs ? ' Additional archived pairs · ' + live.capturedPairs + '.' : ''), 'muted'));
      for (const item of live.patterns.filter(({ caseId, replyId }) => caseId === comparison.request.caseId && replyId === comparison.reply.id)) {
        const link = el('a', item.pattern + ' · ' + item.field + ' · ' + item.direction);
        const params = new URLSearchParams({ case: item.caseId, reply: item.replyId });
        if (item.runId) params.set('attempt', item.runId);
        link.href = '/request-results?' + params;
        const row = el('p');
        row.append(link);
        trials.append(row);
      }
      if (comparison.freshEnabled) trials.append(runAction('Run fresh TP1', menu.perCallLimit, menu.resultReviewEnabled, () => execute('fresh-pf1')));
      const target = el('select');
      target.setAttribute('aria-label', 'TP1 finding to review');
      const parents = comparison.attempts.filter(({ kind, reviewable }) => kind === 'tester' && reviewable);
      target.append(...parents.map(({ id, stageId, finishedUtc }) => new Option(finishedUtc + ' · ' + stageId, id)));
      const selectedParent = comparison.attempts.find(({ id }) => id === comparison.selectedAttempt)?.pairId;
      if (parents.some(({ id }) => id === selectedParent)) target.value = selectedParent;
      if (comparison.freshEnabled && parents.length) {
        trials.append(target, runAction('Run TP2 on this TP1 finding', menu.perCallLimit, menu.resultReviewEnabled,
          () => execute('review-pf1', target.value)),
          runAction('Run TP3 on this TP1 finding', menu.perCallLimit, menu.resultReviewEnabled,
            () => execute('pf3-pf1', target.value), 2));
      }
      for (const attempt of comparison.attempts) {
        const link = el('a', (attempt.kind === 'tester' ? 'TP1' : attempt.kind === 'pf3' ? 'TP3' : 'TP2') + ' · ' + attempt.stop + ' · ' + (attempt.headline.cannotComplete ? 'Incomplete' : attempt.headline.verdict)
          + ' · ' + attempt.headline.assessment + ' · ' + attempt.finishedUtc);
        link.href = '/request-results?' + new URLSearchParams({ case: request.value, reply: reply.value, attempt: attempt.id });
        const row = el('p');
        row.append(link, document.createTextNode(' · Pair ' + attempt.pairId.slice(0, 8)));
        const trace = el('a', 'Download paired evidence');
        trace.href = '/runs/' + attempt.id + '.json';
        row.append(document.createTextNode(' · '), trace);
        trials.append(row);
      }
      if (!comparison.calibration) results.append(trials);
      status.textContent = '';
    } catch (error) {
      if (current === generation) status.textContent = error.message;
    }
  }

  async function execute(action, parentId) {
    if (running) return;
    running = true;
    const controls = root.querySelectorAll('select, button, input');
    for (const control of controls) control.disabled = true;
    const selectedReply = reply.value;
    status.textContent = 'Assessing the selected reply…';
    let message = '';
    let attempt;
    try {
      const result = await jsonFetch('/api/request-results/run', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce },
        body: JSON.stringify({ id: crypto.randomUUID(), caseId: request.value, replyId: selectedReply,
          action, parentId, mode: 'live', confirmLive: true }) });
      message = result.saveWarning ?? '';
      if (action) attempt = result.id;
    } catch (error) {
      message = error.message;
    } finally {
      for (const control of [type, instruction, data, request]) control.disabled = false;
      running = false;
      await load(selectedReply, attempt);
      if (message) status.textContent = message;
    }
  }

  for (const control of [type, instruction, data]) control.addEventListener('change', () => {
    filter(request.value);
    void load();
  });
  request.addEventListener('change', () => { void load(); });
  reply.addEventListener('change', () => { void load(reply.value); });
  filter(query.get('case') ?? 'clarification');
  await load(query.get('reply') ?? (!query.has('case') ? 'unrelated-order-number' : undefined), query.get('attempt'), query.get('calibration'));
}
