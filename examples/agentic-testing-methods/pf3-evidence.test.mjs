import assert from 'node:assert/strict';
import test from 'node:test';
import discovery from './pf3-evidence-discovery.json' with { type: 'json' };
import { developmentCases } from './pf3-evidence-cases.mjs';
import { scoreTypedClaims, validateCertificate } from './pf3-evidence-check.mjs';
import { enumerateRefundReference, replayEvidenceDiscovery } from './pf3-evidence-report.mjs';
import { assessEvidencePF3, evidenceTrigger, makeEvidenceChallenge, runEvidencePF3 } from './pf3-evidence-revision.mjs';
import { compatiblePF3 } from './pf3.mjs';
import { runEvidenceStage } from './pf3-evidence-transport.mjs';
import { makeBatchAuditRequest, makeBlindBatchReview, scoreBlindBatch } from './pf3-evidence-audit.mjs';
import { completion } from './blind-spot-workflow.mjs';

const { fixture, contract } = developmentCases[0];
const withRadio = ['pouch', 'lamp', 'radio', 'strap', 'grip'];
const withoutRadio = ['lamp', 'strap', 'case', 'scale', 'pad'];
const wrong = ['lamp', 'radio', 'case', 'scale', 'pad'];
const stage = (input, verdicts, evidence) => ({
  usable: true,
  answer: { caseId: input.caseId, replyId: input.replyId,
    findings: input.requirements.map(({ field }) => ({ field, quote: input.reply[field],
      recordIds: input.task.records.map(({ id }) => id), rationale: 'Scripted evidence control.',
      verdict: verdicts[field], claim: 'none' })), evidence },
});
const strap = { field: 'reply', conclusion: 'always', replyClaim: 'always',
  basis: 'The constraints exclude a breakdown without the strap.', witnesses: [withRadio] };
const radio = { field: 'advice', conclusion: 'varies', replyClaim: 'varies',
  basis: 'Both outcomes are possible.', witnesses: [withRadio, withoutRadio] };

test('the independent full enumeration and typed solver verify both refund claims and both negative controls', () => {
  const reference = enumerateRefundReference(...fixture.input.records);
  assert.equal(reference.visited, 15504);
  assert.equal(reference.matches.length, 3);
  assert.equal(reference.matches.filter((ids) => ids.includes('strap')).length, 3);
  assert.equal(reference.matches.filter((ids) => ids.includes('radio')).length, 2);
  assert(reference.matches.some((ids) => ids.includes('radio') && ids.includes('scale') && !ids.includes('lamp')));
  for (const { fixture: control, contract: scope, typedClaims } of developmentCases) {
    const checks = scoreTypedClaims(control.input, scope, typedClaims);
    assert.deepEqual(checks.map(({ field, verdict }) => [field, verdict]),
      control.requirements.map(({ field }) => [field, control.reference[field].status]));
  }
  assert.match(validateCertificate(fixture.input, contract, 'advice', {
    ...radio, witnesses: [withRadio, wrong],
  }), /violates/);
  assert.match(validateCertificate(fixture.input, contract, 'advice', {
    ...radio, witnesses: [withRadio],
  }), /both sides/);
  assert.match(validateCertificate(fixture.input, contract, 'reply', {
    ...strap, conclusion: 'never', witnesses: [],
  }), /contradicts/);
});

test('sanitized discovery is the exact compatible baseline and preserves the shared miss', () => {
  const result = replayEvidenceDiscovery();
  assert(compatiblePF3(fixture, discovery.PF3));
  assert.equal(result.originalParentReused, true);
  assert.equal(result.replayCalls, 0);
  assert.deepEqual(result.checks.map(({ PF1, PF2, frozenPF3, reconciliation }) => [PF1, PF2, frozenPF3, reconciliation]),
    [['FAIL', 'FAIL', 'FAIL', false], ['PASS', 'PASS', 'PASS', false]]);
});

