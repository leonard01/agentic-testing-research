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

function renderRun(container, run) {
  const card = element('article', undefined, 'panel');
  const saved = run.mode === 'saved';
  const enhanced = run.profile.id !== 'decision-only';
  card.append(element('h2', saved ? 'Saved reply' : 'Fresh reply from the agent under test'),
    element('p', run.title + ' · ' + run.profile.label, 'muted'));
  if (run.baseline) {
    card.append(element('p', 'Decision label · ' + run.baseline.decision.status + ' · Expected '
      + run.baseline.expectedDecision + ' · Received ' + (run.baseline.decisionInput?.decision ?? 'none')));
  }
  if (run.knownBlindSpot) {
    const notice = element('div', undefined, 'blind-spot-notice');
    notice.append(element('strong', run.knownBlindSpot.title), element('p', run.knownBlindSpot.explanation));
    card.append(notice);
  }
  const inputs = element('div', undefined, 'inspection-columns');
  inputs.append(jsonPanel(saved ? 'Case input' : 'Request to agent under test', run.input),
    jsonPanel(saved ? 'Saved output' : 'Agent output', run.stages[0]?.outputText ?? run.answer ?? 'No reply received.'));
  card.append(inputs);

  for (const check of run.checks ?? run.baseline?.requirements ?? []) {
    const panel = element('section', undefined, 'inspection-panel');
    panel.append(element('h3', check.label), element('p', check.description));
    const verdict = enhanced ? check.methods?.withChecks : check.methods?.decisionOnly ?? check.check;
    if (check.reference) panel.append(verdictLine('Saved reference', check.reference));
    const quote = enhanced ? check.finding?.quote ?? run.answer?.[check.field] : run.answer?.[check.field];
    if (typeof quote === 'string' && quote) panel.append(element('blockquote', quote));
    if (verdict) panel.append(verdictLine(enhanced ? 'Profile verdict' : 'Decision-only coverage', verdict));
    if (enhanced && check.methods?.agentOnly && verdict.source !== 'testing-agent') {
      panel.append(verdictLine('Original tester judgment', check.methods.agentOnly));
    }
    card.append(panel);
  }
  if (run.stages.length) {
    const details = element('details');
    details.append(element('summary', 'Live completions and token usage'));
    for (const stage of run.stages) {
      const role = stage.role === 'subject' ? 'Agent under test' : 'Testing agent';
      const usage = stage.usage ? stage.usage.input + ' input · ' + stage.usage.output + ' output · '
        + stage.usage.total + ' total tokens' : 'Token usage unavailable';
      details.append(element('p', role + ' · ' + stage.stop + ' · ' + usage));
      if (stage.error) card.append(element('p', role + ' · ' + stage.error, 'fail'));
      if (stage.role === 'tester') {
        const trace = element('details');
        const exchanges = element('div', undefined, 'inspection-columns');
        exchanges.append(jsonPanel('Tester request', stage.input),
          jsonPanel('Tester output', stage.outputText ?? stage.answer ?? 'No reply received.'));
        trace.append(element('summary', 'Testing agent request and output'), exchanges);
        details.append(trace);
      }
    }
    card.append(details);
  }
  if (saved && enhanced) card.append(element('p', 'Saved replay uses scripted tester findings.', 'muted'));
  if (run.saveWarning) card.append(element('p', run.saveWarning, 'fail'));
  const download = element('a', 'Download run evidence');
  download.href = '/runs/' + run.id + '.json';
  download.download = run.id + '.json';
  card.append(download);
  container.replaceChildren(card);
}

export async function mountBlindSpotWorkflow(root, nonce) {
  const response = await fetch('/api/blind-spots', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load blind spot cases.');
  const menu = await response.json();
  const by = (selector) => root.querySelector(selector);
  const choose = by('#blind-spot-case');
  const profile = by('#blind-spot-profile');
  const source = by('#blind-spot-source');
  const reply = by('#blind-spot-reply');
  const confirm = by('[data-blind-confirm]');
  const run = by('[data-blind-run]');
  const status = by('[data-blind-status]');
  const result = by('[data-blind-result]');
  let busy = false;

  choose.append(...menu.cases.map(({ title, id }) => new Option(title, id)));
  profile.append(...menu.profiles.map(({ label, id }) => new Option(label, id)));
  source.options[1].disabled = !menu.liveEnabled;
  by('[data-live-unavailable]').hidden = menu.liveEnabled;
  const chosenCase = () => menu.cases.find(({ id }) => id === choose.value);
  const chosenProfile = () => menu.profiles.find(({ id }) => id === profile.value);

  function sync() {
    const item = chosenCase();
    const method = chosenProfile();
    const live = source.value === 'live';
    choose.disabled = busy;
    profile.disabled = busy || !item;
    source.disabled = busy || !method;
    reply.disabled = busy || !method || live;
    confirm.disabled = busy;
    by('[data-saved-choice]').hidden = !method || live;
    by('[data-blind-live-plan]').hidden = !method || !live;
    by('[data-case-request]').hidden = !item;
    by('[data-case-request]').textContent = item?.request ?? '';
    by('[data-profile-description]').hidden = !method;
    by('[data-profile-description]').textContent = method?.description ?? '';
    if (live && method) {
      const count = method.completions === 1 ? '1 live completion for the agent under test'
        : 'Up to 2 live completions · 1 for the agent under test and 1 for the testing agent';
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

  function loadReplies() {
    reply.replaceChildren(...(chosenCase()?.replies ?? []).map(({ label, id }) => new Option(label, id)));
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
      renderRun(result, run);
      status.textContent = run.status === 'complete' ? 'Run saved.' : 'Run stopped. Available evidence was saved.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      sync();
    }
  }

  function openExample(replyId, caseId) {
    if (busy) return;
    const item = menu.cases.find((item) => (!caseId || item.id === caseId) && item.replies.some(({ id }) => id === replyId));
    if (!item) return;
    choose.value = item.id;
    profile.value = menu.profiles[1].id;
    source.value = 'saved';
    loadReplies();
    reply.value = replyId;
    reset();
    void execute();
  }

  by('[data-blind-example-list]').append(...menu.knownBlindSpots.map(({ replyId, title, explanation }) => {
    const card = element('article', undefined, 'blind-spot-notice');
    const link = element('a', 'Show saved example');
    link.href = '#testing-saved-example';
    link.setAttribute('aria-label', 'Show saved example for ' + title);
    link.addEventListener('click', () => openExample(replyId));
    card.append(element('strong', title), element('p', explanation), link);
    return card;
  }));
  by('[data-blind-examples]').hidden = false;
  choose.addEventListener('change', () => { loadReplies(); reset(); });
  profile.addEventListener('change', reset);
  source.addEventListener('change', reset);
  reply.addEventListener('change', reset);
  confirm.addEventListener('change', sync);
  run.addEventListener('click', execute);
  reset();
  function openLinkedReply() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has('reply')) openExample(params.get('reply'), params.get('case'));
  }
  window.addEventListener('hashchange', openLinkedReply);
  openLinkedReply();
}
