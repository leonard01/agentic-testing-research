function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}

const methodLabels = {
  decisionOnly: 'Decision only', agentOnly: 'Tester judgment', withChecks: 'Tester with evidence checks',
};

function inspect(reply) {
  const article = element('article', '');
  article.append(element('h3', reply.title), element('p', `Decision label ${reply.baseline.decision.status}`));
  const evidence = element('details', '');
  evidence.append(element('summary', 'Request, records and full saved reply'),
    element('pre', JSON.stringify({ task: reply.request.task, reply: reply.request.reply }, null, 2)));
  article.append(evidence);
  for (const check of reply.checks) {
    const section = element('section', '');
    section.className = 'inspection-panel';
    section.append(element('h4', check.label), element('p', check.description));
    if (check.finding?.quote) section.append(element('blockquote', check.finding.quote));
    section.append(element('p', `Fixture reference · ${check.reference.status} · ${check.reference.reason}`));
    const list = element('ul', '');
    for (const [method, verdict] of Object.entries(check.methods)) {
      const citations = verdict.evidence?.length ? ` Records ${verdict.evidence.join(', ')}.` : '';
      list.append(element('li', `${methodLabels[method]} · ${verdict.status} · ${verdict.reason}${citations}`));
    }
    section.append(list);
    article.append(section);
  }
  return article;
}

export function mountTestingProfile(root) {
  const button = root.querySelector('[data-testing-replay]');
  const status = root.querySelector('[data-testing-status]');
  const results = root.querySelector('[data-testing-results]');
  const blindSpots = root.querySelector('[data-testing-blind-spots]');
  const picker = root.querySelector('#testing-reply');
  const details = root.querySelector('[data-testing-details]');
  let replies = [];
  function showReply() {
    const reply = replies.find(({ id }) => id === picker.value);
    if (reply) details.replaceChildren(inspect(reply));
  }
  picker.addEventListener('change', showReply);
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'Replaying saved replies…';
    try {
      const response = await fetch('/api/testing-profile/replay', { cache: 'no-store' });
      if (!response.ok) throw new Error('The saved replay could not be loaded.');
      const report = await response.json();
      const { withChecks, agentOnly, decisionOnly } = report.summary;
      status.textContent = `Profile v1 · ${report.replies.length} baseline replies · ${decisionOnly.unchecked} requirements unchecked by decision only. `
        + `Tester judgment matched ${agentOnly.correct}/${agentOnly.requirements} fixture verdicts. With evidence checks, ${withChecks.correct}/${withChecks.requirements}. The additional diagnostic example is shown separately.`;
      replies = [...report.replies, ...report.diagnostics];
      picker.replaceChildren(...replies.map((reply) => {
        const name = reply.split === 'diagnostic' ? `${reply.title} · diagnostic` : `${reply.title} · ${reply.id.replaceAll('-', ' ')}`;
        const option = element('option', name);
        option.value = reply.id;
        return option;
      }));
      blindSpots.replaceChildren(...report.knownBlindSpots.map(({ replyId, title, explanation }) => {
        const notice = element('article', '');
        notice.className = 'blind-spot-notice';
        const link = element('a', 'Show saved example');
        link.href = '#testing-saved-example';
        link.setAttribute('aria-label', `Show saved example for ${title}`);
        link.addEventListener('click', () => {
          picker.value = replyId;
          showReply();
          details.focus({ preventScroll: true });
        });
        notice.append(element('strong', title), element('p', explanation), link);
        return notice;
      }));
      showReply();
      results.hidden = false;
    } catch {
      status.textContent = 'The saved replay could not be loaded.';
    } finally {
      button.disabled = false;
    }
  });
}
