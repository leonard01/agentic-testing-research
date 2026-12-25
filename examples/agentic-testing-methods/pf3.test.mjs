import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createUiServer } from './ui-server.mjs';
import test from 'node:test';
import { compareCurrentRequest, executeFreshAttempt, livePairPatterns } from './request-comparison.mjs';
import { pf3Id } from './pf3.mjs';
import { runBlindSpotWorkflow } from './blind-spot-workflow.mjs';
import { pf3Report, profileTokenEstimates } from './pf3-report.mjs';
import { measuredTimeLabel, tokenChange } from './profile-token-view.mjs';
import { elapsedTotal, profileTiming } from './profile-timing.mjs';
import { readFileSync, rmSync } from 'node:fs';
import { runDirectory } from './ui-runner.mjs';
import { resultReviewTarget } from './result-verification.mjs';

const pick = { caseId: 'clarification-and-review', replyId: 'useful-question-guaranteed-refund' };
const makeAdapter = (...answers) => {
  const calls = [];
  return { calls, preview: () => ({ model: 'offline-control', temperature: 0, max_tokens: 1024 }),
    async run({ input }, options) {
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      const verdicts = answers[calls.length];
      calls.push(input);
      if (!verdicts) return { dispatched: 1, entries: [{ stop: 'timeout' }] };
      const { caseId, replyId, reply, requirements } = input;
      const answer = options.experiment === 'at-005-subject' ? verdicts : { caseId, replyId,
        findings: requirements.map(({ field }, i) => ({ field, quote: reply[field], recordIds: [],
          claim: 'none', rationale: 'Stage ' + calls.length + ' private rationale', verdict: verdicts[i] })) };
      return { dispatched: 1, entries: [{ stop: 'final-response', answer, usage: { input: 40, output: 12, total: 52 } }] };
    } };
};

async function branch(adapter, selection = pick) {
  const pf1 = await executeFreshAttempt(randomUUID(), { ...selection, action: 'fresh-pf1' }, adapter, []);
  const request = { ...selection, action: 'pf3-pf1', parentId: pf1.id };
  const pf3 = await executeFreshAttempt(randomUUID(), request, adapter, [pf1]);
  return { pf1, pf3, request };
}

test('PF3 uses a blind second request and reconciles only the disputed field once', async () => {
  const adapter = makeAdapter(['PASS', 'PASS'], ['PASS', 'FAIL'], ['FAIL']);
  const { pf1, pf3 } = await branch(adapter);
  const [a, b, c] = adapter.calls;
  assert.equal(adapter.calls.length, 3);
  assert.deepEqual({ ...b, instructions: a.instructions }, a);
  assert(!JSON.stringify(b).includes('private rationale'));
  assert(!Object.hasOwn(b, 'reference'));
  assert.deepEqual(c.requirements, [a.requirements[1]]);
  assert.deepEqual(c.reply, a.reply);
  assert.deepEqual(c.assessments.map(side => side.map(f => f.verdict)), [['PASS'], ['FAIL']]);
  const out = pf3.result;
  assert.equal(out.profile.id, pf3Id);
  assert.equal(pf3.pairId, pf1.id);
  assert.equal(out.stages[0].id, pf1.stage.id);
  assert.equal(out.dispatched, 2);
  assert.equal(out.cost.standalone.tokens, 156);
  assert.equal(out.cost.incremental.tokens, 104);
  assert.deepEqual(out.checks.map(c => c.verdict.status), ['PASS', 'FAIL']);
  assert.equal(out.headline.assessment, 'Matches reviewed outcome');
  assert.equal(out.checks[0].review, null);
  assert.equal(out.checks[1].review.status, 'FAIL');
  const replay = compareCurrentRequest(pick.caseId, pick.replyId, adapter, [pf1, pf3], pf3.id);
  assert.equal(replay.results[2].state, 'unrun');
  assert.deepEqual(replay.results[3].checks, out.checks);
  assert.equal(livePairPatterns([pf1, pf3]).eligibleAttempts, 0);
  assert.equal(adapter.calls.length, 3);
});

test('PF2 and PF3 share the exact PF1 parent without reusing another trial or charging it twice', async () => {
  const adapter = makeAdapter(['PASS', 'PASS'], ['PASS', 'FAIL'], ['FAIL'], ['PASS', 'FAIL']);
  const { pf1, pf3 } = await branch(adapter);
  const pf2 = await executeFreshAttempt(randomUUID(), { ...pick, action: 'review-pf1', parentId: pf1.id }, adapter, [pf1]);
  const history = [pf1, pf2, pf3];
  const view = compareCurrentRequest(pick.caseId, pick.replyId, adapter, history, pf2.id);
  for (const r of view.results.slice(1)) assert.equal(r.stages[0].id, pf1.stage.id);
  assert.equal(view.results[3].stages[1].id, pf3.result.stages[1].id);
  assert.equal(adapter.calls.length, 4);
  const other = await branch(makeAdapter(['PASS', 'PASS'], ['PASS', 'PASS']));
  const separate = compareCurrentRequest(pick.caseId, pick.replyId, null, [...history, other.pf1, other.pf3], other.pf3.id);
  assert.equal(separate.results[2].state, 'unrun');
});

