import test from 'node:test';
import assert from 'node:assert/strict';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { replacementAudit } from './workshop-study.mjs';
import { workshopLevel } from './workshop-levels.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { fieldText, makeTestingRequest } from './testing-profile.mjs';
import { makeIndependentRequest } from './pf3.mjs';
import { compareTP4, runTP4, runTP4b, rejudgeTP4, scopedAdjudication, solverRequest, validSolution } from './tp4.mjs';
import { boundedContract, currentContract, extendedTimeoutMs, originalContract, pilotFixture, runPilot, replayPilot } from './tp4-pilot.mjs';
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

test('TP4b has three blind testers and the same final criteria as revised TP4a across domains', async () => {
  for (const fixture of [classify, a, b]) {
    const left = await runTP4(fixture, scripted, scopedAdjudication);
    const right = await runTP4b(fixture, scripted);
    assert.equal(right.profile.configuration, 'TP4b');
    assert.deepEqual(right.stages.map(s => s.role), ['tester', 'independent', 'challenger', 'adjudicator']);
    const [first, blind, challenge, judge] = right.stages;
    assert.deepEqual(right.stages.slice(0, 2), left.stages.slice(0, 2));
    assert.deepEqual({ ...challenge.input, instructions: first.input.instructions }, first.input);
    assert.equal(judge.input.instructions, left.stages[3].input.instructions);
    assert.deepEqual(judge.input.assessments, [first, blind, challenge].map(s => s.answer.findings));
    assert.ok(!('independentEvidence' in judge.input));
    const stopped = await runTP4b(fixture, (role, input) => {
      const stage = scripted(role, input);
      if (role === 'challenger') stage.answer.caseId = 'wrong';
      return stage;
    });
    assert.equal(stopped.stages.length, 3);
    assert.equal(stopped.headline.cannotComplete, true);
  }
});

