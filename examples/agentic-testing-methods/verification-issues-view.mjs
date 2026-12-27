import { profileCode } from './profile-catalogue.mjs';

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

export function issueHeadline(view) {
  const directions = new Set((view?.issues ?? []).map(({ assessment }) => assessment));
  const pass = directions.has('False pass');
  const fail = directions.has('False fail');
  return pass && fail ? 'Known false pass and false fail' : pass ? 'Known false pass' : fail ? 'Known false fail' : 'None recorded';
}

// Use the same per-profile history for case selection and the result headline.
// Partial live comparisons can reveal an issue without changing the case level.
export function historyIssues(complexity, index) {
  return complexity.historyByProfile?.[index] ?? complexity.profiles[index]?.issues ?? [];
}

export function caseIssueLabels(complexity, indices) {
  return indices.flatMap(index => {
    const issues = historyIssues(complexity, index);
    if (!issues.length) return [];
    const byVerdict = [...new Set(issues.map(issue => issue.assessment))].map(assessment => ({
      label: issueHeadline({ issues: [{ assessment }] }),
      replies: [...new Set(issues.filter(issue => issue.assessment === assessment).map(issue => issue.replyId))],
    }));
    return [{ profile: profileCode(index), label: issueHeadline({ issues }), byVerdict }];
  });
}

export function issueDetails(view, context, change) {
  const issues = view?.issues ?? [];
  const fields = view?.fields ?? [];
  const container = element('div');
  if (issues.length) {
    const details = element('details');
    details.append(element('summary', 'Issue details'));
    for (const issue of issues) {
      const entry = element('div');
      entry.append(element('p', [issue.assessment, issue.field].filter(Boolean).join(' · ')));
      if (issue.note) entry.append(element('p', issue.note));
      const params = new URLSearchParams({ case: context.caseId, reply: issue.replyId });
      if (issue.attemptId) params.set('attempt', issue.attemptId);
      const link = element('a', 'Open the failing reply');
      link.href = issue.reviewLink ?? '/request-results?' + params;
      entry.append(link);
      if (change && issue.canResolve) {
        const form = element('form');
        const button = element('button', 'Resolve with this assessment');
        button.type = 'submit';
        const message = element('p');
        message.setAttribute('role', 'status');
        form.append(button, message);
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          void submit(button, message, () => change({ action: 'resolve', issueId: issue.id }));
        });
        entry.append(form);
      }
      details.append(entry);
    }
    container.append(details);
  }
  if (change && fields.length) {
    const details = element('details');
    details.append(element('summary', 'Record confirmed issue'));
    const form = element('form');
    const field = element('select');
    field.append(...fields.map(({ field, label, status }) => new Option(label + ' · ' +
      (status === 'PASS' ? 'False pass' : 'False fail'), field)));
    field.setAttribute('aria-label', 'Check with the incorrect verdict');
    const label = element('label', 'Why was the verdict wrong?');
    const note = element('textarea');
    note.required = true;
    note.maxLength = 600;
    note.rows = 3;
    label.append(note);
    const button = element('button', 'Save confirmed issue');
    button.type = 'submit';
    const message = element('p');
    message.setAttribute('role', 'status');
    form.append(field, label, button, message);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const selected = fields.find((item) => item.field === field.value);
      void submit(button, message, () => change({ action: 'record', field: selected.field,
        kind: selected.status === 'PASS' ? 'False pass' : 'False fail', note: note.value }));
    });
    details.append(form);
    container.append(details);
  }
  return container;
}

async function submit(button, message, change) {
  button.disabled = true;
  try {
    await change();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

export async function saveVerificationIssue(nonce, context, change) {
  const response = await fetch('/api/verification-issues', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce },
    body: JSON.stringify({ ...context, ...change }),
  });
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error);
  }
}
