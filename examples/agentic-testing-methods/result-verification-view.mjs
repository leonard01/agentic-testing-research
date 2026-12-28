import { testComplexityLabel } from './case-complexity.mjs';
import { profileLabel, usageText } from './profile-usage.mjs';
function text(tag, content) {
  const node = document.createElement(tag);
  node.textContent = typeof content === 'string' ? profileLabel(content) : content;
  return node;
}

export function caseComplexityDetails(report) {
  const fragment = document.createDocumentFragment();
  if (!report) return fragment;
  const level = report.level == null ? report.state : testComplexityLabel(report.level)
    + (report.state === 'Lower bound' ? ' or higher' : ' · ' + profileLabel(report.minimumProfile) + ' and up');
  const panel = text('details', '');
  panel.append(text('summary', 'Test complexity · ' + level));
  for (const gap of report.gaps) panel.append(text('p', gap));
  for (const { id, status, issues } of report.profiles) {
    panel.append(text('h4', profileLabel(id) + ' · ' + status));
    for (const issue of issues) {
      const params = new URLSearchParams({ case: report.caseId, reply: issue.replyId });
      if (issue.attemptId) params.set('attempt', issue.attemptId);
      const link = text('a', issue.replyId);
      link.href = '/request-results?' + params;
      const row = text('p', [issue.assessment, issue.field, issue.source].filter(Boolean).join(' · ') + ' · ');
      row.append(link);
      panel.append(row);
    }
  }
  const exportLink = text('a', 'Download test complexity evidence');
  exportLink.href = '/api/case-complexity?' + new URLSearchParams({ case: report.caseId });
  exportLink.download = report.caseId + '-complexity.json';
  panel.append(exportLink);
  fragment.append(panel);
  return fragment;
}

export function reviewDetails(verification) {
  if (!verification) return null;
  const details = document.createElement('details');
  details.append(text('summary', 'RP1 · Independent review details'), text('p', verification.reason));
  const calculation=verification.analysis?.calculation;
  if(calculation)details.append(text('p','Numerical evidence · '+calculation.status+' · '+(calculation.reason??'Review incomplete')));
  if (verification.analysis?.reliabilityWarning) {
    const notice = text('p', verification.analysis.reliabilityWarning);
    notice.className = 'flag';
    details.append(notice);
  }
  const stage = verification.stage;
  if (stage) {
    const usage = usageText(stage.usage);
    details.append(text('p', 'Blind review · ' + stage.id + ' · ' + stage.stop + ' · ' + usage
      + (stage.elapsedMs == null ? '' : ' · ' + stage.elapsedMs + ' ms')));
  }
  for (const check of verification.checks) {
    const evidence = check.evidence?.length ? ' Records ' + check.evidence.join(', ') + '.' : '';
    details.append(text('h4', check.label), text('p', 'Profile ' + (check.profileStatus ?? 'unavailable')
      + ' · Independent review ' + check.reviewStatus));
    if (check.quote) details.append(text('blockquote', check.quote));
    details.append(text('p', check.explanation + evidence));
    if (check.reason) details.append(text('p', check.reason));
    if (check.referenceConflict) details.append(text('p', 'The review conflicts with the saved reference.'));
  }
  return details;
}

