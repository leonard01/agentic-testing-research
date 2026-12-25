import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { compareClassification, previewClassification, runSingleClassification } from './classification-comparison.mjs';
import { contractProblem, freezeCaseConfiguration, resolutionContract } from './case-configuration.mjs';
import { bundledComparisons, compareCurrentRequest, executeFreshAttempt } from './request-comparison.mjs';
import { calculateReviewEvidence } from './review-evidence.mjs';
import { resultReviewTarget } from './result-verification.mjs';

const ambiguous = { dataset: 'refund-baseline-v1', instructionLevel: 1, dataLevel: 3,
  agent: 'reference-v1', testing: 'representative-v1', orderCount: 2 };

test('the order number changes only the request while retaining the policy, evidence and input configuration in saved results', async () => {
  const variant = { ...ambiguous, requestDetail: 'order-number' };
  const report = await compareClassification(randomUUID(), ambiguous, variant);
  assert.deepEqual(report.changed, ['requestDetail']);
  const pair = report.rows.find(({ key }) => key === 'delivery-match');
  const left = pair.baseline.result;
  const right = pair.comparison.result;
  assert.equal(left.answer.decision, 'NEEDS_CLARIFICATION');
  assert.equal(right.answer.decision, 'ELIGIBLE');
  const { orderId, ...request } = right.input.request;
  assert.equal(orderId, 'headphones-order');
  assert.deepEqual({ ...right.input, request }, left.input);
  assert.deepEqual(right.caseConfiguration.control, { fixtureId: left.id, changed: ['requestDetail'] });
  assert.equal(right.caseConfiguration.familyId, left.caseConfiguration.familyId);
  const reopened = JSON.parse(JSON.stringify(right));
  assert.deepEqual(reopened.caseConfiguration, right.caseConfiguration);
  assert.deepEqual(reopened.caseConfiguration.input, right.input);
  const preview = await previewClassification(variant, { live: false });
  assert.deepEqual(preview.cases[0].caseConfiguration, reopened.caseConfiguration);
  assert.equal(Object.hasOwn(preview.cases[0].request, 'expected'), false);
  assert.equal(Object.hasOwn(preview.cases[0].caseConfiguration, 'reference'), false);
  await assert.rejects(runSingleClassification(randomUUID(), { ...variant, dataLevel: 1 }, { live: false }),
    /requires a fixture with an ambiguous order match/);
});

test('the Customer Resolution contract has its own controls, dependencies and independently matched delivery settings', () => {
  const defaults = Object.fromEntries(Object.entries(resolutionContract.dimensions).map(([key, spec]) => [key, spec.default]));
  assert.equal(resolutionContract.status, 'planning');
  assert.match(contractProblem(resolutionContract, { ...defaults, instructionLevel: 1 }), /Unsupported setting/);
  assert.match(contractProblem(resolutionContract, { ...defaults, correction: 'deadline' }), /requires two turns/);
  assert.match(contractProblem(resolutionContract, { ...defaults, delivery: 'estimated' }), /delivery uncertainty/);
  const settings = { ...defaults, outcome: 'retain-uncertainty' };
  for (const delivery of ['confirmed', 'estimated']) {
    const selection = { ...settings, delivery };
    assert.equal(contractProblem(resolutionContract, selection), '');
    const snapshot = freezeCaseConfiguration({ contract: resolutionContract, agent: { id: resolutionContract.id, version: 'draft-v1' },
      familyId: 'replacement-arrival', fixtureId: delivery, fixtureRevision: 'draft-v1', requirementRevision: 'draft-v1',
      settings: selection, input: { delivery } });
    assert.equal(JSON.parse(JSON.stringify(snapshot)).settings.delivery, delivery);
    assert.equal(snapshot.agent.contract, 'customer-resolution');
  }
});

test('configured inputs survive scoring changes and historical runs with unknown settings cannot populate review groups', async () => {
  const archive = bundledComparisons();
  const simple = compareCurrentRequest('unknown-delivery-weekday', 'weekday-unknown-a', null, archive);
  assert.equal(simple.results[2].headline.assessment, 'False pass');
  assert.equal(simple.request.caseConfiguration.settings.instructionLevel, 2);
  const richer = compareCurrentRequest('clarification-and-review', 'useful-question-pending-refund', null, []);
  assert.equal(richer.request.caseConfiguration.settings.instructionLevel, 4);
  assert.equal(richer.results[1].headline.assessment, 'Matches reviewed outcome');
  assert.equal(richer.request.caseConfiguration.settings.outcome, 'Decision + clarification + approval wording');
  const { caseConfiguration } = simple.request;
  const adapter = { preview: () => ({ model: 'recording-adapter' }), run({ input }) {
    assert.equal(Object.hasOwn(input, 'reference'), false);
    assert.equal(Object.hasOwn(input, 'caseConfiguration'), false);
    return { dispatched: 1, entries: [{ stop: 'final-response', usage: { input: 20, output: 10, total: 30 },
      answer: { caseId: input.caseId, replyId: input.replyId, findings: input.requirements.map(({ field }) => ({
        field, quote: input.reply[field], recordIds: [], rationale: 'Recording adapter control.', verdict: 'PASS', claim: 'none',
      })) } }] };
  } };
  const fresh = await executeFreshAttempt(randomUUID(), { caseId: simple.request.caseId, replyId: simple.reply.id, action: 'fresh-pf1' }, adapter, []);
  assert.deepEqual(fresh.request.caseConfiguration, caseConfiguration);
  const target = resultReviewTarget(fresh);
  const unknown = { ...target, id: randomUUID(), trialId: randomUUID(), caseConfiguration: null };
  const evidence = calculateReviewEvidence(target, { checks: [], status: 'Verified' }, [unknown], []);
  assert.equal(evidence.configuredResults.unknown, 1);
  const row = evidence.configuredResults.dimensions.find(({ settings }) => settings.instructionLevel === 2);
  assert.equal(row.assessments, 1);
  assert.equal(evidence.configuredResults.combinations.length, 1);
});
