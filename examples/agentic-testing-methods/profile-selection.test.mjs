import { caseIssueLabels } from './verification-issues-view.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { matchesAssessment } from './profile-policy.mjs';
import { profileLabel, usageBreakdown, usageText } from './profile-usage.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';
import { profileCatalogue } from './profile-catalogue.mjs';
import { compareProfiles, pairedProfiles, selectedProfiles, testingProfiles } from './paired-profiles.mjs';
import {checkedAdjudication} from './profile-calculation.mjs';
import { callPlan, executionCosts } from './profile-usage.mjs';
import { classificationCases, classificationCaptures, runClassificationProfiles } from './classification-profile-run.mjs';
import { bundledComparisons, liveVerificationObservations } from './request-comparison.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { replayWorkshops, runWorkshop, screenWorkshopCandidate, workshopComplexity } from './workshop-run.mjs';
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

test('candidate screens run the predecessor once and stop on agreement', async () => {
  const expected = [[], ['tester'], ['tester', 'reviewer'], ['tester', 'independent']];
  for (const [index, roles] of expected.entries()) {
    const calls = [];
    const invoke = (role, input) => {
      calls.push(role);
      return { role, input, answer: answer(input), usable: true, dispatched: 1,
        id: randomUUID(), stop: 'final-response', elapsedMs: 5, usage: { total: 100 } };
    };
    const run = await screenWorkshopCandidate('mock-' + index, depot, depot.replies[0], index + 2, 'live', invoke);
    assert.deepEqual(run.profileIds, [ids[index]]);
    assert.deepEqual(calls, roles);
    assert.equal(run.usage.total.calls, roles.length);
    assert.equal(run.usage.total.tokens, roles.length * 100);
    assert.equal(run.status, 'complete');
  }
});

function solution(input) {
  return { caseId: input.caseId, evidence: input.requirements.map(({ field }) =>
    ({ field, status: 'SUPPORTED', recordIds: [], reason: 'Controlled evidence' })) };
}

test('the original 63 selections run only selected stages and count both shared testers once', async () => {
  assert.deepEqual(testingProfiles.map(p => p.label.split(' ')[0]), profileCatalogue.map(p => p.code));
  for (let mask = 1; mask < 64; mask++) {
    const indices = [0, 1, 2, 3, 4, 5].filter(i => mask & (1 << i));
    const selected = indices.map(i => testingProfiles[i].id);
    const calls = [];
    const results = await compareProfiles(fixture, async (role, input) => {
      calls.push(role);
      return { role, input, answer: role === 'solver' ? solution(input) : answer(input, role === 'independent' ? 'FAIL' : 'PASS'),
        usable: true, dispatched: 1, id: randomUUID(), stop: 'final-response', elapsedMs: 5, usage: { total: 100 } };
    }, [...selected].reverse());
    assert.deepEqual(results.map(r => r.profile.id), selected);
    assert.deepEqual(calls, [...(mask & 62 ? ['tester'] : []), ...(mask & 4 ? ['reviewer'] : []),
      ...(mask & 56 ? ['independent'] : []), ...(mask & 8 ? ['reconciler'] : []),
      ...(mask & 16 ? ['solver', 'adjudicator'] : []), ...(mask & 32 ? ['challenger', 'adjudicator'] : [])]);
    assert.equal(callPlan(indices, false, false).maximum, calls.length);
    const usage = executionCosts({ results, mode: 'live' });
    assert.equal(usage.total.tokens, calls.length * 100);
    assert.equal(usage.total.calls, calls.length);
    assert.equal(usage.standalone.tokens, indices.reduce((n, i) => n + testingProfiles[i].calls * 100, 0));
    const duplicates = n => Math.max(0, indices.filter(i => i >= n).length - 1);
    assert.equal(usage.savedTokens, (duplicates(1) + duplicates(3)) * 100);
    assert.equal(results.reduce((n, r) => n + r.cost.incremental.calls, 0), calls.length);
    results.forEach((r, position) => {
      const i = indices[position];
      const level = testingProfiles[i].calls;
      assert.equal(r.cost.standalone.tokens, level * 100);
      const change = level > 1 && indices.includes(level - 1) ? [null, null, 100, 50, 33.3][level] : null;
      assert.equal(r.cost.changePercent, change);
      assert.equal(r.timing?.changePercent ?? null, change);
    });
  }
  assert.equal(callPlan([1], true, true).maximum, 4);
  assert.equal(callPlan([0, 1, 2, 3], true, true).maximum, 7);
  assert.equal(callPlan([0, 1, 2, 3, 4, 5], true, true).maximum, 11);
  for (const invalid of [[], ['bad'], [ids[1], ids[1]], null, ids[1]]) {
    assert.throws(() => selectedProfiles(invalid));
  }
  assert.throws(() => selectedProfiles([ids[1]], ids[2]));
});

