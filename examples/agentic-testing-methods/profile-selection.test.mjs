import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';
import { compareProfiles, pairedProfiles, selectedProfiles } from './paired-profiles.mjs';
import { callPlan, executionCosts } from './profile-usage.mjs';
import { classificationCases, classificationCaptures, runClassificationProfiles } from './classification-profile-run.mjs';
import { bundledComparisons, liveVerificationObservations } from './request-comparison.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { replayWorkshops, runWorkshop, workshopComplexity } from './workshop-run.mjs';
import { fieldText } from './testing-profile.mjs';

const ids = pairedProfiles.map(p => p.id);
const depot = workshopCases.find(c => c.caseId === 'ws-depot');
const fixture = workshopFixture(depot, depot.replies[0]);
const prepared = { mode: 'live', caseId: depot.caseId, replyId: fixture.id };
function answer(input, verdict = 'PASS') {
  return { caseId: input.caseId, replyId: input.replyId, findings: input.requirements.map(({ field }) => ({
    field, quote: fieldText(input.reply[field]), claim: 'none', recordIds: [],
    rationale: 'Controlled finding', verdict,
  })) };
}

test('all 15 selections execute only their own stages and count a shared tester once', async () => {
  for (let mask = 1; mask < 16; mask++) {
    const indices = [0, 1, 2, 3].filter(i => mask & (1 << i));
    const selected = indices.map(i => ids[i]);
    const calls = [];
    const results = await compareProfiles(fixture, async (role, input) => {
      calls.push(role);
      return { role, input, answer: answer(input, role === 'independent' ? 'FAIL' : 'PASS'),
        usable: true, dispatched: 1, id: randomUUID(), stop: 'final-response', elapsedMs: 5, usage: { total: 100 } };
    }, [...selected].reverse());
    assert.deepEqual(results.map(r => r.profile.id), selected);
    assert.deepEqual(calls, [...(mask & 14 ? ['tester'] : []), ...(mask & 4 ? ['reviewer'] : []),
      ...(mask & 8 ? ['independent', 'reconciler'] : [])]);
    assert.equal(callPlan(indices, false, false).maximum, calls.length);
    const usage = executionCosts({ results, mode: 'live' });
    assert.equal(usage.total.tokens, calls.length * 100);
    assert.equal(usage.total.calls, calls.length);
    assert.equal(usage.standalone.tokens, indices.reduce((n, i) => n + i * 100, 0));
    assert.equal(usage.savedTokens, Math.max(0, indices.filter(Boolean).length - 1) * 100);
    assert.equal(results.reduce((n, r) => n + r.cost.incremental.calls, 0), calls.length);
    results.forEach((r, position) => {
      const i = indices[position];
      assert.equal(r.cost.standalone.tokens, i * 100);
      const change = i > 1 && indices.includes(i - 1) ? (i === 2 ? 100 : 50) : null;
      assert.equal(r.cost.changePercent, change);
      assert.equal(r.timing?.changePercent ?? null, change);
    });
  }
  assert.equal(callPlan([1], true, true).maximum, 4);
  assert.equal(callPlan([0, 1, 2, 3], true, true).maximum, 7);
  for (const invalid of [[], ['bad'], [ids[1], ids[1]], null, ids[1]]) {
    assert.throws(() => selectedProfiles(invalid));
  }
  assert.throws(() => selectedProfiles([ids[1]], ids[2]));
});

test('original live costs survive replay and case history explains the C5+ attendance pair', async () => {
  const runs = await replayWorkshops();
  const a = runs.find(r => r.replyId === 'ws-depot-a');
  assert.equal(a.usage.testing.tokens, 22316);
  assert.equal(a.usage.standalone.tokens, 33594);
  assert.equal(a.usage.savedPercent, 33.6);
  assert.ok(a.results.every(r => !r.cost.incremental.calls));
  const item = workshopCases.find(c => c.caseId === 'ws-cut-current');
  const c = workshopComplexity(item, runs);
  assert.equal(c.level, 5);
  assert.equal(c.comparisons.length, 2);
  assert.deepEqual(c.historyByProfile.map(rows => rows.filter(r => r.field === 'result')
    .map(r => [r.replyId.at(-1), r.assessment])), [
    [['b', 'False pass']], [['a', 'False fail']], [['a', 'False fail']], [['a', 'False fail']],
  ]);
  const captures = await classificationCaptures(bundledComparisons());
  assert.ok(captures.length);
  assert.ok(captures.every(r => r.usage.total.calls === r.results[3].stages.length + 1
    && r.usage.savedTokens === 2 * r.results[1].cost.standalone.tokens));
});