export function reviewAnalysis(verification, { caseId, nonce, perCallLimit, refresh } = {}) {
  const { analysis } = verification ?? {};
  if (!analysis) return document.createDocumentFragment();
  const section = text('section', '');
  const { evidence, diagnosis } = analysis;
  const { reliability, adequacy, comparableAssessments, trials } = evidence;
  const trialLink = (id) => {
    const trial = trials.find((item) => item.id === id);
    const link = text('a', trial?.source === 'Scripted calibration' ? 'Run ' + Number(id.slice(-2)) : id);
    const params = new URLSearchParams({ case: caseId, reply: trial?.replyId });
    if (trial?.source === 'Scripted calibration') params.set('calibration', id);
    else if (trial?.replyId !== id) params.set('attempt', id);
    link.href = '/request-results?' + params;
    return link;
  };
  const links = (title, ids) => {
    const row = text('p', title + ' ');
    ids.forEach((id, index) => row.append(index ? ', ' : '', trialLink(id)));
    return row;
  };
  const citations = (item) => [
    ...(item.runIds.length ? [links('Supporting runs', item.runIds)] : []),
    ...(item.contraryRunIds?.length ? [links('Contradictory runs', item.contraryRunIds)] : []),
  ];
  const fieldLabel = (field) => field === 'result' ? 'Whole reply'
    : verification.checks.find((item) => item.field === field)?.label ?? field;
  section.append(text('h3', 'Verification reliability'), text('p', comparableAssessments + ' comparable independent assessments of this reply.'),
    text('p', evidence.current.reference === 'Disputed' ? 'The current reference needs adjudication.'
      : evidence.current.reference ? 'Current result · ' + evidence.current.verdict + ' · Reference ' + evidence.current.reference
        : 'Current result has no adjudicated reference.'));
  for (const item of reliability) {
    section.append(text('p', fieldLabel(item.field) + ' · ' + item.finding + ' · ' + item.falseFails.length + ' false fails / '
      + item.valid + ' valid assessments · ' + item.falsePasses.length + ' false passes / ' + item.invalid + ' defective assessments'));
    if (item.falseFails.length) section.append(links('False fails', item.falseFails));
    if (item.falsePasses.length) section.append(links('False passes', item.falsePasses));
  }
  for (const item of evidence.masked) section.append(links('Matching whole-reply verdict missed ' + fieldLabel(item.field) + ' in', [item.id]));
  if (diagnosis) section.append(text('p', 'Review agent · ' + fieldLabel(diagnosis.reliability.field) + ' · ' + diagnosis.reliability.finding),
    text('p', 'Possible cause · ' + diagnosis.reliability.possibleCause), ...citations(diagnosis.reliability));
  section.append(text('h3', 'Test adequacy'));
  for (const item of adequacy) {
    section.append(text('p', item.label + ' · ' + item.finding), text('p', item.validExamples + ' valid and '
      + item.defectiveExamples + ' defective distinct replies with the same configuration and other reply fields.'),
    text('p', item.evidenceNeeded));
    if (item.detected.length) section.append(links('Detected', item.detected));
    if (item.missed.length) section.append(links('Missed', item.missed));
    if (item.unchecked.length) section.append(links('Unchecked', item.unchecked));
  }
  if (diagnosis) section.append(text('p', 'Review agent · ' + fieldLabel(diagnosis.adequacy.field) + ' · ' + diagnosis.adequacy.finding),
    ...citations(diagnosis.adequacy), text('p', 'Proposed counterexample · ' + diagnosis.adequacy.counterexample));
  const recommendation = diagnosis?.recommendation ?? analysis.recommendation;
  if (recommendation) section.append(text('h3', 'Recommended next experiment'), text('p', recommendation));
  if (analysis.caseComplexity) section.append(caseComplexityDetails(analysis.caseComplexity));
  if (diagnosis?.complexityRecommendation) section.append(text('p', 'Review recommendation · ' + diagnosis.complexityRecommendation.reason));
  if (analysis.reason) section.append(text('p', 'Review incomplete · ' + analysis.reason));
  const history = text('details', '');
  history.append(text('summary', 'Assessment history and review call usage'));
  for (const trial of trials) {
    const row = links([trial.group, trial.source, trial.evaluator, ...trial.models, trial.exclusion].filter(Boolean).join(' · '), [trial.id]);
    row.append(' · ' + trial.rows.map(({ field, status, reference }) =>
      fieldLabel(field) + ' ' + (status ?? 'Unscored') + (reference ? ' / reference ' + reference : '')).join(' · '));
    history.append(row);
  }
  for (const issue of evidence.issues) history.append(text('p', [issue.kind, issue.field, issue.note,
    issue.resolution ? 'Resolved on original reply' : 'Open'].filter(Boolean).join(' · ')));
  for (const stage of analysis.attempts) history.append(text('p', 'Reliability and adequacy call · ' + stage.id + ' · ' + stage.stop
    + ' · ' + (usageText(stage.usage)) + (stage.elapsedMs == null ? '' : ' · ' + stage.elapsedMs + ' ms')));
  section.append(history);
  const id = trials[0]?.id;
  if (id) {
    const evidenceLink = text('a', 'Download review evidence');
    evidenceLink.href = '/runs/' + id + '.json';
    const download = text('p', '');
    download.append(evidenceLink);
    section.append(download);
  }
  if (id && nonce && refresh && analysis.status === 'Incomplete' && verification.stage?.usable) {
    const form = text('form', '');
    const label = text('label', '');
    const confirm = text('input', '');
    confirm.type = 'checkbox';
    confirm.required = true;
    label.append(confirm, ' Confirm one review call · ' + perCallLimit.toLocaleString() + ' tokens maximum · no retries');
    const submit = text('button', 'Retry reliability and adequacy review');
    const status = text('p', '');
    status.setAttribute('role', 'status');
    form.append(label, submit, status);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const response = await fetch('/api/result-review/retry', { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce },
          body: JSON.stringify({ id, confirmLive: confirm.checked }) });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        await refresh();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    section.append(form);
  }
  return section;
}