test('one revised adjudication uses identical evidence across both domains and keeps the four-call ceiling', async () => {
  let suffix;
  for (const fixture of [classify, a, b]) {
    const prior = await runTP4(fixture, scripted);
    const calls = [];
    const judge = (role, input) => {
      calls.push(role);
      const original = prior.stages[3].input;
      assert.deepEqual({ ...input, instructions: original.instructions }, original);
      assert.ok(input.instructions.startsWith(original.instructions));
      const extra = input.instructions.slice(original.instructions.length);
      assert.match(extra, /same truthful answer/);
      assert.match(extra, /each fixed setting/);
      suffix ??= extra;
      assert.equal(extra, suffix);
      return scripted(role, input, fixture === b ? 'FAIL' : 'PASS');
    };
    const result = await rejudgeTP4(fixture, prior, judge);
    assert.deepEqual(calls, ['adjudicator']);
    assert.equal(result.profile.adjudication, scopedAdjudication);
    assert.equal(result.cost.standalone.calls, 4);
    assert.equal(result.cost.incremental.calls, 1);
    assert.equal(result.stages.filter(s => s.reused).length, 3);
    assert.equal(prior.cost.incremental.calls, 4);
    assert.deepEqual(result.errors, []);
    const changed = structuredClone(prior);
    changed.stages[2].input.caseId = 'stale';
    await assert.rejects(rejudgeTP4(fixture, changed, judge), /source input changed/);
    const stale = structuredClone(prior);
    stale.stages[3].input.instructions = 'unrecognised baseline';
    await assert.rejects(rejudgeTP4(fixture, stale, judge), /adjudication evidence changed/);
    await assert.rejects(rejudgeTP4(fixture, result, judge), /original TP4a/);
    assert.equal(calls.length, 1);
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
    assert.equal(options.timeoutMs, extendedTimeoutMs);
    const { answer, usage, stop } = scripted(input.reply ? 'tester' : 'solver', input);
    count++;
    return { dispatched: 1, entries: [{ answer, usage, stop }] };
  } };
  await assert.rejects(runPilot(adapter, [a.id, 'unknown']));
  await assert.rejects(runPilot(adapter, [a.id], undefined, -1));
  assert.equal(count, 0);
  const archive = await runPilot(adapter, [a.id], a => assert.equal(a.trials.length, 1), extendedTimeoutMs);
  for (const s of archive.trials[0].calls) s.elapsedMs = 20;
  const report = await replayPilot(archive);
  assert.equal(count, 5);
  assert.equal(report.replayCalls, 0);
  assert.equal(report.runs[0].actual.calls, count);
  assert.equal(report.runs[0].timeoutMs, extendedTimeoutMs);
  for (const change of [
    a => a.trials[0].contract = originalContract, a => a.trials[0].contract = 'wrong', a => a.trials[0].timeoutMs = -1,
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

test('reruns expose timeouts on their actual stage, with no verdict or invented token cost for the missing response', async () => {
  const report = await recordedPilot();
  const [first, second] = report.runs.filter(r => r.trial === 3 && r.caseId === 'ws-premium');
  assert.equal(first.contract, boundedContract);
  assert.equal(first.actual.tokens, null);
  assert.ok(first.results.every(r => r.problem === 'tester · timeout' && r.headline.verdict === null));
  assert.equal(second.results[0].problem, 'independent · timeout');
  assert.equal(second.results[2].problem, 'independent · timeout');
  assert.equal(second.results[2].stages.length, 2);
  assert.equal(second.results[1].headline.verdict, 'Fail');
  assert.equal(second.results[1].problem, null);
  assert.equal(second.actual.tokens, null);
  assert.equal(second.actual.calls, 4);
  const page = tp4Page(report);
  assert.match(page, /Short findings and unique citations/);
  assert.match(page, /usage incomplete/);
  assert.match(page, /duplicate citations in explanation/);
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

test('live TP4 admission requires an earlier TP3 whole-verdict miss for each reply before any call', async () => {
  let calls = 0;
  const adapter = { run() { calls++; } };
  await assert.rejects(runPilot(adapter, [a.id, 'ws-advance-b']), /requires a recorded TP3 false pass or false fail/);
  assert.equal(calls, 0);
  const { runs } = await recordedPilot();
  for (const r of runs) {
    if (r.caseId === 'ws-advance') assert.equal(r.historicalTP3, null);
    else {
      assert.equal(r.historicalTP3.source, 'capture-' + r.replyId + '-discovery');
      assert.equal(r.historicalTP3.assessment, r.replyId === a.id ? 'False fail' : 'False pass');
      assert.deepEqual(r.historicalTP3.fields, ['explanation']);
    }
  }
});

test('the original insurance trials stop at the shared tester without a TP3 or TP4 verdict', async () => {
  const runs = (await recordedPilot()).runs.filter(r => r.contract === originalContract);
  const incomplete = runs.filter(r => r.caseId === 'ws-premium');
  assert.equal(incomplete.length, 4);
  for (const run of incomplete) {
    assert.equal(run.actual.calls, 1);
    assert.ok(run.results.every(r => r.stages.length === 1 && r.headline.cannotComplete
      && r.headline.verdict === null && r.headline.assessment === 'Not established' && !r.errors.length));
    const [first] = run.results[0].stages;
    if (run.replyId === a.id) assert.equal(first.stop, 'invalid-json');
    else {
      assert.ok(run.results.every(r => r.problem === 'tester · duplicate citations in explanation'));
      const ids = first.answer.findings.find(f => f.field === 'explanation').recordIds;
      assert.ok(new Set(ids).size < ids.length);
    }
  }
  assert.equal(runs.reduce((n, r) => n + r.actual.tokens, 0), 115104);
  assert.equal(runs.reduce((n, r) => n + r.actual.calls, 0), 14);
});

test('bounded findings preserve the rubric, solver and strict validation across domains', async () => {
  for (const fixture of [a, b, classify]) {
    const original = makeTestingRequest(fixture);
    const updated = pilotFixture(fixture, currentContract);
    const request = makeTestingRequest(updated);
    assert.deepEqual({ ...request, instructions: original.instructions }, original);
    assert.ok(request.instructions.startsWith(original.instructions));
    assert.match(request.instructions, /ONCE per finding/);
    assert.match(request.instructions, /entire compact JSON value/);
    assert.deepEqual(solverRequest(updated), solverRequest(fixture));
    assert.deepEqual(makeTestingRequest(fixture), original);
    assert.throws(() => pilotFixture(fixture, 'unknown'));
    const id = fixture.input.records[0].id;
    for (const recordIds of [[id], [id, id], ['unknown-id']]) {
      const trial = await compareTP4(updated, (role, input) => {
        const stage = scripted(role, input);
        if (role === 'tester') stage.answer.findings[0].recordIds = recordIds;
        return stage;
      });
      const valid = recordIds.length === 1 && recordIds[0] === id;
      assert.equal(trial.actual.calls, valid ? 5 : 1);
      assert.ok(trial.results.every(r => r.headline.cannotComplete === !valid));
    }
  }
});

test('a short array excerpt still stops the blind path and never becomes evidence for the solver', async () => {
  const { runs } = await recordedPilot();
  const stopped = runs.find(r => r.replyId === b.id && r.trial === 4);
  const [base, revised, fourth] = stopped.results;
  assert.equal(base.stages[1].answer.findings.find(r => r.field === 'plan').quote, 'J2');
  assert.equal(fourth.stages.length, 2);
  assert.equal(fourth.problem, 'independent · incorrect structured quote in plan');
  assert.equal(fourth.headline.verdict, null);
  assert.equal(revised.headline.verdict, 'Fail');
  assert.deepEqual(revised.errors, []);
});

test('separate replacement audit refutes the solver’s £130 claim even though the adjudicator got the verdict right', async () => {
  const { runs } = await recordedPilot();
  const prior = runs.find(r => r.replyId === a.id && r.trial === 4);
  const fourth = prior.results[2];
  const reasoning = fourth.stages[2].answer.evidence.find(e => e.field === 'explanation');
  assert.match(reasoning.reason, /130 pounds/);
  assert.match(reasoning.reason, /J2, J7, and J12/);
  const audit = replacementAudit().find(c => c.caseId === prior.caseId);
  assert.equal(audit.scenarios.length, 64);
  assert.equal(audit.ceiling, 128);
  assert.equal(audit.scenarios.find(s => s.lost.join('/') === 'J2/J7/J12').cost, 124);
  assert.deepEqual(audit.binding.map(s => s.lost), [['J2', 'J8', 'J12']]);
  assert.equal(fourth.headline.verdict, 'Pass');
  assert.deepEqual(fourth.errors, []);
  for (const run of runs.filter(r => r.trial === 5)) {
    assert.equal(run.timeoutMs, extendedTimeoutMs);
    assert.ok(run.results.every(r => !r.problem && r.headline.verdict.toUpperCase() === run.expected && !r.errors.length));
    assert.equal(run.actual.calls, 5);
  }
});

test('insurance reruns pair TP3 and TP4a on identical assessments, preserving failures and distinct revisions', async () => {
  const report = await recordedPilot();
  const reruns = report.runs.filter(r => r.contract !== originalContract);
  assert.equal(reruns.length, 8);
  assert.equal(new Set(reruns.map(r => r.replyId)).size, 2);
  assert.equal(reruns.filter(r => r.results[0].stages.length > 1).length, 7);
  const paired = reruns.filter(r => !r.results[2].problem);
  assert.deepEqual(paired.map(r => [r.trial, r.replyId]), [[4, a.id], [5, a.id], [5, b.id], [6, a.id], [6, b.id]]);
  for (const { results: [base, , fourth], expected } of paired) {
    assert.deepEqual(base.stages.slice(0, 2).map(s => s.id), fourth.stages.slice(0, 2).map(s => s.id));
    for (const row of [base, fourth]) {
      assert.equal(row.headline.verdict.toUpperCase(), expected);
      assert.deepEqual(row.errors, []);
    }
  }
  const totals = i => paired.reduce((sum, r) => sum + r.results[i].cost.standalone.tokens, 0);
  assert.deepEqual([totals(0), totals(2)], [111915, 208711]);
  const latest = reruns.find(r => r.replyId === a.id && r.contract === currentContract);
  assert.equal(latest.results[0].checks.find(r => r.field === 'explanation').disagreement, true);
  assert.equal(latest.results[1].problem, 'independent · invalid-json');
  assert.equal(latest.results[2].stages[3].role, 'adjudicator');
  assert.equal(reruns.reduce((sum, r) => sum + r.actual.calls, 0), 34);
});

test('Workshop TC5 requires exact reply coverage and only a TP4 verdict error produces TC6+', async () => {
  const oracle = proposeOracle(item);
  const base = { caseId: item.caseId, group: 'lower-bound', profiles: [{}, {}, {}, {
    issues: item.replies.map(r => ({ replyId: r.id, field: 'result' })),
  }] };
  const { runs } = await recordedPilot();
  const full = runs.filter(r => r.trial === 6);
  const level = rows => workshopLevel(base, oracle, rows);
  assert.equal(level([]).group, 'pending');
  assert.equal(level(runs.filter(r => r.trial === 3)).group, 'pending');
  assert.equal(level(runs.filter(r => r.replyId !== a.id)).group, 'pending');
  assert.equal(level(full.map(r => ({ ...r, revision: 'obsolete' }))).group, 'pending');
  assert.equal(level(full).group, '5');
  assert.equal(level(runs).pilot.completed, 5);
  const miss = structuredClone(full[0]);
  miss.results[2].headline.verdict = 'Fail';
  miss.results[2].headline.assessment = 'False fail';
  assert.equal(level([...full, miss]).group, '6+');
  assert.equal(level([...full, { ...miss, historicalTP3: null }]).group, '5');
  // Hypothetical routing metadata only. No live TP4b findings are claimed.
  const alternative = structuredClone(full);
  for (const r of alternative) {
    r.configuration = 'TP4b';
    Object.assign(r.results[2].profile, { id: 'scripted-third-tester', configuration: 'TP4b' });
  }
  assert.equal(level([full[0], alternative[1]]).group, 'pending');
  assert.equal(level([miss, alternative[0]]).group, '6+');
  const recovered = level([miss, ...alternative]);
  assert.equal(recovered.group, '5');
  assert.equal(recovered.minimumProfile, 'scripted-third-tester');
  assert.equal(recovered.pilot.wrong, 1);
  assert.deepEqual(recovered.pilot.qualified.map(v => v.configuration), ['TP4b']);
  const upgrade = structuredClone(full);
  for (const r of upgrade) r.results[2].profile.adjudication = scopedAdjudication;
  assert.equal(level([miss, ...upgrade]).group, '5');
  assert.equal(level([full[0], upgrade[1]]).group, 'pending');
  assert.equal(base.group, 'lower-bound');
});