test('original live costs survive replay and case history explains the TC5+ attendance pair', async () => {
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
  const r = await runWorkshop(randomUUID(), { ...prepared, profileIds: testingProfiles.slice(1).map(p => p.id) }, {
    async run() { return { dispatched: 1, entries: [{ stop: 'timeout' }] }; },
  });
  assert.equal(r.results.length, testingProfiles.length-1);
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
      : input.testDesign ? {} : input.assessments && !input.findings && /and evidence\. Copy both IDs|evidence, calculation\. Copy both IDs/.test(input.instructions)
        ? {...solution(input),replyId:input.replyId} : !input.reply && input.requirements
        ? solution(input) : answer(input);
    if(input.instructions?.includes('ONE short formula string'))output.calculation=null;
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
  assert.ok(html.indexOf('id="profile"') < html.indexOf('id="scenario"'));
  assert.ok(html.includes('data-case-complexity-options'));
  const workshops = await (await fetch(origin + '/api/workshops')).json();
  assert.deepEqual(workshops.complexityGroups.slice(4, 7).map(g => g.label), ['TC5', 'TC6+', 'TP4 pending']);
  const premium = workshops.cases.find(c => c.caseId === 'ws-premium').complexity;
  assert.equal(premium.group, '5');
  const { qualified, ...totals } = premium.pilot;
  assert.equal(totals.provisional, false);
  assert.equal(totals.covered, 2);
  assert.equal(totals.required, 2);
  assert.deepEqual(qualified.filter(v => v.adjudication === 'original').map(v => [v.configuration, v.contract, v.corrections]), [
    ['TP4a', 'bounded-findings-v1', 0], ['TP4a', 'bounded-findings-v2', 0],
  ]);
  const confirmed = workshops.cases.filter(c => c.oracle.status === 'Confirmed');
  assert.deepEqual(confirmed.map(c => c.caseId).sort(), ['ws-amended-cap', 'ws-premium']);
  assert.ok(confirmed.every(c => c.complexity.group === '5' && !c.complexity.pilot.provisional));
  for (const id of ['ws-amended-cap', 'ws-rental']) {
    assert.equal(workshops.captures.filter(r => r.caseId === id).length, 2);
    assert.equal(workshops.controls.filter(r => r.caseId === id).length, 2);
  }
  assert.equal(workshops.cases.find(c => c.caseId === 'ws-closure').complexity.group, 'pending');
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
  assert.deepEqual(menu.complexityGroups.slice(0, 4), workshops.complexityGroups.slice(0, 4));
  assert.equal(menu.complexityGroups[4].id, 'lower-bound');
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

  const all = testingProfiles.map(p => p.id);
  for (const page of [menu, workshops]) assert.deepEqual(page.profiles.map(p => p.id), all);
  for (const index of [4, 5, 6, 7, 8]) {
    const result = await (await post({ caseId: item.caseId, replyId: 'vague-question',
      profileIds: [all[index]], reviewProfile: all[index] }, 'profiles')).json();
    assert.equal(result.status, 'complete');
    assert.equal(result.usage.testing.calls, testingProfiles[index].calls);
    assert.equal(result.results[0].profile.configuration, profileCatalogue[index].code);
    assert.equal(result.results[0].verification.status, 'Verified');
    assert.equal(result.usage.review.calls, 2);
  }
  for (const path of ['profiles', 'workshops']) {
    const reply = path === 'profiles' ? { caseId: item.caseId, replyId: 'vague-question' } : { replyId: 'ws-depot-b' };
    const pair = await (await post({ ...reply, profileIds: all.slice(4,6) }, path)).json();
    assert.equal(pair.status, 'complete');
    assert.equal(pair.usage.testing.calls, 6);
    assert.equal(pair.usage.standalone.calls, 8);
    assert.equal(pair.usage.savedTokens, 200);
    assert.deepEqual(pair.results.map(r => r.profile.configuration), ['TP4a', 'TP4b']);
    const five = await (await post({ ...reply, profileIds: all.slice(6) }, path)).json();
    assert.equal(five.status, 'complete');
    assert.equal(five.usage.testing.calls, 10);
    assert.equal(five.usage.standalone.calls, 15);
    assert.equal(five.usage.savedTokens, 500);
    assert.deepEqual(five.results.map(r=>r.profile.configuration),['TP5a','TP5b','TP5c']);
    assert.ok([...pair.results,...five.results].every(r=>r.profile.adjudication===checkedAdjudication));
    const reloaded = await (await fetch(origin + '/api/' + path)).json();
    const c = reloaded.cases.find(i => i.caseId === pair.caseId).complexity;
    assert.deepEqual(caseIssueLabels(c, [4, 5]).map(row => row.profile), ['TP4a', 'TP4b']);
    assert.ok(c.historyByProfile.slice(6).every(rows=>rows.some(i=>i.id===five.id && i.assessment==='False pass')));
    assert.ok(c.historyByProfile.slice(4,6).every(rows => rows.some(i => i.id === pair.id && i.assessment === 'False pass')));
  }
});

