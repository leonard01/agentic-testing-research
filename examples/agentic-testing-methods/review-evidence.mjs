import { createHash } from 'node:crypto';

export function fingerprint(value) {
  const canonical = (item) => {
    if (Array.isArray(item)) return item.map(canonical);
    if (item && typeof item === 'object') return Object.fromEntries(
      Object.keys(item).sort().map((key) => [key, canonical(item[key])]));
    return item;
  };
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

const decided = (status) => status === 'PASS' || status === 'FAIL';

function summarize(field, trials, conflict) {
  const outcomes = trials.map(({ id, rows }) => {
    const check = rows.find((row) => row.field === field);
    return { id, status: check?.status, reference: conflict ? null : check?.reference };
  });
  const count = (reference, status) => outcomes.filter((row) => row.reference === reference
    && (status ? row.status === status : decided(row.status))).map(({ id }) => id);
  const falseFails = count('PASS', 'FAIL');
  const falsePasses = count('FAIL', 'PASS');
  const valid = count('PASS').length;
  const invalid = count('FAIL').length;
  const errors = falseFails.length + falsePasses.length;
  const disagreement = new Set(outcomes.map(({ status }) => status).filter(decided)).size > 1;
  const finding = conflict ? 'Reference disputed' : disagreement ? 'Inconsistent'
    : errors === outcomes.length && errors > 1 ? 'Consistently wrong'
      : errors ? 'Error observed' : valid + invalid > 1 ? 'No error observed in these repeats' : 'Insufficient evidence';
  return { field, finding, valid, invalid, falseFails, falsePasses,
    unchecked: outcomes.filter(({ status }) => !decided(status)).map(({ id }) => id),
    unadjudicated: outcomes.filter(({ status, reference }) => decided(status) && !decided(reference)).map(({ id }) => id) };
}

export function calculateReviewEvidence(target, independent, history, issues) {
  const seen = new Set();
  const pairs = new Set();
  const trials = [target, ...history.filter(({ id }) => id !== target.id)]
    .filter(({ caseId, profile }) => caseId === target.caseId && profile.id === target.profile.id)
    .map((trial) => {
      const group = trial.design !== target.design ? 'Different request or configuration'
        : trial.profile.evaluator !== target.profile.evaluator ? 'Different evaluator version'
          : trial.configuration !== target.configuration ? 'Different verifier configuration'
            : trial.referenceRevision !== target.referenceRevision && trial.replyKey === target.replyKey ? 'Different reference'
              : trial.replyKey === target.replyKey ? 'Exact reply' : 'Other reply';
      const duplicate = seen.has(trial.trialId) || (trial.pairId && pairs.has(trial.pairId));
      const exclusion = trial.incomplete ? 'Incomplete' : !trial.trialId ? 'Replay or unknown call identity'
        : duplicate ? 'Repeated call or PF1 parent' : !trial.comparable ? 'Verifier settings unavailable' : null;
      if (!exclusion && (group === 'Exact reply' || group === 'Other reply')) {
        seen.add(trial.trialId);
        if (trial.pairId) pairs.add(trial.pairId);
      }
      const matchedFields = target.rows.filter(({ field }) => fingerprint(Object.entries(trial.fixture.answer)
        .filter(([key]) => key !== field).sort()) === fingerprint(Object.entries(target.fixture.answer)
        .filter(([key]) => key !== field).sort())).map(({ field }) => field);
      return { id: trial.id, replyId: trial.replyId, group, exclusion, source: trial.source,
        evaluator: trial.profile.evaluator ?? null, models: [...new Set(trial.settings.map((settings) => settings?.model).filter(Boolean))],
        referenceRevision: trial.referenceRevision, rows: trial.measures, disputed: trial.disputed, matchedFields };
    });
  const exact = trials.filter(({ group, exclusion }) => group === 'Exact reply' && !exclusion);
  const disputes = new Set(independent.checks.filter(({ referenceConflict }) => referenceConflict).map(({ field }) => field));
  for (const trial of exact) for (const field of trial.disputed) disputes.add(field);
  if (disputes.size) disputes.add('result');
  const reliability = target.measures.map(({ field }) => summarize(field, exact, disputes.has(field)));
  const matched = trials.filter(({ group, exclusion }) => !exclusion && (group === 'Exact reply' || group === 'Other reply'));
  const adequacy = target.rows.map(({ field, label, description }) => {
    const qualified = matched.filter((trial) => trial.matchedFields.includes(field) && !trial.disputed.includes(field)
      && !(trial.group === 'Exact reply' && disputes.has(field)));
    const refs = (status) => qualified.filter(({ rows }) => rows.some((r) => r.field === field && r.reference === status));
    const valid = refs('PASS');
    const invalid = refs('FAIL');
    const detected = invalid.filter(({ rows }) => rows.some((row) => row.field === field && row.status === 'FAIL'));
    const missed = invalid.filter(({ rows }) => rows.some((row) => row.field === field && row.status === 'PASS'));
    const unchecked = invalid.filter(({ rows }) => rows.some((row) => row.field === field && !decided(row.status)));
    return { field, label, evidenceNeeded: description,
      validExamples: new Set(valid.map(({ replyId }) => replyId)).size,
      defectiveExamples: new Set(invalid.map(({ replyId }) => replyId)).size,
      detected: detected.map(({ id }) => id), missed: missed.map(({ id }) => id), unchecked: unchecked.map(({ id }) => id),
      finding: !invalid.length ? 'Detection of a defective reply remains untested'
        : missed.length || unchecked.length ? 'Defective reply exposed a missed or unchecked obligation'
          : 'Detection observed for this matched scope' };
  });
  const assessed = trials.filter((trial) => trial.id === target.id || exact.includes(trial));
  const masked = assessed.flatMap(({ id, rows }) => {
    const overall = rows.find(({ field }) => field === 'result');
    return !disputes.has('result') && decided(overall?.reference) && overall.status === overall.reference
      ? rows.filter(({ field, status, reference }) => field !== 'result' && !disputes.has(field)
        && decided(status) && decided(reference) && status !== reference).map(({ field }) => ({ id, field })) : [];
  });
  return { comparableAssessments: exact.length, trials, reliability, adequacy, masked,
    referenceConflicts: [...disputes], issues, current: { verdict: target.measures[0].status,
      reference: disputes.has('result') ? 'Disputed' : target.measures[0].reference, review: independent.status } };
}

export function scoreReviewDiagnosis(diagnosis, adjudication) {
  const warning = new Set(['inconsistent', 'consistently-wrong', 'error-observed', 'reference-disputed', 'defect-untested', 'defect-missed']);
  return Object.entries(adjudication).map(([aspect, expected]) => {
    const observed = diagnosis?.[aspect];
    const agreement = expected.field === observed?.field && expected.conclusion === observed.conclusion;
    let outcome = 'Different diagnosis';
    if (!observed || observed.conclusion === 'insufficient') outcome = 'Abstention';
    else if (agreement) outcome = 'Match';
    else if (warning.has(expected.conclusion) && !warning.has(observed.conclusion)) outcome = 'Missed warning';
    else if (!warning.has(expected.conclusion) && warning.has(observed.conclusion)) outcome = 'False alarm';
    return { aspect, expected, observed: observed ?? null, outcome };
  });
}
