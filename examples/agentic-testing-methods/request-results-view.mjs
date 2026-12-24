import { replyVerificationLabel } from './blind-spot-verdict.mjs';
import { limitCaseOptions } from './case-options.mjs';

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

function headlineFields({ verdict, assessment, cannotComplete }) {
  const fields = el('div', undefined, 'headlines');
  for (const [label, value] of [['Test verdict', verdict], ['Verdict assessment', cannotComplete ? 'Unresolved' : assessment]]) {
    const field = el('div', undefined, 'headline');
    field.append(el('span', label, 'muted'), el('strong', value));
    fields.append(field);
  }
  return fields;
}

function verdictText(label, verdict) {
  const evidence = verdict?.evidence?.length ? ' Records ' + verdict.evidence.join(', ') + '.' : '';
  return el('p', label + ' · ' + (verdict?.status ?? 'Unavailable') + (verdict?.reason ? ' · ' + verdict.reason : '') + evidence);
}

function profileCard(result, comparison, menu, execute) {
  const { profile } = result;
  const card = el('article', undefined, 'panel');
  card.append(el('h3', profile.label), el('p', 'Tester setup ' + profile.setup + ' · Evaluator ' + profile.evaluator, 'muted'));
  if (result.state !== 'complete') card.append(el('p', (result.state === 'unsupported' ? 'Unsupported' : 'Unrun') + ' · ' + result.reason));
  const calls = result.liveCalls ?? (result.state === 'unrun' ? result.calls : 0);
  if (calls) {
    const confirm = el('input');
    confirm.type = 'checkbox';
    const label = el('label');
    label.append(confirm, document.createTextNode(' Confirm up to ' + calls + ' live testing ' +
      (calls === 1 ? 'call' : 'calls') + ' · ' + menu.perCallLimit.toLocaleString() + ' tokens per call · no retries'));
    const button = el('button', 'Run profile on this reply');
    button.disabled = true;
    confirm.addEventListener('change', () => { button.disabled = !confirm.checked; });
    button.addEventListener('click', () => {
      if (!confirm.checked) return;
      confirm.checked = false;
      button.disabled = true;
      void execute(profile.id);
    });
    card.append(label, button);
  }
  if (result.state !== 'complete') return card;
  if (result.scripted) card.append(el('p', 'Scripted replay · The reviewer repeats the tester’s finding.', 'muted'));
  if (result.capturedLive) card.append(el('p', 'Findings captured in a live run on this saved reply.', 'muted'));
  card.append(headlineFields(result.headline));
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
    if (check.verifiedFact) {
      section.append(el('p', check.verifiedFact.reason + ' This fact does not settle the full requirement. The profile retains the tester’s judgment.'));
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
      section.append(verdictText('Initial profile check (PF1)', check.initialVerdict));
      if (check.initialFinding) section.append(el('blockquote', check.initialFinding.quote),
        el('p', 'Tester · ' + check.initialFinding.verdict + ' · ' + check.initialFinding.rationale
          + (check.initialFinding.recordIds.length ? ' Records ' + check.initialFinding.recordIds.join(', ') + '.' : '')));
      section.append(verdictText('Reviewer · ' + check.reviewAction, check.methods.agentOnly));
    } else if (check.methods?.agentOnly && check.verdict.source !== 'testing-agent') {
      section.append(verdictText('Original tester judgment', check.methods.agentOnly));
    }
    if (profile.id === 'one-tester-with-deterministic-checks-v2') {
      const prior = comparison.results.find(({ profile }) => profile.id === 'one-tester-with-deterministic-checks-v1')
        ?.checks?.find(({ field }) => field === check.field);
      if (prior && prior.verdict.status !== check.verdict.status) section.append(el('p',
        'Evaluator version difference · v1 ' + prior.verdict.status + ' · v2 ' + check.verdict.status, 'warning'));
    }
    report.append(section);
  }
  if (result.stages.length) {
    const cost = result.usage.map(({ role, usage, elapsedMs, reused }) => el('p', role + ' · ' + (reused ? 'saved call · ' : '')
      + (usage ? usage.input + ' input / ' + usage.output + ' output / ' + usage.total + ' total tokens' : 'no provider usage')
      + (elapsedMs === null ? '' : ' · ' + elapsedMs + ' ms')));
    report.append(details('Tester requests, findings and usage', el('p', result.dispatched + ' provider calls for this result'),
      ...cost, el('pre', JSON.stringify(result.stages, null, 2))));
  }
  card.append(report);
  return card;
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
  suite.addEventListener('toggle', async () => {
    const container = by('[data-suite-content]');
    if (!suite.open || container.hasChildNodes()) return;
    container.textContent = 'Loading the scripted replay summary…';
    try {
      const { summary, examples } = await jsonFetch('/api/request-results/summary');
      container.replaceChildren(el('p', 'Saved replies and scripted tester findings · Zero live calls', 'muted'));
      for (const profile of menu.profiles) {
        const values = summary[profile.id];
        const block = details(profile.label, el('p', values.completed + '/' + values.replies + ' replies scored · '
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

  async function load(selectedReply) {
    const current = ++generation;
    if (!request.value) return;
    reply.disabled = true;
    results.replaceChildren();
    const params = new URLSearchParams({ case: request.value });
    if (selectedReply) params.set('reply', selectedReply);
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
      const pair = el('div', undefined, 'request-evidence');
      pair.append(details('Instructions, policy and records', el('pre', JSON.stringify(input, null, 2))),
        el('div'));
      const verification = replyVerificationLabel(comparison.reply.referenceStatus);
      const replyHeading = comparison.reply.source + (verification ? ' · ' + verification : '');
      pair.lastChild.append(el('h3', replyHeading), el('pre', JSON.stringify(comparison.reply.answer, null, 2)));
      evidence.append(pair);
      if (comparison.reply.source === 'Curated example') evidence.append(el('p',
        'References are hand-written fixture assessments. Live testing results include provider usage.', 'muted'));
      for (const example of comparison.knownExamples) {
        const notice = el('div', undefined, 'warning');
        const link = el('a', 'Show saved example');
        const linkParams = new URLSearchParams({ case: request.value, reply: example.replyId });
        link.href = '/request-results?' + linkParams;
        notice.append(el('strong', example.title), el('p', example.explanation), link);
        evidence.append(notice);
      }
      const cards = el('div', undefined, 'profiles');
      cards.append(...comparison.results.map((result) => profileCard(result, comparison, menu, execute)));
      results.replaceChildren(evidence, cards);
      if (comparison.illustrative) {
        const illustrative = el('section', undefined, 'panel');
        illustrative.append(el('h3', 'Illustrative false fail · full-reply schema misuse'),
          headlineFields(comparison.illustrative), el('p', comparison.illustrative.explanation));
        results.append(illustrative);
      }
      status.textContent = '';
    } catch (error) {
      if (current === generation) status.textContent = error.message;
    }
  }

  async function execute(profileId) {
    if (running) return;
    running = true;
    const controls = root.querySelectorAll('select, button, input');
    for (const control of controls) control.disabled = true;
    const selectedReply = reply.value;
    status.textContent = 'Assessing the selected reply…';
    let message = '';
    try {
      const result = await jsonFetch('/api/request-results/run', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce },
        body: JSON.stringify({ id: crypto.randomUUID(), caseId: request.value, replyId: selectedReply,
          profileId, mode: 'live', confirmLive: true }) });
      message = result.saveWarning ?? '';
    } catch (error) {
      message = error.message;
    } finally {
      for (const control of [type, instruction, data, request]) control.disabled = false;
      running = false;
      await load(selectedReply);
      if (message) status.textContent = message;
    }
  }

  for (const control of [type, instruction, data]) control.addEventListener('change', () => {
    filter(request.value);
    void load();
  });
  request.addEventListener('change', () => { void load(); });
  reply.addEventListener('change', () => { void load(reply.value); });
  filter(query.get('case'));
  await load(query.get('reply'));
}