test('live assessment preserves the exact prompt, raises limits and counts reasoning once', async () => {
  const original = makeTestingRequest(fixture);
  const adapter = { preview: (_input, n) => ({ model: 'test', max_tokens: n }),
    async run({ input }, options) {
      assert.equal(options.outputLimit, 2048);
      assert.equal(options.timeoutMs, 150000);
      assert.equal(options.tokenLimit, 32768);
      assert.equal(options.retries, 0);
      assert.match(input.instructions, /only the requested JSON/);
      assert.deepEqual(input.reply, original.reply);
      assert.ok(!input.initialAssessment);
      return { dispatched: 1, entries: [{ stop: 'final-response', answer: answer(input), noticeCode: 'reasoning_budget_reached',
        usage: { input: 1307, output: 8752, total: 10059, completion_tokens_details: { reasoning_tokens: 8224 } } }] };
    } };
  const stage = await completion(adapter, { id: randomUUID(), role: 'independent', input: original });
  assert.equal(stage.usable, true);
  assert.equal(stage.usageWarning, undefined);
  assert.equal(stage.reasoningLimitReached, true);
  assert.equal(stage.settings.outputLimit, 2048);
  assert.equal(stage.settings.perCallLimit, 32768);
  assert.deepEqual(stage.usage, { input: 1307, output: 8752, reasoning: 8224, response: 528, total: 10059 });
  assert.match(usageText(stage.usage), /8,224 reasoning · 528 response/);
  assert.ok(matchesAssessment(stage, original));
  assert.ok(matchesAssessment({ input: original }, original));
  assert.ok(!matchesAssessment({ ...stage, input: original }, original));
  assert.ok(!matchesAssessment({ ...stage, formatRevision: 'future' }, original));
  const reused = { ...stage, reused: true, dispatched: 0 };
  const cost = executionCosts({ mode: 'live', results: [{ stages: [stage] }, { stages: [reused] }] });
  assert.equal(cost.testing.reasoning, 8224);
  assert.equal(cost.testing.response, 528);
  assert.equal(cost.testing.tokens, 10059);
  assert.equal(cost.standalone.tokens, 20118);
});

test('the 100k warning is inclusive and independent of both length stops and the total ceiling', async () => {
  const check = (total, stop = 'final-response') => completion({ run: async () => ({ dispatched: 1, entries: [{
    answer: {}, stop, usage: { input: total - 1, output: 1, total } }] }) },
  { id: randomUUID(), role: 'independent', input: makeTestingRequest(fixture) });
  assert.ok(!(await check(99999)).usageWarning);
  const over = await check(100000);
  assert.ok(over.usageWarning);
  assert.equal(over.usage.total, 100000);
  assert.match(usageText(over.usage), /100,000\+ token alert/);
  assert.ok((await check(32768)).usable);
  assert.ok(!(await check(32769)).usable);
  assert.ok(!(await check(6407, 'length')).usable);
  assert.equal(usageBreakdown({ input: 5, output: 4, reasoning: 6, total: 9 }).response, undefined);
  assert.match(usageText({ input: 5, output: 4, total: 9 }), /split unavailable/);
  assert.equal(usageBreakdown({ input: 5, output: 4, reasoning: 0, total: 9 }).response, 4);
  assert.equal(profileLabel('PF3 · previous evidence'), 'TP3 · previous evidence');
});

test('the case selector shows only selected profiles, keeping the exact reply for each direction', async () => {
  const runs = await replayWorkshops();
  const history = workshopComplexity(depot, runs);
  assert.deepEqual(caseIssueLabels(history, [1]), [{ profile: 'TP1', label: 'Known false fail',
    byVerdict: [{ label: 'Known false fail', replies: ['ws-depot-a'] }] }]);
  assert.deepEqual(caseIssueLabels(history, [2, 3]), []);
  assert.deepEqual(caseIssueLabels(history, [0, 1, 2, 3]).map(row => row.profile), ['TP0', 'TP1']);
  const mixed = workshopComplexity(workshopCases.find(c => c.caseId === 'ws-premium'), runs);
  const [tp3] = caseIssueLabels(mixed, [3]);
  assert.equal(tp3.label, 'Known false pass and false fail');
  assert.deepEqual(tp3.byVerdict.find(i => i.label === 'Known false pass').replies, ['ws-premium-b']);
  assert.deepEqual(tp3.byVerdict.find(i => i.label === 'Known false fail').replies, ['ws-premium-a']);
  assert.deepEqual(caseIssueLabels({ profiles: history.profiles }, [1]), caseIssueLabels(history, [1]));
});