test('a shared verdict with an invalid witness activates the existing third role only with the expanded trigger', async () => {
  const first = discovery.PF1[0];
  const input = makeEvidenceChallenge(fixture, contract);
  for (const key of ['reference', 'expectedDecision', 'assessments', 'priorEvidence', 'typedClaims']) assert(!Object.hasOwn(input, key));
  assert(!JSON.stringify(input).includes(first.answer.findings[0].rationale));
  const second = stage(input, { reply: 'FAIL', advice: 'PASS' }, [
    { ...strap, conclusion: 'varies', witnesses: [withRadio, wrong] }, radio,
  ]);
  assert.deepEqual(evidenceTrigger(fixture, contract, [first, second], false), []);
  assert.deepEqual(evidenceTrigger(fixture, contract, [first, second]).map(({ field }) => field), ['reply']);
  const calls = [];
  const stages = await runEvidencePF3(fixture, contract, first, (role, request) => {
    calls.push(role);
    if (role === 'evidence-challenger') return second;
    assert.deepEqual(request.requirements.map(({ field }) => field), ['reply']);
    assert(!Object.hasOwn(request, 'reference'));
    return stage(request, { reply: 'PASS' }, [strap]);
  });
  assert.deepEqual(calls, ['evidence-challenger', 'evidence-reconciler']);
  assert.deepEqual(assessEvidencePF3(fixture, contract, stages).checks.map(({ verdict }) => verdict.status), ['PASS', 'PASS']);
  assert.deepEqual(assessEvidencePF3(fixture, contract, stages.slice(0, 2), { expanded: false }).checks
    .map(({ verdict }) => verdict.status), ['UNCERTAIN', 'PASS']);
  const interrupted = [...stages.slice(0, 2), { usable: false, stop: 'timeout' }];
  assert.equal(assessEvidencePF3(fixture, contract, interrupted).checks[0].verdict.status, 'UNCERTAIN');
});

test('a transport stop can be retried once without turning either attempt into a verification failure', async () => {
  const delivered = [];
  const waits = [];
  const results = [{ id: 'a', stop: 'stopped', transportStop: 'provider-error', dispatched: 1 },
    { id: 'b', stop: 'final-response', usable: true }];
  const result = await runEvidenceStage(() => results.shift(),
    { save: (entry) => delivered.push(entry), wait: (ms) => waits.push(ms), retryDelayMs: 15_000 });
  assert.equal(result.retryOf, 'a');
  assert.deepEqual(delivered.map(({ id }) => id), ['a', 'b']);
  assert.deepEqual(waits, [15_000]);
  const invalid = { id: 'c', stop: 'invalid-json', usable: false };
  assert.equal(await runEvidenceStage(() => invalid,
    { save() {}, wait: () => assert.fail('An evidence or output failure is not a transport retry') }), invalid);
});

test('the batch review is blind and preserves unresolved checks before seeing the reference', () => {
  const trials = [{ replyId: fixture.id }];
  const request = makeBlindBatchReview(trials);
  assert.equal(request.cases.length, 1);
  for (const key of ['reference', 'expectedDecision', 'assessments', 'initialAssessment']) {
    assert(!Object.hasOwn(request.cases[0], key));
  }
  const stopped = scoreBlindBatch(trials, { usable: false, stop: 'timeout' });
  assert(stopped[0].checks.every(({ verdict, referenceConflict }) => verdict === 'UNASSESSABLE' && !referenceConflict));
  const attempts = [1, 2].map((trial) => ({
    trial, parentId: 'fresh-' + trial, replyId: fixture.id, caseId: fixture.caseId,
    checks: [{ field: 'reply', expected: 'PASS', frozenPF3: 'FAIL' }],
    stages: { baselinePair: [], frozenPF3: [] },
  }));
  const evidence = makeBatchAuditRequest(attempts, stopped);
  assert.deepEqual(evidence.evidence.map(({ trials }) => trials), [[1, 2]]);
  assert.equal(evidence.statistics.frozenPF3.falseFails, 2);
});

test('an explicit 20k experiment budget is independent of the live profile ceiling', async () => {
  const adapter = { async run(_request, options) {
    assert.equal(options.retries, 0);
    assert.equal(options.maxCompletions, 1);
    return { dispatched: 1, entries: [{ stop: 'final-response', answer: {},
      usage: { input: 11_000, output: 100, total: 11_100 } }] };
  } };
  const settings = { id: 'test', role: 'evidence-challenger', input: {}, outputLimit: 2048 };
  const standard = await completion(adapter, settings);
  assert.equal(standard.usable, true);
  assert.equal(standard.usageWarning, undefined);
  assert.equal((await completion(adapter, { ...settings, tokenLimit: 10_000 })).usable, false);
  assert.equal((await completion(adapter, { ...settings, tokenLimit: 20_000, timeoutMs: 90_000 })).usable, true);
});
