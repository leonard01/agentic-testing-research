function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}

const recordFields = {
  item: 'Item', delivered: 'Delivered', orderId: 'Order', daysSinceDelivery: 'Days since delivery',
  previousPartialRefund: 'Previous partial refund', reviewStatus: 'Review', approvalDecision: 'Approval',
};

function evidenceList(records, highlighted = []) {
  const list = node('ul', undefined, 'demo-records');
  for (const { id, ...fields } of records) {
    const details = Object.entries(fields).map(([key, value]) =>
      recordFields[key] + ' ' + (value === null ? 'No decision' : value === true ? 'Yes' : value));
    const item = node('li');
    item.append(node(highlighted.includes(id) ? 'mark' : 'span', id + ' · ' + details.join(' · ')));
    list.append(item);
  }
  return list;
}

const decisionText = ({ status }) =>
  ({ PASS: 'Decision passed', FAIL: 'Decision failed', UNASSESSABLE: 'Decision unassessable' })[status];
const uncheckedText = (requirements) => requirements.length === 1 && requirements[0].field === 'question'
  ? 'Question unchecked' : requirements.length > 1 ? 'Requirements unchecked' : 'Requirement unchecked';
const assessmentText = ({ status }) =>
  ({ PASS: 'Requirement passed', FAIL: 'Requirement failed', UNASSESSABLE: 'Requirement unassessable' })[status];

