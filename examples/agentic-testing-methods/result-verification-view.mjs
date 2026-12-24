function text(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}

export function currentVerificationLabel(headline) {
  return !headline.cannotComplete && headline.assessment === 'Matches reviewed outcome' ? 'Verified' : 'Not verified';
}

export function reviewDetails(verification) {
  if (!verification) return null;
  const details = document.createElement('details');
  details.append(text('summary', 'Independent review details'), text('p', verification.reason));
  const stage = verification.stage;
  if (stage) {
    const usage = stage.usage ? stage.usage.total + ' tokens' : 'token usage unavailable';
    details.append(text('p', 'Separate review · ' + stage.stop + ' · ' + usage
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
