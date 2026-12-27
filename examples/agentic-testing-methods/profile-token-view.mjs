import { profileLabel } from './profile-usage.mjs';
const signed = value => (value > 0 ? '+' : '') + value + '%';

export function tokenChange({ name, comparedTo, changePercent, average }) {
  if (name === 'PF0') return 'No model';
  if (average === null) return 'No estimate';
  if (!comparedTo) return 'Baseline';
  if (changePercent === null) return 'No comparison';
  return signed(changePercent) + ' vs ' + comparedTo;
}

export function tokenIndicator(estimate, compact = false) {
  const node = document.createElement('div');
  node.className = 'token-indicator';
  const { name, average, timeChangePercent, changePercent, comparedTo } = estimate;
  const tokens = average === null ? '—' : average === 0 ? '0' : '≈' + average.toLocaleString('en-US');
  const row = (tag, text) => {
    const part = document.createElement(tag);
    part.textContent = profileLabel(text);
    node.append(part);
  };
  if (compact) {
    row('strong', name + (comparedTo ? ' vs ' + comparedTo : ''));
    row('span', tokens + ' tokens');
    row('span', changePercent === null ? (name === 'PF1' && average !== null ? 'Token baseline' : tokenChange(estimate))
      : 'Tokens ' + signed(changePercent));
    row('span', timeChangePercent === null ? (name === 'PF1' ? 'Time baseline' : 'Time —') : 'Time ' + signed(timeChangePercent));
  } else {
    row('span', 'Pilot · ' + tokens + ' tokens/reply');
    row('strong', tokenChange(estimate));
    row('span', 'Pilot execution time');
    row('strong', timeChangePercent === null ? (name === 'PF1' ? 'Baseline' : '—')
      : signed(timeChangePercent) + ' vs ' + comparedTo);
  }
  return node;
}

export function tokenBasis({ replies }) {
  const note = document.createElement('details');
  note.className = 'muted token-basis';
  const heading = document.createElement('summary');
  heading.textContent = 'Token and time estimates · ' + replies + ' matched pilot ' + (replies === 1 ? 'reply' : 'replies');
  const body = document.createElement('p');
  body.textContent = 'The pilot compares standalone totals on the same replies. TP1 is the first model-based profile. '
    + 'Time is the sum of the sequential testing calls, including the shared tester and any reconciliation. '
    + 'The agent under test and separate results review are excluded. A positive time change means longer, a negative one means faster. '
    + 'These beta-model trials ran one test at a time. Timing is descriptive and has no effect on verdicts or test complexity. '
    + 'Offline replay uses the original measurements and makes no model calls.';
  note.append(heading, body);
  return note;
}

export function measuredTimeLabel({ elapsedMs, comparedTo, changePercent }) {
  if (elapsedMs === null) return 'Unavailable';
  if (!comparedTo) return 'Baseline';
  if (changePercent === null) return 'No matched ' + comparedTo + ' time';
  return signed(changePercent) + ' vs ' + comparedTo;
}

export function timingDetails(timing) {
  const node = document.createElement('details');
  node.className = 'measured-time';
  const label = document.createElement('summary');
  label.textContent = 'Measured time · ' + profileLabel(measuredTimeLabel(timing));
  const info = document.createElement('p');
  info.className = 'muted';
  const { elapsedMs, baselineMs, comparedTo } = timing;
  const ms = value => value.toLocaleString('en-US') + ' ms';
  info.textContent = elapsedMs === null
    ? 'A complete live assessment with recorded testing times is required. Scripted examples have no measured time.'
    : 'Original testing calls · ' + ms(elapsedMs)
      + (baselineMs !== null ? ' compared with ' + ms(baselineMs) + ' for ' + profileLabel(comparedTo) + '.'
        : comparedTo ? '. A complete ' + profileLabel(comparedTo) + ' timing for the same initial assessment is required.' : '.')
      + ' Includes reused stages. Excludes the subject, separate results review and replay overhead. Timing does not affect scoring.';
  node.append(label, info);
  return node;
}