function showSavedExample(item, candidate, trigger) {
  const dialog = node('dialog', undefined, 'demo-dialog');
  dialog.setAttribute('aria-labelledby', 'saved-example-title');
  const heading = node('h2', 'Saved example · ' + item.title);
  heading.id = 'saved-example-title';
  const close = node('button', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  dialog.append(heading, node('p', candidate.answer.decision, 'muted'),
    node('p', 'Decision only · ' + decisionText(candidate.decision) + ' · ' + uncheckedText(candidate.requirements)));
  for (const { field, label, reference } of candidate.requirements) {
    dialog.append(node('h3', label));
    const quote = node('blockquote');
    quote.append(node('mark', candidate.answer[field]));
    dialog.append(quote, node('p', 'Reference assessment · ' + assessmentText(reference)),
      node('p', reference.reason), evidenceList(item.input.records, reference.evidence));
  }
  const { falsePass, falseFail } = candidate.illustrative;
  dialog.append(node('h3', 'Illustrative whole-reply verdicts'),
    node('p', falsePass
      ? 'False pass: treating the passing decision as a whole-reply pass would miss a failed requirement.'
      : 'A whole-reply pass based on the label would agree with the reference assessment for this example.'),
    node('p', falseFail
      ? 'False fail: using the strict decision-only schema for the whole reply would reject an acceptable response because it has extra fields.'
      : 'The strict decision-only schema rejects the extra fields. That rejection does not identify the failed requirement.'),
    close);
  dialog.addEventListener('close', () => {
    dialog.remove();
    history.replaceState(null, '', location.pathname + location.search);
    trigger?.focus();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function blindSpotNotice(item, fresh = false) {
  if (!item.blindSpot) return null;
  const flag = node('aside', undefined, 'blind-spot-notice');
  const link = node('a', 'Show saved example');
  const params = new URLSearchParams({ case: item.id, reply: item.blindSpot.exampleId });
  link.href = '#' + params;
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(null, '', link.href);
    showSavedExample(item, item.candidates.find(({ id }) => id === item.blindSpot.exampleId), link);
  });
  flag.append(node('strong', 'Known evaluator blind spot'), node('p', item.blindSpot.explanation));
  if (fresh) flag.append(node('p', 'The case can expose this gap. The fresh reply may meet the requirement.'));
  flag.append(link);
  return flag;
}

function renderCase(container, item) {
  const header = node('section', undefined, 'panel');
  header.append(node('h3', item.title), node('p', item.scenario, 'muted'),
    node('p', item.input.request), node('p', item.requirement));
  header.append(node('h4', 'Visible records'), evidenceList(item.input.records));
  const prompt = node('details');
  prompt.append(node('summary', 'Exact instructions and policy'), node('pre', JSON.stringify(item.input, null, 2)));
  header.append(prompt);

  const cards = node('div', undefined, 'demo-candidates');
  for (const candidate of item.candidates) {
    const { answer, decision, extendedResponseAgainstDecisionSchema, requirements } = candidate;
    const card = node('article', undefined, 'panel');
    card.append(node('h3', 'Saved reply'), node('p', 'Decision label · ' + answer.decision, 'muted'),
      node('h4', 'Decision only'), node('p', decisionText(decision) + ' · ' + uncheckedText(requirements)),
      node('p', extendedResponseAgainstDecisionSchema.reason === 'INVALID_DECISION_SHAPE'
        ? 'The strict decision-only response schema rejected the extra fields.' : 'The response shape passed.', 'muted'));
    for (const { field, label, reference } of requirements) {
      card.append(node('h4', label), node('blockquote', answer[field]),
        node('p', 'Reference assessment · ' + assessmentText(reference), reference.status === 'PASS' ? 'pass' : 'fail'),
        node('p', reference.reason));
    }
    const button = node('button', 'Inspect saved reply', 'secondary');
    button.type = 'button';
    button.addEventListener('click', () => showSavedExample(item, candidate, button));
    card.append(button);
    cards.append(card);
  }
  container.replaceChildren(header, cards);
}

function renderFresh(container, item, run) {
  const card = node('article', undefined, 'panel');
  card.append(node('h3', run.mode === 'live' ? 'Fresh live reply' : 'Fresh offline reply'));
  const flag = blindSpotNotice(item, true);
  if (flag) card.append(flag);
  card.append(node('p', 'Decision label · ' + (run.answer?.decision ?? 'Unavailable'), 'muted'));
  card.append(node('p', decisionText(run.decision) + ' · ' + uncheckedText(run.requirements)));
  for (const { field, label } of run.requirements) {
    card.append(node('h4', label), node('blockquote', run.answer?.[field] ?? 'Unavailable'));
  }
  if (!run.answer && run.outputText) card.append(node('pre', run.outputText));
  if (run.dispatch?.error) card.append(node('p', run.dispatch.error));
  if (run.usage) card.append(node('p', 'Reported tokens · ' + run.usage.total, 'muted'));
  const download = node('a', 'Download fresh run');
  download.href = '/runs/' + run.id + '.json';
  card.append(download);
  container.replaceChildren(card);
}

export async function mountDecisionBlindSpots(view, { nonce, liveEnabled }) {
  const reportUrl = '/api/classification/decision-blind-spots';
  const response = await fetch(reportUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load the saved responses');
  const report = await response.json();
  const summary = view.querySelector('[data-demo-summary]');
  summary.textContent = report.summary.requests + ' requests · ' + report.summary.candidates + ' saved replies · '
    + report.summary.decisionPasses + ' decision passes · ' + report.summary.referenceFailuresOutsideCoverage
    + ' replies with a failed requirement outside the profile’s coverage';
  view.querySelector('[data-demo-profile]').textContent = 'Decision only · ' + report.decisionProfile.id
    + ' · ' + report.referenceMethod;
  const choose = view.querySelector('select');
  choose.replaceChildren(...report.cases.map(({ id, title, blindSpot }) =>
    new Option(title + (blindSpot ? ' · Known evaluator blind spot' : ''), id)));
  const container = view.querySelector('[data-demo-case]');
  const notice = view.querySelector('[data-demo-notice]');
  const fresh = view.querySelector('[data-fresh-result]');
  const status = view.querySelector('[data-fresh-status]');
  const offline = view.querySelector('[data-fresh-offline]');
  const live = view.querySelector('[data-fresh-live]');
  const confirm = view.querySelector('[data-fresh-confirm]');
  view.querySelector('[data-fresh-live-options]').hidden = !liveEnabled;
  let busy = false;
  function sync() {
    choose.disabled = busy;
    offline.disabled = busy;
    confirm.disabled = busy;
    live.disabled = busy || !confirm.checked;
  }
  function show() {
    const item = report.cases.find(({ id }) => id === choose.value);
    notice.replaceChildren();
    const flag = blindSpotNotice(item);
    if (flag) notice.append(flag);
    fresh.replaceChildren();
    status.textContent = '';
    confirm.checked = false;
    renderCase(container, item);
    sync();
  }
  async function run(mode) {
    if (busy || (mode === 'live' && (!liveEnabled || !confirm.checked))) return;
    const item = report.cases.find(({ id }) => id === choose.value);
    const body = { id: crypto.randomUUID(), caseId: item.id, mode, confirmLive: mode === 'live' && confirm.checked };
    busy = true;
    confirm.checked = false;
    status.textContent = 'Running the selected case…';
    fresh.replaceChildren();
    sync();
    try {
      const response = await fetch('/api/classification/decision-blind-spots/run', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      renderFresh(fresh, item, result);
      status.textContent = result.dispatch?.error ?? 'Fresh reply saved.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      sync();
    }
  }
  choose.addEventListener('change', show);
  confirm.addEventListener('change', sync);
  offline.addEventListener('click', () => run('offline'));
  live.addEventListener('click', () => run('live'));
  show();
  function openLinkedReply() {
    if (view.hidden || document.querySelector('.demo-dialog[open]')) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const linkedCase = report.cases.find(({ id }) => id === params.get('case'));
    const linkedReply = linkedCase?.candidates.find(({ id }) => id === params.get('reply'));
    if (!linkedReply) return;
    choose.value = linkedCase.id;
    show();
    showSavedExample(linkedCase, linkedReply, choose);
  }
  window.addEventListener('hashchange', openLinkedReply);
  openLinkedReply();
  view.querySelector('[data-demo-download]').href = reportUrl;
  view.querySelector('[data-demo-download]').hidden = false;
}
