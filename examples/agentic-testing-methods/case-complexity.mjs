export const complexityGroups = [
  { id: 'unconfirmed', description: 'The saved evidence does not yet establish the minimum reliable profile.' },
  { id: '1', description: 'PF0 reliably verifies all required checks and controls.' },
  { id: '2', description: 'PF1 is the minimum reliable profile.' },
  { id: '3', description: 'PF2 reliably verifies the full case and corrects a repeated PF1 error on the same reply.' },
  { id: '4', description: 'PF3 is the minimum reliable profile. PF3 is currently proposed.' },
  { id: 'lower-bound', description: 'Every available profile through PF2 is insufficient. Level 4 or higher.' },
];

const decided = (verdict) => verdict === 'PASS' || verdict === 'FAIL';
const whole = (values) => values.includes('FAIL') ? 'FAIL' : values.every((value) => value === 'PASS') ? 'PASS' : null;

function planProblem(scope, plan) {
  if (!plan) return 'A confirmation plan and independently adjudicated controls have not been recorded.';
  if (plan.scopeRevision !== scope.revision) return 'The frozen case, requirements or replies changed. Record a new confirmation plan.';
  const { criteria, controls } = plan;
  if (!Number.isFinite(Date.parse(plan.frozenUtc)) || !criteria
    || !Number.isInteger(criteria.minTrialsPerReply) || criteria.minTrialsPerReply < 1
    || !Number.isInteger(criteria.minFailuresToRuleOut) || criteria.minFailuresToRuleOut < 2
    || !Number.isInteger(criteria.maxErrorsPerReply) || criteria.maxErrorsPerReply < 0
    || criteria.maxErrorsPerReply >= criteria.minTrialsPerReply || criteria.minFailuresToRuleOut <= criteria.maxErrorsPerReply
    || !Number.isInteger(criteria.maxUnresolvedPerReply) || criteria.maxUnresolvedPerReply < 0) {
    return 'Record minimum repeats and acceptable error and unresolved limits before confirmation.';
  }
  if (!Array.isArray(controls) || new Set(controls.map(({ replyId }) => replyId)).size !== controls.length
    || !controls.every(({ replyId, revision, judgments, adjudication }) => {
      const reply = scope.replies.find(({ id }) => id === replyId);
      return reply?.revision === revision && adjudication?.status === 'Independent'
        && typeof adjudication.evidence === 'string' && Boolean(adjudication.evidence.trim())
        && scope.fields.every((field) => decided(judgments?.[field]));
    })) return 'Freeze each control and record independently adjudicated judgments for every required check.';
  const inputs = new Set(controls.map(({ replyId }) => scope.replies.find(({ id }) => id === replyId).requestRevision));
  if (inputs.size > 1) return 'Matched controls must use the same agent, request, requirements and evidence.';
  for (const field of scope.fields) {
    const pair = controls.some((valid) => valid.judgments[field] === 'PASS' && controls.some((defective) =>
      defective.judgments[field] === 'FAIL' && scope.fields.every((other) =>
        other === field || valid.judgments[other] === defective.judgments[other])));
    if (!pair) return 'A matched valid and defective control is missing for ' + field + '.';
  }
  return '';
}

function matchesControl(trial, control, fields) {
  return trial.verdict === whole(fields.map((field) => control.judgments[field]))
    && fields.every((field) => trial.checks[field] === control.judgments[field]);
}

