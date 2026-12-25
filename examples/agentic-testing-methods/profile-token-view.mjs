export function tokenChange({ name, comparedTo, changePercent, average }) {
  if (name === 'PF0') return 'No model';
  if (average === null) return 'No estimate';
  if (!comparedTo) return 'Baseline';
  if (changePercent === null) return 'No comparison';
  return (changePercent > 0 ? '+' : '') + changePercent + '% vs ' + comparedTo;
}

export function tokenIndicator(estimate, compact = false) {
  const node = document.createElement('div');
  node.className = 'token-indicator';
  const label = document.createElement('span');
  const { name, average } = estimate;
  const tokens = average === null ? '—' : average === 0 ? '0' : '≈' + average.toLocaleString('en-US');
  label.textContent = compact ? name + ' · ' + tokens : 'Pilot · ' + tokens + ' tokens/reply';
  const change = document.createElement('strong');
  change.textContent = tokenChange(estimate);
  node.append(label, change);
  return node;
}

export function tokenBasis({ replies }) {
  const note = document.createElement('details');
  note.className = 'muted token-basis';
  const heading = document.createElement('summary');
  heading.textContent = 'Average testing tokens per reply · ' + replies + ' matched pilot ' + (replies === 1 ? 'reply' : 'replies');
  const body = document.createElement('p');
  body.textContent = 'Each percentage compares standalone token totals with the preceding profile on the same saved replies. '
    + 'PF0 uses no model tokens, so PF1 is the baseline. Each profile includes its full testing workflow, including any reconciliation. '
    + 'The agent under test and the separate Test Results Review Agent are excluded. Actual usage varies. Offline replay uses no tokens.';
  note.append(heading, body);
  return note;
}
