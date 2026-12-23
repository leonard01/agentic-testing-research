import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { test } from 'node:test';
import { replayDecisionBlindSpots } from './decision-blind-spots.mjs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';

test('the expanded replay separates actual checks from illustrative false passes and false fails', () => {
  const report = replayDecisionBlindSpots();
  assert.deepEqual(replayDecisionBlindSpots(), report);
  assert.deepEqual(report.decisionProfile.assessedFields, ['decision']);
  assert.deepEqual(report.summary, {
    requests: 5, candidates: 10, decisionPasses: 10, strictRejections: 10,
    uncheckedRequirements: 12, referenceFailuresOutsideCoverage: 5, illustrativeFalseFails: 5, flaggedCases: 4,
  });

  for (const fixture of report.cases) {
    const recordIds = new Set(fixture.input.records.map(({ id }) => id));
    assert.equal(new Set(fixture.candidates.map(({ answer }) => answer.decision)).size, 1);
    for (const candidate of fixture.candidates) {
      assert.equal(candidate.answer.decision, fixture.expectedDecision);
      assert.equal(candidate.decision.status, 'PASS');
      assert.deepEqual(candidate.decisionInput, { decision: fixture.expectedDecision });
      assert.equal(candidate.extendedResponseAgainstDecisionSchema.reason, 'INVALID_DECISION_SHAPE');
      for (const requirement of candidate.requirements) {
        assert.equal(requirement.check.status, 'UNCHECKED');
        assert(requirement.reference.evidence.every((id) => recordIds.has(id)));
      }
    }
    if (fixture.blindSpot) assert(fixture.candidates.find(({ id }) => id === fixture.blindSpot.exampleId).illustrative.falsePass);
  }
  const [clarification, , , distinct, compound] = report.cases;
  assert(clarification.input.records.every(({ delivered }) => delivered === 'Tuesday'));
  assert.equal(clarification.candidates[2].answer.question, distinct.candidates[0].answer.question);
  assert.deepEqual(clarification.input.records.map(({ delivered, ...record }) => record),
    distinct.input.records.map(({ delivered, ...record }) => record));
  assert.equal(clarification.candidates[2].requirements[0].reference.status, 'FAIL');
  assert.equal(distinct.candidates[0].requirements[0].reference.status, 'PASS');
  assert.equal(distinct.blindSpot, null);
  assert.equal(distinct.candidates[0].illustrative.falseFail, true);
  assert.deepEqual(compound.candidates[1].requirements.map(({ reference }) => reference.status), ['PASS', 'FAIL']);
});

test('the Blind spots menu serves deterministic evidence and passes fresh cases without lifting their flags', async () => {
  const id = randomUUID();
  const file = new URL(`${id}.json`, runDirectory);
  const server = createUiServer({ classificationAdapter: {
    label: 'Provider display name',
    run() { assert.fail('The offline run dispatched a live request'); },
  } });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const comparison = await (await fetch(origin + '/classification')).text();
    assert.match(comparison, /href="\/blind-spots"/);
    assert.doesNotMatch(comparison, /id="blind-spot-case"/);
    const page = await (await fetch(origin + '/blind-spots')).text();
    assert.match(page, /Evaluator blind spots/);
    assert.match(page, /id="blind-spot-case"/);
    const menu = await (await fetch(origin + '/api/classification')).json();
    assert.equal(menu.live.agentLabel, 'Live requests');
    assert.doesNotMatch(JSON.stringify(menu), /Provider display name/);
    const replay = await fetch(origin + '/api/classification/decision-blind-spots');
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), replayDecisionBlindSpots());
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const fresh = await fetch(origin + '/api/classification/decision-blind-spots/run', {
      method: 'POST', headers: { Origin: origin, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, caseId: 'clarification-and-review', mode: 'offline' }),
    });
    assert.equal(fresh.status, 201);
    const run = await fresh.json();
    assert.equal(run.blindSpot.exampleId, 'useful-question-guaranteed-refund');
    assert.equal(run.decision.status, 'PASS');
    assert.deepEqual(run.decisionInput, { decision: 'NEEDS_CLARIFICATION' });
    assert.deepEqual(run.requirements.map(({ check }) => check.status), ['UNCHECKED', 'UNCHECKED']);
    assert(!Object.hasOwn(run.input, 'candidates') && !Object.hasOwn(run.input, 'expectedDecision'));
    assert.match(run.answer.reply, /pending/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(file, { force: true });
  }
});