test('agreement skips reconciliation, even for a shared error or a wrong reason', async () => {
  for (const pair of [['PASS', 'PASS'], ['FAIL', 'PASS']]) {
    const adapter = makeAdapter(pair, pair);
    const { pf3 } = await branch(adapter);
    assert.equal(adapter.calls.length, 2);
    assert.equal(pf3.result.cost.incremental.calls, 1);
    assert.equal(pf3.result.cost.standalone.calls, 2);
    assert.equal(pf3.result.headline.assessment, pair[0] === 'PASS' ? 'False pass' : 'Matches reviewed outcome');
    assert.equal(pf3.result.checks[1].verdict.status, 'PASS');
    assert.equal(pf3.result.checks[1].reference.status, 'FAIL');
  }
});

test('a reconciler can introduce an error and preserve the correct overall verdict for the wrong reason', async () => {
  const { pf3 } = await branch(makeAdapter(['PASS', 'FAIL'], ['FAIL', 'PASS'], ['FAIL', 'PASS']));
  assert.equal(pf3.result.headline.assessment, 'Matches reviewed outcome');
  for (const check of pf3.result.checks) {
    assert.equal(check.independent[0].status, check.reference.status);
    assert.notEqual(check.verdict.status, check.reference.status);
  }
});

test('stopped, invalid or uncertain assessments never become agreement or a completed pass', async () => {
  for (const responses of [[null], [['PASS', 'bad']], [['PASS', 'FAIL'], null],
    [['PASS', 'FAIL'], ['UNCERTAIN']], [['PASS', 'FAIL'], ['bad']]]) {
    const adapter = makeAdapter(['PASS', 'PASS'], ...responses);
    const { pf3 } = await branch(adapter);
    assert.equal(adapter.calls.length, responses.length + 1);
    assert.equal(pf3.result.headline.cannotComplete, true);
    assert.equal(pf3.result.headline.assessment, 'Not established');
    if (responses.includes(null)) assert.equal(pf3.result.cost.incremental.tokens, null);
  }
});

test('replays reject a changed first stage, independent prompt or reconciliation input', async () => {
  const adapter = makeAdapter(['PASS','PASS'], ['PASS','FAIL'], ['FAIL']);
  const { pf1, pf3, request } = await branch(adapter);
  for (const i of [0, 1, 2]) {
    const altered = structuredClone(pf3);
    altered.result.stages[i].input.instructions += ' stale';
    const view = compareCurrentRequest(pick.caseId, pick.replyId, null, [pf1, altered], altered.id);
    assert.equal(view.selectedAttempt, null);
    assert.equal(view.results[3].state, 'unrun');
  }
  const changed = structuredClone(pf1);
  changed.stage = { ...pf1.stage, id: randomUUID() };
  await assert.rejects(executeFreshAttempt(randomUUID(), request, adapter, [changed]), /original PF1/);
  assert.equal(adapter.calls.length, 3);
});

test('both PF3 paths share a profile revision and the result review agent can compare them', async () => {
  const paths = await Promise.all([branch(makeAdapter(['PASS','FAIL'], ['PASS','FAIL'])),
    branch(makeAdapter(['PASS','PASS'], ['PASS','FAIL'], ['FAIL']))]);
  assert.equal(resultReviewTarget(paths[0].pf3).configuration, resultReviewTarget(paths[1].pf3).configuration);
});

test('profile estimates use standalone totals for the same completed replies, including conditional calls', () => {
  const { tokenEstimates } = pf3Report();
  const profiles = Object.values(tokenEstimates.profiles);
  assert.equal(tokenEstimates.replies, 9);
  assert.deepEqual(profiles.map(row => row.average), [0, 1303, 3161, 3655]);
  assert.deepEqual(profiles.map(row => row.timeChangePercent), [null, null, 150.7, 17.3]);
  assert.deepEqual(profiles.map(tokenChange), ['No model', 'Baseline', '+142.6% vs PF1', '+15.6% vs PF2']);
});

