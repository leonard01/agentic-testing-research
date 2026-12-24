export function replyReferenceStatus(assessments) {
  if (assessments.some((item) => item?.status === 'FAIL')) return 'FAIL';
  if (assessments.length && assessments.every((item) => item?.status === 'PASS')) return 'PASS';
  return null;
}

export function replyVerificationLabel(status) {
  return status === 'PASS' ? 'Verified valid' : status === 'FAIL' ? 'Verified invalid' : null;
}

export function caseReplyReferenceStatus(baseline, checks, referenceDecision) {
  const references = checks.map(({ reference }) => reference);
  if (!referenceDecision && !references.some(Boolean)) return null;
  if (checks.length < (baseline?.requirements?.length ?? 0)) references.push(null);
  // The expected label is part of the case specification and is checked independently of the tester.
  // Include it in the whole-reply reference even when the review covers only the extended fields.
  const labelFromCase = baseline?.expectedDecision && ['PASS', 'FAIL'].includes(baseline.decision?.status)
    ? baseline.decision : null;
  const label = referenceDecision && labelFromCase && referenceDecision.status !== labelFromCase.status
    ? null : referenceDecision ?? labelFromCase;
  return replyReferenceStatus([label, ...references]);
}

export function assessTestVerdict(baseline, checks, referenceDecision, labelOnly, usable) {
  const required = [baseline?.decision?.status, ...(!labelOnly ? checks.map(({ verdict }) => verdict?.status) : [])];
  const cannotComplete = !usable || required.some((status) => !['PASS', 'FAIL'].includes(status));
  const verdict = !cannotComplete && required.every((value) => value === 'PASS') ? 'Pass' : 'Fail';
  const referenceStatus = caseReplyReferenceStatus(baseline, checks, referenceDecision);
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
        ? 'See the saved examples for what this profile has missed on this case.'
        : 'The saved reference assessments are shown beside each unchecked requirement.'), rows };
  }
  const unresolved = rows.filter(({ verdict }) => !['PASS', 'FAIL'].includes(verdict?.status));
  if (unresolved.length) {
    return { title: decision + ' · ' + count(unresolved, 'requirement') + ' unresolved',
      explanation: 'An unresolved requirement has no pass or fail verdict.', rows };
  }
  return { title: decision + ' · ' + count(rows, 'requirement') + ' assessed',
    explanation: run.mode === 'live' ? 'These checks apply to the fresh reply. The saved examples show how the profile judged earlier replies.'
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