test('incomplete assessments retain unknown usage and do not establish a verification failure', async () => {
  const r = await runWorkshop(randomUUID(), { ...prepared, profileIds: ids.slice(1) }, {
    async run() { return { dispatched: 1, entries: [{ stop: 'timeout' }] }; },
  });
  assert.equal(r.usage.total.calls, 1);
  assert.equal(r.usage.savedTokens, null);
  assert.equal(r.usage.total.tokens, null);
  assert.ok(r.results.every(p => p.headline.cannotComplete && p.cost.changePercent === null));
  assert.equal(workshopComplexity(depot, [r]).historyByProfile.flat().length, 0);
});

function provider() {
  const calls = [];
  return { calls, async run({ input }, options) {
    calls.push(input);
    const output = options.experiment === 'at-005-subject' ? fixture.answer
      : input.testDesign ? {} : answer(input);
    return { dispatched: 1, entries: [{ answer: output, stop: 'final-response', usage: { input: 90, output: 10, total: 100 } }] };
  } };
}

test('single and subset issues surface separately from Workshop complexity and unrelated replies', async () => {
  const r = await runWorkshop(randomUUID(), { ...prepared, replyId: 'ws-depot-b', profileIds: [ids[2]] }, provider());
  const c = workshopComplexity(depot, [r]);
  assert.equal(c.state, 'Unconfirmed');
  assert.equal(c.historyByProfile[2][0].assessment, 'False pass');
  assert.equal(c.historyByProfile[1].length, 0);
  const selected = classificationCases().find(item => item.caseId === 'clarification');
  const reply = selected.replies.find(r => r.id === 'vague-question');
  const run = await runClassificationProfiles(randomUUID(), { caseId: selected.caseId,
    replyId: reply.id, profileIds: [ids[1]] }, provider());
  assert.equal(liveVerificationObservations([run]).length, 1);
  assert.equal(liveVerificationObservations([{ ...run, answer: {} }]).length, 0);
});

test('UI validates profile and review selection, saves separate costs and keeps each request blind', async t => {
  const adapter = provider();
  const server = createUiServer({ classificationAdapter: adapter, reviewAdapter: adapter });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const html = await (await fetch(origin + '/profiles')).text();
  const nonce = html.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
  const post = async (values, path = 'workshops') => {
    const id = randomUUID();
    const res = await fetch(origin + '/api/' + path + '/run', { method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify({ ...prepared, id, confirmLive: true, ...values }) });
    if (res.status === 201) t.after(() => rmSync(new URL(id + '.json', runDirectory), { force: true }));
    return res;
  };
  assert.equal((await post({ profileIds: [ids[1]], reviewProfile: ids[2] })).status, 400);
  assert.equal((await post({ profileIds: [ids[0]], replyId: 'fresh', confirmLive: false })).status, 403);
  assert.equal((await post({ profileIds: [ids[0]], confirmLive: false })).status, 201);
  assert.equal(adapter.calls.length, 0);
  const fresh = await (await post({ profileIds: [ids[1]], replyId: 'fresh', reviewProfile: ids[1] })).json();
  assert.equal(fresh.results[0].verification.status, 'Verified');
  assert.equal(fresh.usage.testing.tokens, 100);
  assert.equal(fresh.usage.subject.tokens, 100);
  assert.equal(fresh.usage.review.tokens, 200);
  assert.equal(fresh.usage.total.calls, 4);
  assert.equal(fresh.usage.total.tokens, 400);
  assert.deepEqual(await (await fetch(origin + '/runs/' + fresh.id + '.json')).json(), fresh);
  const menu = await (await fetch(origin + '/api/profiles')).json();
  const item = menu.cases.find(c => c.caseId === 'clarification');
  const run = await (await post({ caseId: item.caseId, replyId: item.replies[0].id,
    profileIds: [ids[2], ids[3]] }, 'profiles')).json();
  assert.equal(run.usage.testing.calls, 3);
  assert.equal(run.usage.savedTokens, 100);
  assert.equal(run.usage.review.calls, 0);
  assert.equal(run.results[0].stages[0].id, run.results[1].stages[0].id);
  assert.deepEqual(adapter.calls[5].initialAssessment, run.results[0].stages[0].answer);
  assert.ok(!adapter.calls[6].initialAssessment);
  assert.ok(!adapter.calls[6].reference);
  assert.equal(adapter.calls.length, 7);
});
