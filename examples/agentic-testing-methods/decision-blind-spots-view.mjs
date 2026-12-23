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

function jsonDetails(label, value) {
  const details = node('details', undefined, 'inspection-json');
  details.append(node('summary', label), node('pre', typeof value === 'string' ? value : JSON.stringify(value, null, 2)));
  return details;
}

function replyInspection(item, result) {
  const inspection = node('section', undefined, 'reply-inspection');
  const input = result.input ?? item.input;
  const sides = node('div', undefined, 'inspection-columns');
  const request = node('section', undefined, 'inspection-panel');
  const records = node('div');
  request.append(node('h3', 'Agent input'), node('h4', 'Customer request'), node('blockquote', input.request),
    node('h4', 'Instructions'), node('p', input.instructions), node('h4', 'Policy supplied'),
    node('pre', JSON.stringify(input.policy, null, 2)), node('h4', 'Visible records'), records,
    jsonDetails('Full input JSON', input));
  const output = node('section', undefined, 'inspection-panel');
  const fields = node('div');
  output.append(node('h3', 'Agent output'), node('p', 'Decision label · ' + (result.answer?.decision ?? 'Unavailable')),
    fields);
  if (result.answer || result.outputText) {
    output.append(jsonDetails('Full reply', result.outputText ?? result.answer));
  }
  sides.append(request, output);

  const test = node('div', undefined, 'inspection-columns inspection-checks');
  const checked = node('section', undefined, 'inspection-panel');
  checked.append(node('h3', 'What the test checked'), node('p', 'Decision only · ' + decisionText(result.decision)),
    node('p', 'The scorer compares the extracted decision label with the expected label.'),
    node('p', 'Expected label · ' + result.expectedDecision),
    result.decisionInput
      ? node('pre', JSON.stringify(result.decisionInput, null, 2))
      : node('p', 'No decision label was available to score.'));
  const unchecked = node('section', undefined, 'inspection-panel');
  unchecked.append(node('h3', 'What the test left unchecked'));
  const buttons = node('div', undefined, 'actions inspection-requirements');
  const focused = node('div');
  if (result.requirements.length > 1) unchecked.append(buttons);
  unchecked.append(focused);
  test.append(checked, unchecked);
  inspection.append(sides, test);

  function select(requirement) {
    const { field, label, description, reference } = requirement;
    records.replaceChildren(evidenceList(input.records, reference?.evidence ?? []));
    fields.replaceChildren(...result.requirements.flatMap((entry) => {
      const quote = node('blockquote');
      quote.append(node(entry.field === field ? 'mark' : 'span', result.answer?.[entry.field] ?? 'Unavailable'));
      return [node('h4', entry.label), quote];
    }));
    for (const button of buttons.children) {
      button.setAttribute('aria-pressed', String(button.dataset.field === field));
    }
    focused.replaceChildren(node('h4', label + ' · Unchecked'), node('p', description));
    if (reference) {
      focused.append(node('p', 'Reference assessment · ' + assessmentText(reference),
        reference.status === 'PASS' ? 'pass' : 'fail'), node('p', reference.reason));
      if (reference.evidence.length) focused.append(node('p', 'Highlighted input records · ' + reference.evidence.join(', '), 'muted'));
    }
  }

  for (const requirement of result.requirements) {
    const button = node('button', requirement.label, 'secondary');
    button.type = 'button';
    button.dataset.field = requirement.field;
    button.addEventListener('click', () => select(requirement));
    buttons.append(button);
  }
  select(result.requirements.find(({ reference }) => reference?.status === 'FAIL') ?? result.requirements[0]);
  return inspection;
}

function showSavedExample(item, candidate, trigger) {
  const dialog = node('dialog', undefined, 'demo-dialog');
  dialog.setAttribute('aria-labelledby', 'saved-example-title');
  const heading = node('h2', 'Saved example · ' + item.title);
  heading.id = 'saved-example-title';
  const close = node('button', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  dialog.append(heading, replyInspection(item, candidate));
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
    const button = node('button', 'Compare input, output and check', 'secondary');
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
  card.append(replyInspection(item, run));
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
