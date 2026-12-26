import test from 'node:test';
import assert from 'node:assert/strict';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { fieldText, makeTestingRequest } from './testing-profile.mjs';
import { makeIndependentRequest } from './pf3.mjs';
import { compareTP4, runTP4, solverRequest, validSolution } from './tp4.mjs';
import { runPilot, replayPilot } from './tp4-pilot.mjs';
import { recordedPilot } from './tp4-report.mjs';
import { tp4Page } from './tp4-view.mjs';

const item = workshopCases.find(c => c.caseId === 'ws-premium');
const [a, b] = item.replies.map(r => workshopFixture(item, r));
const classify = savedReplies.find(r => r.id === 'order-number');

function scripted(role, input, verdict = 'PASS') {
  const { caseId, replyId, requirements, reply } = input;
  const answer = role === 'solver'
    ? { caseId, evidence: requirements.map(({ field }) => ({ field, status: 'SUPPORTED',
      recordIds: [], reason: 'Independent scripted evidence.' })) }
    : { caseId, replyId, findings: requirements.map(({ field }) => ({ field,
      quote: fieldText(reply[field]), recordIds: [], rationale: 'Scripted finding.',
      verdict: field === 'explanation' ? verdict : 'PASS', claim: 'none' })) };
  return { role, input, answer, usable: true, dispatched: 1, stop: 'final-response', elapsedMs: 50,
    usage: { input: 70, output: 30, total: 100 } };
}

test('solver gets the same public evidence for both answers, without judgment or reply metadata', () => {
  const request = solverRequest(a);
  assert.deepEqual(request, solverRequest({ ...b, expectedDecision: 'PRIVATE', reference: { hidden: true }, history: ['issue'] }));
  assert.deepEqual(Object.keys(request).sort(), ['caseId', 'instructions', 'requirements', 'task']);
  assert.deepEqual(request.requirements, makeTestingRequest(a).requirements);
  assert.deepEqual(request.task, a.input);
  assert.ok(!JSON.stringify(request).includes(makeTestingRequest(a).replyId));
  const solution = scripted('solver', request).answer;
  assert.ok(validSolution(request, solution));
  solution.evidence[0].status = 'UNRESOLVED';
  assert.ok(validSolution(request, solution));
  for (const change of [
    s => s.caseId += 'x', s => s.evidence.pop(), s => s.evidence[1].field = s.evidence[0].field,
    s => s.evidence[0].status = 'PASS', s => s.evidence[0].reason = ' ',
    s => s.evidence[0].recordIds = ['invented'], s => s.evidence[0].recordIds = ['J1', 'J1'],
    s => s.evidence[0].verdict = 'PASS',
  ]) {
    const altered = structuredClone(solution);
    change(altered);
    assert.ok(!validSolution(request, altered));
  }
});

test('four independent calls can overturn agreement, with original deterministic checks in both domains', async () => {
  for (const fixture of [b, classify]) {
    const row = await runTP4(fixture, (role, input) => {
      const stage = scripted(role, input, role === 'adjudicator' ? 'FAIL' : 'PASS');
      if (role === 'adjudicator' && fixture === b) stage.answer.findings[0].verdict = 'FAIL';
      return stage;
    });
    assert.deepEqual(row.stages.map(s => s.role), ['tester', 'independent', 'solver', 'adjudicator']);
    const [first, blind, solver, judge] = row.stages;
    assert.deepEqual(first.input, makeTestingRequest(fixture));
    assert.deepEqual(blind.input, makeIndependentRequest(fixture));
    assert.deepEqual(judge.input.assessments, [first.answer.findings, blind.answer.findings]);
    assert.deepEqual(judge.input.independentEvidence, solver.answer.evidence);
    assert.deepEqual(judge.input.requirements, first.input.requirements);
    assert.equal(row.headline.cannotComplete, false);
    assert.deepEqual(row.errors, []);
    if (fixture === b) {
      assert.equal(row.headline.verdict, 'Fail');
      assert.equal(row.checks[0].methods.agentOnly.status, 'FAIL');
      assert.equal(row.checks[0].verdict.status, 'PASS');
    }
  }
});