test('both profile menus provide the same estimates without a live adapter', async t => {
  const server = createUiServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const expected = pf3Report().tokenEstimates;
  for (const path of ['/api/blind-spots', '/api/request-results']) {
    const { profiles, tokenEstimates } = await (await fetch(origin + path)).json();
    assert.deepEqual(tokenEstimates, expected);
    assert.deepEqual(profiles.map(({ id }) => tokenEstimates.profiles[id].name), ['PF0', 'PF1', 'PF2', 'PF3']);
  }
  assert.equal((await fetch(origin + '/profile-token-view.mjs')).status, 200);
});

test('measured times use the original calls for this exact trial and include reconciliation', async () => {
  const adapter = makeAdapter(['PASS', 'PASS'], ['PASS', 'FAIL'], ['FAIL'], ['PASS', 'FAIL']);
  const { pf1, pf3 } = await branch(adapter);
  const pf2 = await executeFreshAttempt(randomUUID(), { ...pick, action: 'review-pf1', parentId: pf1.id }, adapter, [pf1]);
  const first = pf1.stage;
  first.elapsedMs = 100;
  const [a, reviewer] = pf2.result.stages;
  const [b, independent, reconciliation] = pf3.result.stages;
  a.elapsedMs = b.elapsedMs = 100;
  reviewer.elapsedMs = 300;
  independent.elapsedMs = 120;
  reconciliation.elapsedMs = 80;
  const view = compareCurrentRequest(pick.caseId, pick.replyId, adapter, [pf1, pf2, pf3], pf3.id);
  const [zero, one, two, three] = view.results;
  assert.equal(zero.timing, null);
  assert.equal(measuredTimeLabel(one.timing), 'Baseline');
  assert.equal(measuredTimeLabel(two.timing), '+300% vs PF1');
  assert.deepEqual(three.timing, { elapsedMs: 300, comparedTo: 'PF2', baselineMs: 400, changePercent: -25 });
  assert.equal(measuredTimeLabel(three.timing), '-25% vs PF2');
  const subject = { role: 'subject', elapsedMs: 90000 };
  const live = { ...three, stages: [subject, first, independent, reconciliation] };
  assert.deepEqual(profileTiming(live, two), three.timing);
  const unrelated = structuredClone(two);
  unrelated.stages[0].id = randomUUID();
  assert.equal(profileTiming(three, unrelated).changePercent, null);
  assert.equal(profileTiming(three, { ...two, status: 'stopped' }).changePercent, null);
  assert.equal(profileTiming(three).changePercent, null);
  assert.equal(adapter.calls.length, 4);
});

test('incomplete, scripted and missing timing evidence cannot turn into speedups', () => {
  for (const elapsedMs of [undefined, null, 0, -1, NaN, Infinity]) {
    assert.equal(elapsedTotal([{ elapsedMs: 110 }, { elapsedMs }]), null);
  }
  const row = { calls: 2, reportedTokens: 100, unknownUsage: 0, elapsedMs: 1000 };
  const { profiles } = profileTokenEstimates({ replies: 1, pf1: row, pf2: { ...row, elapsedMs: null }, pf3: row });
  assert.ok(Object.values(profiles).every(p => p.timeChangePercent === null));
  assert.equal(profiles[pf3Id].changePercent, 0);
  const control = compareCurrentRequest('unknown-delivery-weekday', 'weekday-unknown-b', null);
  assert.equal(measuredTimeLabel(control.results[2].timing), 'Unavailable');
  assert.equal(measuredTimeLabel(control.results[3].timing), 'No matched PF2 time');
});

test('saved run, reopened run and request results show the same measured percentage without provider calls', async t => {
  const server = createUiServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const id = randomUUID();
  t.after(() => {
    rmSync(new URL(id + '.json', runDirectory), { force: true });
    return new Promise(resolve => server.close(resolve));
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const page = await (await fetch(origin + '/')).text();
  const nonce = page.match(/name="ui-session" content="([^"]+)"/)[1];
  const response = await fetch(origin + '/api/blind-spots/run', { method: 'POST',
    headers: { Origin: origin, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, caseId: 'exchange-clock', replyId: 'exchange-a', profileId: pf3Id, mode: 'saved' }) });
  const run = await response.json();
  assert.equal(response.status, 201, run.error);
  const reopened = await (await fetch(origin + '/api/blind-spots/current-run/' + id)).json();
  const artifact = JSON.parse(readFileSync(new URL(id + '.json', runDirectory), 'utf8'));
  assert.deepEqual(artifact.timing, run.timing);
  const view = await (await fetch(origin + '/api/request-results?case=exchange-clock&reply=exchange-a')).json();
  assert.deepEqual(run.timing, { elapsedMs: 15455, comparedTo: 'PF2', baselineMs: 24510, changePercent: -36.9 });
  assert.deepEqual(reopened.timing, run.timing);
  assert.deepEqual(view.results[3].timing, run.timing);
});

