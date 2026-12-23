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

function describeRecord({ id, ...fields }) {
  const details = Object.entries(fields).map(([key, value]) => {
    const description = value === null ? 'No decision' : value === true ? 'Yes' : value;
    return recordFields[key] + ' ' + description;
  });
  return id + ' · ' + details.join(' · ');
}

function renderCase(container, item) {
  const header = node('section', undefined, 'panel');
  header.append(node('h3', item.title), node('p', item.scenario, 'muted'),
    node('p', item.input.request), node('p', item.requirement));
  const records = node('ul', undefined, 'demo-records');
  for (const record of item.input.records) records.append(node('li', describeRecord(record)));
  header.append(node('h4', 'Visible records'), records);
  const prompt = node('details');
  prompt.append(node('summary', 'Exact instructions and policy'), node('pre', JSON.stringify(item.input, null, 2)));
  header.append(prompt);

  const cards = node('div', undefined, 'demo-candidates');
  for (const { answer, decision, extendedResponseAgainstDecisionSchema, requirementCheck, reference } of item.candidates) {
    const card = node('article', undefined, 'panel');
    const unchecked = item.field === 'question' ? 'Question unchecked' : 'Reply requirement unchecked';
    card.append(node('h3', item.field === 'question' ? 'Saved question' : 'Saved reply'),
      node('blockquote', answer[item.field]),
      node('p', 'Decision label · ' + answer.decision, 'muted'),
      node('h4', 'Decision only'),
      node('p', (decision.status === 'PASS' ? 'Decision passed' : 'Decision failed') + ' · ' + unchecked),
      node('p', requirementCheck.reason, 'muted'),
      node('p', extendedResponseAgainstDecisionSchema.status === 'FAIL'
        ? 'The strict decision-only response schema rejected the extra ' + item.field + ' field.' : 'The response shape passed.',
      'muted'),
      node('h4', 'Reference assessment · ' + item.requirementLabel),
      node('p', reference.status === 'PASS' ? 'Requirement passed' : 'Requirement failed',
        reference.status === 'PASS' ? 'pass' : 'fail'),
      node('p', reference.reason),
      node('p', 'Supporting records · ' + reference.evidence.join(', '), 'muted'));
    cards.append(card);
  }
  container.replaceChildren(header, cards);
}

export async function mountDecisionBlindSpots(view) {
  const reportUrl = '/api/classification/decision-blind-spots';
  const response = await fetch(reportUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load the saved responses');
  const report = await response.json();
  const summary = view.querySelector('[data-demo-summary]');
  summary.textContent = report.summary.requests + ' requests · ' + report.summary.candidates + ' saved replies · '
    + report.summary.decisionPasses + ' decision passes · ' + report.summary.referenceFailuresOutsideCoverage
    + ' failed requirements outside the profile’s coverage';
  view.querySelector('[data-demo-profile]').textContent = 'Decision only · ' + report.decisionProfile.id
    + ' · ' + report.referenceMethod;
  const choose = view.querySelector('select');
  choose.replaceChildren(...report.cases.map(({ id, title }) => new Option(title, id)));
  const container = view.querySelector('[data-demo-case]');
  const show = () => renderCase(container, report.cases.find(({ id }) => id === choose.value));
  choose.addEventListener('change', show);
  choose.disabled = false;
  show();
  view.querySelector('[data-demo-download]').href = reportUrl;
  view.querySelector('[data-demo-download]').hidden = false;
}