test('stops, malformed citations and abstentions cannot be rescued by majority or a deterministic override', async () => {
  for (const [i, role] of ['tester', 'independent', 'solver', 'adjudicator'].entries()) {
    const r = await runTP4(a, (next, input) => {
      const stage = scripted(next, input);
      if (next === role) stage.answer.caseId = 'another-case';
      return stage;
    });
    assert.equal(r.stages.length, i + 1);
    assert.equal(r.headline.cannotComplete, true);
    assert.equal(r.headline.assessment, 'Not established');
  }
  const unresolved = await runTP4(a, (role, input) => {
    const stage = scripted(role, input);
    if (role === 'solver') stage.answer.evidence[0].status = 'UNRESOLVED';
    if (role === 'adjudicator') stage.answer.findings[0].verdict = 'UNCERTAIN';
    return stage;
  });
  assert.equal(unresolved.checks[0].verdict.status, 'UNCERTAIN');
  assert.equal(unresolved.headline.cannotComplete, true);
  const stopped = await compareTP4(a, (role, input) =>
    ({ ...scripted(role, input), usable: false, answer: null, stop: 'timeout', usage: null }));
  assert.equal(stopped.actual.calls, 1);
  assert.equal(stopped.actual.tokens, null);
  assert.ok(stopped.results.every(r => r.headline.cannotComplete && !r.change?.time));
});

test('revision changes only the blind prompt and TP4 never sees either TP3 reconciliation', async () => {
  const calls = [];
  const report = await compareTP4(b, (role, input) => {
    const stage = scripted(role, input, role === 'tester' ? 'PASS' : 'FAIL');
    calls.push(stage);
    return stage;
  });
  const [base, revision, fourth] = report.results;
  assert.deepEqual(calls.map(s => s.role), ['tester', 'independent', 'reconciler', 'independent', 'reconciler', 'solver', 'adjudicator']);
  assert.deepEqual(revision.stages[0].answer, base.stages[0].answer);
  const { instructions, ...original } = base.stages[1].input;
  assert.deepEqual({ ...revision.stages[1].input, instructions }, base.stages[1].input);
  assert.ok(revision.stages[1].input.instructions.length > instructions.length);
  assert.deepEqual(fourth.stages[1].input, { instructions, ...original });
  assert.equal(fourth.stages[1].answer, base.stages[1].answer);
  assert.equal(fourth.stages[3].input.assessments.length, 2);
  assert.equal(fourth.cost.standalone.tokens, 400);
  assert.equal(fourth.cost.incremental.tokens, 200);
  assert.deepEqual(fourth.change, { tokens: 33.3, time: 33.3 });
  assert.deepEqual(report.actual, { calls: 7, tokens: 700, elapsedMs: 350 });
});

test('pilot checkpoints the paired run and rejects changed identities, inputs, references, costs or surplus calls', async () => {
  let count = 0;
  const adapter = { run({ input }, options) {
    assert.equal(options.retries, 0);
    assert.equal(options.maxCompletions, 1);
    const { answer, usage, stop } = scripted(input.reply ? 'tester' : 'solver', input);
    count++;
    return { dispatched: 1, entries: [{ answer, usage, stop }] };
  } };
  await assert.rejects(runPilot(adapter, [a.id, 'unknown']));
  assert.equal(count, 0);
  const archive = await runPilot(adapter, [a.id], a => assert.equal(a.trials.length, 1));
  for (const s of archive.trials[0].calls) s.elapsedMs = 20;
  const report = await replayPilot(archive);
  assert.equal(count, 5);
  assert.equal(report.replayCalls, 0);
  assert.equal(report.runs[0].actual.calls, count);
  for (const change of [
    a => a.trials.push(a.trials[0]), a => a.settings.retries++, a => a.trials[0].revision += 'x',
    a => a.trials[0].configuration = 'TP4b', a => a.trials[0].activation = 'sample',
    a => a.trials[0].calls.reverse(), a => a.trials[0].calls[0].usage.total++,
    a => a.trials[0].calls[3].inputKey += 'x', a => a.trials[0].calls.push(a.trials[0].calls[0]),
    a => a.trials[0].calls[1].answer.findings[0].rationale += 'changed',
  ]) {
    const modified = structuredClone(archive);
    change(modified);
    await assert.rejects(replayPilot(modified));
  }
});