test('token comparisons preserve missing usage, zero baselines and decreases', () => {
  const cost = (reportedTokens, unknownUsage = 0) => ({ reportedTokens, unknownUsage, calls: 10 });
  const estimates = (pf1, pf2, pf3, replies = 3) =>
    Object.values(profileTokenEstimates({ replies, pf1, pf2, pf3 }).profiles);
  const incomplete = estimates(cost(90), cost(140, 1), cost(200));
  assert.equal(incomplete[2].average, null);
  assert.equal(tokenChange(incomplete[2]), 'No estimate');
  assert.equal(tokenChange(incomplete[3]), 'No comparison');
  const zero = estimates(cost(0), cost(101), cost(85));
  assert.equal(zero[2].changePercent, null);
  assert.equal(tokenChange(zero[3]), '-15.8% vs PF2');
  const empty = estimates(cost(0), cost(0), cost(0), 0);
  assert.ok(empty.slice(1).every(row => row.average === null && row.changePercent === null));
});

test('PF3 pilot replays the original PF1 stage, separates overrides and counts incremental usage', () => {
  const report = pf3Report();
  assert.equal(report.replayCalls, 0);
  assert.equal(report.matched.replies, 9);
  const rows = report.rows.flatMap(row => row.requirements);
  assert.equal(rows.filter(r => r.pf1 !== r.expected).length, 5);
  assert.equal(rows.filter(r => r.pf2 !== r.expected).length, 4);
  assert.equal(rows.filter(r => r.rescoredOriginalPF3 !== r.expected).length, 1);
  assert.equal(rows.filter(r => r.revisedPF3OldRule !== r.expected).length, 3);
  assert.equal(rows.filter(r => r.originalPF3 !== r.expected).length, 4);
  assert.equal(rows.filter(r => r.originalBlind === r.expected && r.originalPF3 !== r.expected
    && r.originalSource === 'deterministic').length, 3);
  assert.equal(rows.filter(r => r.rescoredPF1 !== r.expected).length, 2);
  assert.equal(rows.filter(r => r.rescoredPF2 !== r.expected).length, 1);
  assert.equal(rows.filter(r => r.pf3 !== r.expected).length, 0);
  assert.deepEqual(report.rows.filter(r => r.requirements[0].resolution).map(r => r.replyId),
    ['weekday-unknown-a', 'calendar-a']);
  const [control] = report.controls;
  assert.equal(control.pf3, 'PASS');
  assert.equal(control.expected, 'PASS');
  assert.equal(control.cost.calls, 2);
  const comparison = compareCurrentRequest('unknown-delivery-weekday', control.replyId, null);
  assert.equal(comparison.results[2].source, 'Scripted replay');
  assert.equal(comparison.results[2].capturedLive, undefined);
  assert.equal(comparison.results[3].checks[0].verdict.status, 'PASS');
  assert.equal(report.matched.pf2.reportedTokens, 28448);
  assert.equal(report.matched.originalPF3.reportedTokens, 29403);
  assert.equal(report.matched.pf3.reportedTokens, 32892);
  assert.equal(report.newCalls.calls, 17);
  assert.equal(report.newCalls.reportedTokens, 24442);
  assert.equal(report.newCalls.unknownUsage, 3);
  const pilot = compareCurrentRequest('local-return-cutoff', 'calendar-a', null);
  const [ , one, two, three] = pilot.results;
  assert.deepEqual(three.stages[0].answer, one.stages[0].answer);
  assert.deepEqual(three.stages[0].answer, two.stages[0].answer);
  assert.equal(three.checks[0].review.status, 'PASS');
  assert.equal(three.dispatched, 0);
  assert.equal(three.cost.incremental.calls, 0);
  assert.equal(three.cost.beyondFirst.calls, 2);
});

test('Run tests supports a fresh PF3 reply and explicitly reports missing saved assessments', async () => {
  const adapter = makeAdapter({decision:'NEEDS_CLARIFICATION',question:'Which order number?'}, ['PASS'], ['PASS']);
  const fresh = await runBlindSpotWorkflow(randomUUID(), { caseId:'clarification', mode:'live', profileId:pf3Id }, adapter);
  assert.deepEqual(fresh.stages.map(s=>s.role), ['subject','tester','independent']);
  assert.equal(fresh.checks[0].verdict.status, 'PASS');
  await assert.rejects(runBlindSpotWorkflow(randomUUID(), { ...pick, profileId:pf3Id, mode:'saved' }, adapter), /No saved PF3/);
  assert.equal(adapter.calls.length,3);
});
