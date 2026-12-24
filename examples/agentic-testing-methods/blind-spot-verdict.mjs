export function assessTestVerdict(baseline, checks, referenceDecision, labelOnly, usable) {
  const required = [baseline?.decision?.status, ...(!labelOnly ? checks.map(({ verdict }) => verdict?.status) : [])];
  const cannotComplete = !usable || required.some((status) => !['PASS', 'FAIL'].includes(status));
  const verdict = !cannotComplete && required.every((value) => value === 'PASS') ? 'Pass' : 'Fail';
  const referenceStatus = referenceDecision?.status ?? (checks.some(({ reference }) => reference?.status === 'FAIL') ? 'FAIL'
    : checks.length && checks.every(({ reference }) => reference?.status === 'PASS') ? 'PASS' : null);
  let assessment = 'Not established';
  if (referenceStatus && !cannotComplete) {
    assessment = verdict.toUpperCase() === referenceStatus ? 'Matches reviewed outcome'
      : verdict === 'Pass' ? 'False pass' : 'False fail';
  }
  return { verdict, assessment, cannotComplete, referenceStatus };
}

export function explainBlindSpotVerdict(run) {
  const decisionStatus = run.baseline?.decision?.status;
  const decision = decisionStatus === 'PASS' ? 'Decision label passed' : 'Decision label ' + (decisionStatus ?? 'unscored');
  const labelOnly = run.profile.id === 'decision-only';
  const rows = (run.checks ?? run.baseline?.requirements ?? []).map((check) => {
    const verdict = labelOnly ? check.methods?.decisionOnly ?? check.check : check.methods?.withChecks;
    const expected = check.reference?.status;
    let error = null;
    if (expected === 'FAIL' && verdict?.status === 'PASS') error = 'False pass';
    if (expected === 'PASS' && verdict?.status === 'FAIL') error = 'False fail';
    return { ...check, verdict, error };
  });
  const errors = rows.filter(({ error }) => error);
  const unchecked = rows.filter(({ verdict }) => verdict?.status === 'UNCHECKED');
  const missed = unchecked.filter(({ reference }) => reference?.status === 'FAIL');
  const count = (items, noun) => items.length + ' ' + noun + (items.length === 1 ? '' : 's');
  if (!run.baseline) {
    return { title: 'No scorable reply', explanation: 'See the captured output and completion status below.', rows };
  }
  if (errors.length) {
    return { title: 'Evaluator error · ' + errors.map(({ error, label }) => error + ' for ' + label.toLowerCase()).join(' · '),
      explanation: 'The profile verdict disagrees with the saved reference for this exact reply.', rows };
  }
  if (missed.length) {
    return { title: 'Coverage gap demonstrated · ' + count(missed, 'failed requirement') + ' unchecked',
      explanation: decision + '. The saved reference identifies a problem in wording the profile did not assess.', rows };
  }
  if (unchecked.length) {
    return { title: decision + ' · ' + count(unchecked, 'requirement') + ' unchecked',
      explanation: 'This profile checks the decision label only. ' + (run.mode === 'live'
        ? 'A false pass or false fail requires an independent assessment of this exact reply.'
        : 'The saved reference assessments are shown beside each unchecked requirement.'), rows };
  }
  const unresolved = rows.filter(({ verdict }) => !['PASS', 'FAIL'].includes(verdict?.status));
  if (unresolved.length) {
    return { title: decision + ' · ' + count(unresolved, 'requirement') + ' unresolved',
      explanation: 'An unresolved requirement has no pass or fail verdict.', rows };
  }
  return { title: decision + ' · ' + count(rows, 'requirement') + ' assessed',
    explanation: run.mode === 'live' ? 'These are the profile’s judgments. An independent assessment is needed to identify a false pass or false fail.'
      : 'The requirement verdicts agree with the saved reference assessments.', rows };
}

export function blindSpotResultSteps(run, rows) {
  const steps = [];
  for (const stage of run.stages ?? []) {
    if (stage.error) steps.push({ kind: 'execution', stage, priority: 0 });
  }
  if (run.baseline) {
    steps.push({ kind: 'decision', priority: run.baseline.decision.status === 'PASS' ? 4 : 2 });
  }
  for (const check of rows) {
    const status = check.verdict?.status;
    let priority = 4;
    if (check.error || (status === 'UNCHECKED' && check.reference?.status === 'FAIL')) priority = 1;
    else if (status !== 'PASS' && status !== 'UNCHECKED') priority = 2;
    else if (status === 'UNCHECKED') priority = 3;
    steps.push({ kind: 'requirement', check, priority });
  }
  return steps.sort((left, right) => left.priority - right.priority);
}