test('saved Advance controls preserve shared identities, the wrong rationale and the adjudicator’s evidence', async () => {
  const report = await recordedPilot();
  const runs = report.runs.filter(r => r.caseId === 'ws-advance');
  assert.equal(runs.length, 2);
  const [valid, defective] = runs.toSorted((a, b) => a.replyId.localeCompare(b.replyId));
  assert.equal(valid.expected, 'PASS');
  assert.equal(defective.expected, 'FAIL');
  for (const run of runs) {
    assert.equal(run.actual.calls, 5);
    const [original, revision, fourth] = run.results;
    assert.equal(fourth.profile.configuration, 'TP4a');
    assert.equal(fourth.profile.activation, 'always');
    assert.equal(original.stages[0].id, revision.stages[0].id);
    assert.equal(original.stages[0].id, fourth.stages[0].id);
    assert.equal(original.stages[1].id, fourth.stages[1].id);
    assert.notEqual(revision.stages[1].id, fourth.stages[1].id);
    assert.ok(run.results.every(r => !r.problem && r.headline.verdict.toUpperCase() === run.expected && !r.errors.length));
    assert.equal(run.actual.tokens, fourth.cost.standalone.tokens + revision.stages[1].usage.total);
  }
  const [tp3, , tp4] = defective.results;
  const explanation = tp3.checks.find(c => c.field === 'explanation');
  assert.match(explanation.independent[1].reason, /£105 if S2 is withdrawn/);
  assert.match(tp4.checks.find(c => c.field === 'explanation').finding.rationale, /if S3 is withdrawn/);
  assert.deepEqual(valid.results[2].stages[2].input, tp4.stages[2].input);
  assert.notEqual(valid.results[2].stages[2].id, tp4.stages[2].id);
  const page = tp4Page(report);
  assert.match(page, /TP4a · Independent solver/);
  assert.match(page, /Matches draft/);
  assert.match(page, /Unresolved/);
  valid.reply.explanation = '<script>unsafe</script>';
  assert.ok(!tp4Page(report).includes('<script>'));
  assert.ok(!workshopCases.find(c => c.caseId === valid.caseId).replies[0].answer.explanation.includes('<script>'));
});

test('both fresh insurance trials stop at the shared tester without a TP3 or TP4 verdict', async () => {
  const { runs } = await recordedPilot();
  const incomplete = runs.filter(r => r.caseId === 'ws-premium');
  assert.equal(incomplete.length, 4);
  for (const run of incomplete) {
    assert.equal(run.actual.calls, 1);
    assert.ok(run.results.every(r => r.stages.length === 1 && r.headline.cannotComplete
      && r.headline.verdict === null && r.headline.assessment === 'Not established' && !r.errors.length));
    const [first] = run.results[0].stages;
    if (run.replyId === a.id) assert.equal(first.stop, 'invalid-json');
    else {
      const ids = first.answer.findings.find(f => f.field === 'explanation').recordIds;
      assert.ok(new Set(ids).size < ids.length);
    }
  }
  assert.equal(runs.reduce((n, r) => n + r.actual.tokens, 0), 115104);
  assert.equal(runs.reduce((n, r) => n + r.actual.calls, 0), 14);
});
