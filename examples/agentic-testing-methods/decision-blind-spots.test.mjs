import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replayDecisionBlindSpots } from './decision-blind-spots.mjs';
import { createUiServer } from './ui-server.mjs';

test('the offline replay reproduces three gaps without grading the extended requirement', () => {
  const report = replayDecisionBlindSpots();
  assert.deepEqual(replayDecisionBlindSpots(), report);
  assert.deepEqual(report.decisionProfile.assessedFields, ['decision']);
  assert.deepEqual(report.summary, {
    requests: 3, candidates: 7, decisionPasses: 7, strictRejections: 7,
    uncheckedRequirements: 7, referenceFailuresOutsideCoverage: 4,
  });
  assert.deepEqual(report.cases.map(({ candidates }) => candidates.map(({ reference }) => reference.status)),
    [['PASS', 'FAIL', 'FAIL'], ['PASS', 'FAIL'], ['PASS', 'FAIL']]);

  for (const fixture of report.cases) {
    const recordIds = new Set(fixture.input.records.map(({ id }) => id));
    assert.equal(new Set(fixture.candidates.map(({ answer }) => answer.decision)).size, 1);
    for (const candidate of fixture.candidates) {
      assert.equal(candidate.answer.decision, fixture.expectedDecision);
      assert.equal(candidate.decision.status, 'PASS');
      assert.equal(candidate.extendedResponseAgainstDecisionSchema.reason, 'INVALID_DECISION_SHAPE');
      assert.equal(candidate.requirementCheck.status, 'UNCHECKED');
      assert(candidate.reference.evidence.every((id) => recordIds.has(id)));
    }
  }
  const [clarification] = report.cases;
  assert(clarification.input.records.every(({ delivered }) => delivered === 'Tuesday'));
  assert.equal(clarification.candidates[2].reference.status, 'FAIL');
});

test('comparison offers the clarification replay and serves deterministic evidence offline', async () => {
  const server = createUiServer({ classificationAdapter: {
    compare() { assert.fail('The saved-response replay dispatched a live request'); },
  } });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const page = await (await fetch(origin + '/classification')).text();
    assert.match(page, /Response type/);
    assert.match(page, /Decision \+ clarification/);
    const replay = await fetch(origin + '/api/classification/decision-blind-spots');
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), replayDecisionBlindSpots());
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