export function classifyCaseComplexity({ scope, profiles, trials, plans = [] }) {
  const [plan, ...priorPlans] = [...plans].reverse();
  const initialProfiles = profiles.map((profile) => {
    const requiredUnchecked = scope.fields.filter((field) => !profile.supported.includes(field));
    return { id: profile.id, evaluator: profile.evaluator, requiredUnchecked, rows: [],
      status: requiredUnchecked.length ? 'Insufficient' : 'Unconfirmed' };
  });
  const basic = { caseId: scope.caseId, scope, plan: plan ?? null,
    priorPlans, state: 'Unconfirmed', group: 'unconfirmed', level: null, minimumProfile: null, profiles: initialProfiles,
    observations: trials.map(({ verdict, checks, parent, ...trial }) => ({ ...trial, verdict, checks, parentId: parent?.id })) };
  const problem = planProblem(scope, plan);
  if (problem) return { ...basic, gaps: [problem] };
  const { criteria, controls } = plan;
  const overridesReference = (trial, control) => trial.overrideFields?.some((field) =>
    trial.rawChecks[field] === control.judgments[field] && trial.checks[field] !== control.judgments[field]);
  const acceptedIds = new Set();
  const results = profiles.map((profile) => {
    const required = scope.fields.filter((field) => !profile.supported.includes(field));
    const version = plan.profileRevisions?.[profile.id];
    const used = new Set();
    const rows = controls.map((control) => {
      const assessed = trials.filter((trial) => trial.profileId === profile.id && trial.replyId === control.replyId);
      const qualifying = assessed.filter((trial) => trial.replyRevision === control.revision
        && profile.evaluator === trial.evaluator && version && version === trial.profileRevision
        && ['Live', 'Deterministic'].includes(trial.source) && !trial.exclusion
        && !trial.scoringDefect && !trial.referenceDisputed && Date.parse(trial.finishedUtc) >= Date.parse(plan.frozenUtc)
        && !overridesReference(trial, control));
      const unresolved = new Set();
      const repeats = new Set();
      const complete = qualifying.filter((trial) => {
        if (!trial.callId || used.has(trial.callId) || (trial.parent && repeats.has(trial.parent.callId))) return false;
        used.add(trial.callId);
        if (trial.parent) repeats.add(trial.parent.callId);
        acceptedIds.add(trial.id);
        if (!decided(trial.verdict) || scope.fields.some((field) => !decided(trial.checks[field]))) {
          unresolved.add(trial.id);
          return false;
        }
        return true;
      });
      const errors = complete.filter((trial) => !matchesControl(trial, control, scope.fields));
      const recurring = ['result', ...scope.fields].flatMap((field) => {
        const ids = errors.filter((trial) => field === 'result' ? trial.verdict !== whole(scope.fields.map((f) => control.judgments[f]))
          : trial.checks[field] !== control.judgments[field]).map(({ id }) => id);
        return ids.length >= criteria.minFailuresToRuleOut ? [{ field, ids }] : [];
      });
      const corrections = scope.fields.flatMap((field) => {
        const paired = complete.filter((trial) => trial.parent?.checks[field] !== control.judgments[field]
          && decided(trial.parent?.checks[field]) && matchesControl(trial, control, scope.fields))
          .map(({ id, parent }) => ({ id, parentId: parent.id }));
        return paired.length >= 2 ? [{ field, paired }] : [];
      });
      const clean = complete.length >= (profile.id === 'PF0' ? 1 : criteria.minTrialsPerReply)
        && errors.length <= criteria.maxErrorsPerReply && unresolved.size <= criteria.maxUnresolvedPerReply;
      return { replyId: control.replyId, complete: complete.map(({ id }) => id), errors: errors.map(({ id }) => id),
        unresolved: [...unresolved], recurring, corrections, clean };
    });
    const missing = required.length > 0;
    const repeatedMiss = rows.some(({ recurring }) => recurring.length);
    const clean = !missing && rows.every((row) => row.clean);
    return { id: profile.id, evaluator: profile.evaluator, version: version ?? null, requiredUnchecked: required,
      status: clean ? 'Reliable' : missing || repeatedMiss ? 'Insufficient' : 'Unconfirmed', rows };
  });
  // Require the PF2 corrections to address a reproduced PF1 error on the same reply and obligation.
  const tester = results.find(({ id }) => id === 'PF1');
  const reviewer = results.find(({ id }) => id === 'PF2');
  if (reviewer?.status === 'Reliable' && tester?.status === 'Insufficient') {
    const correction = reviewer.rows.some(({ replyId, corrections }) => corrections.some(({ field, paired }) =>
      tester.rows.some((row) => row.replyId === replyId && row.recurring.some((miss) => miss.field === field
        && paired.filter(({ parentId }) => miss.ids.includes(parentId)).length >= 2))));
    if (!correction) {
      reviewer.status = 'Unconfirmed';
      reviewer.gap = 'Two distinct clean PF2 pairs must correct the reproduced PF1 error on the exact reply.';
    }
  }
  const index = results.findIndex(({ status }, i) => status === 'Reliable'
    && results.slice(0, i).every((entry) => entry.status === 'Insufficient'));
  const record = { ...basic, profiles: results, observations: basic.observations.map((trial) => {
    const control = controls.find(({ replyId }) => replyId === trial.replyId);
    const exclusion = trial.exclusion ?? (trial.referenceDisputed ? 'Reference disputed'
      : trial.scoringDefect || (control && overridesReference(trial, control)) ? 'Scoring defect'
        : !acceptedIds.has(trial.id) ? 'Outside confirmation criteria or duplicate' : null);
    return { ...trial, counted: acceptedIds.has(trial.id), exclusion };
  }) };
  if (index >= 0) return { ...record, state: 'Confirmed', group: String(index + 1), level: index + 1,
    minimumProfile: results[index].id, gaps: [] };
  const missing = results.findIndex(({ status }) => status !== 'Insufficient');
  const bound = missing < 0 ? results.length + 1 : missing + 1;
  return { ...record, ...(bound >= 4 ? { state: 'Lower bound', group: 'lower-bound', level: bound } : {}),
    gaps: results.filter(({ status }) => status === 'Unconfirmed').map(({ id, gap }) =>
      gap ?? id + ' needs sufficient completed trials across the adjudicated controls.') };
}
