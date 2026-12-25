import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { classifyCaseComplexity } from './case-complexity.mjs';
import { bundledComparisons, caseComplexityReport } from './request-comparison.mjs';
import { createUiServer } from './ui-server.mjs';

const frozenUtc = '2026-01-01T00:00:00Z';
const finishedUtc = '2026-01-02T00:00:00Z';
const fixture = (fields = ['decision', 'question']) => {
  const scope = { caseId: 'control', revision: 'case-v1', fields,
    replies: fields.flatMap((field) => ['valid', 'defective'].map((kind) => ({
      id: field + '-' + kind, revision: field + '-' + kind + '-v1', field, kind,
    }))) };
  const profiles = [0, 1, 2].map((i) => ({ id: 'PF' + i, evaluator: 'e1', supported: i ? fields : ['decision'] }));
  const controls = scope.replies.map(({ id, revision, field, kind }) => ({ replyId: id, revision,
    adjudication: { status: 'Independent', evidence: 'Frozen rubric for the synthetic regression control.' },
    judgments: Object.fromEntries(fields.map((key) => [key, key === field && kind === 'defective' ? 'FAIL' : 'PASS'])) }));
  const plan = { scopeRevision: scope.revision, frozenUtc, controls, profileRevisions: { PF0: 'v1', PF1: 'v1', PF2: 'v1' },
    criteria: { minTrialsPerReply: 2, minFailuresToRuleOut: 2, maxErrorsPerReply: 0, maxUnresolvedPerReply: 0 } };
  const trials = profiles.flatMap(({ id: profileId, evaluator }) => controls.flatMap(({ replyId, revision, judgments }) =>
    [1, 2].map((number) => {
      const id = [profileId, replyId, number].join('-');
      return { id, callId: id, profileId, replyId, replyRevision: revision, evaluator, profileRevision: 'v1', finishedUtc,
        source: profileId === 'PF0' ? 'Deterministic' : 'Live', verdict: Object.values(judgments).includes('FAIL') ? 'FAIL' : 'PASS',
        checks: { ...judgments } };
    })));
  for (const trial of trials.filter(({ profileId }) => profileId === 'PF2')) {
    trial.parent = trials.find(({ id }) => id === trial.id.replace('PF2-', 'PF1-'));
  }
  return { scope, profiles, trials, plans: [plan] };
};

function failQuestion(evidence, profileId, replyId = 'question-defective') {
  for (const trial of evidence.trials.filter((t) => t.profileId === profileId && t.replyId === replyId)) {
    trial.checks.question = replyId.endsWith('defective') ? 'PASS' : 'FAIL';
    trial.verdict = trial.checks.question;
  }
}

test('the minimum can be PF0 for interacting inputs or PF1 when PF2 regresses', () => {
  const labelOnly = fixture(['decision']);
  labelOnly.scope.inputSettings = { instructionLevel: 4, dataLevel: 4 };
  assert.equal(classifyCaseComplexity(labelOnly).level, 1);
  const richer = fixture();
  failQuestion(richer, 'PF2');
  const result = classifyCaseComplexity(richer);
  assert.equal(result.level, 2);
  assert.equal(result.minimumProfile, 'PF1');
  assert.equal(result.profiles[2].status, 'Insufficient');
});

test('Level 3 needs the same two clean pairs and all controls, and a new PF1 revision can lower the minimum', () => {
  const evidence = fixture();
  failQuestion(evidence, 'PF1');
  const confirmed = classifyCaseComplexity(evidence);
  assert.equal(confirmed.minimumProfile, 'PF2');
  assert.equal(confirmed.level, 3);
  const onePair = structuredClone(evidence);
  onePair.trials.find(({ id }) => id === 'PF2-question-defective-2').parent.callId = 'PF1-question-defective-1';
  assert.equal(classifyCaseComplexity(onePair).state, 'Unconfirmed');
  const mixed = structuredClone(evidence);
  failQuestion(mixed, 'PF2', 'question-valid');
  // Each profile is right on one side. No profile verifies both.
  assert.equal(classifyCaseComplexity(mixed).group, 'lower-bound');
  assert.equal(classifyCaseComplexity(mixed).level, 4);
  const next = fixture();
  for (const trial of next.trials.filter(({ profileId }) => profileId === 'PF1')) trial.profileRevision = 'v2';
  next.plans[0].profileRevisions.PF1 = 'v2';
  next.plans = [{ ...evidence.plans[0], priorResult: confirmed.minimumProfile }, ...next.plans];
  const reduced = classifyCaseComplexity(next);
  assert.equal(reduced.level, 2);
  assert.equal(reduced.priorPlans[0].priorResult, 'PF2');
});

test('provisional, scripted, disputed, duplicate and scoring-only failures cannot prove a higher level', () => {
  for (const change of [
    (trial) => { trial.source = 'Scripted'; },
    (trial) => { trial.referenceDisputed = true; },
    (trial) => { trial.callId = 'same-call'; },
    (trial) => { trial.verdict = null; trial.stop = 'timeout'; },
    (trial) => { trial.rawChecks = { question: 'FAIL' }; trial.overrideFields = ['question']; },
  ]) {
    const evidence = fixture();
    failQuestion(evidence, 'PF1');
    failQuestion(evidence, 'PF2');
    evidence.trials.filter(({ profileId, replyId }) => profileId === 'PF2' && replyId === 'question-defective').forEach(change);
    assert.equal(classifyCaseComplexity(evidence).state, 'Unconfirmed');
  }
  const provisional = fixture();
  provisional.plans[0].controls[0].adjudication.status = 'Provisional';
  assert.equal(classifyCaseComplexity(provisional).state, 'Unconfirmed');
});

test('the current fixtures and both UI endpoints keep historical groups separate from confirmation', async (t) => {
  const archive = bundledComparisons();
  for (const caseId of ['local-return-cutoff', 'unknown-delivery-weekday', 'clarification-and-review', 'amended-delivery']) {
    assert.equal(caseComplexityReport(caseId, archive, []).state, 'Unconfirmed');
  }
  const server = createUiServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const id = 'unknown-delivery-weekday';
  const [menu, comparison, report] = await Promise.all(['/api/blind-spots',
    '/api/request-results?case=' + id, '/api/case-complexity?case=' + id].map(async (path) => {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    return response.json();
  }));
  const item = menu.cases.find(({ id: key }) => key === id);
  assert.equal(item.comparisonLevel, 4);
  assert.deepEqual(comparison.caseComplexity, report);
  assert.deepEqual(item.caseComplexity, report);
});
