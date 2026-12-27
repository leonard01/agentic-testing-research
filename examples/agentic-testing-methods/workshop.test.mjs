import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import test from 'node:test';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { solveWorkshop, workshopRequest, workshopAssessment } from './workshop-scheduling.mjs';
import recordings from './workshop-pilot.json' with { type: 'json' };
import { runWorkshop, workshopControls, workshopComplexity, replayWorkshops } from './workshop-run.mjs';
import { compareProfiles, testingProfiles } from './paired-profiles.mjs';
import { makeTestingRequest, evaluateSavedReply, fieldText } from './testing-profile.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { compatiblePF3, pf3Id } from './pf3.mjs';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';

const item = name => workshopCases.find(row => row.caseId === 'ws-' + name);
const example = (name, i = 0) => workshopFixture(item(name), item(name).replies[i]);
function answerFor({ caseId, replyId, reply, requirements }, verdicts = {}) {
  return { caseId, replyId, findings: requirements.map(({ field }) => ({
    field, quote: fieldText(reply[field]), recordIds: [], rationale: 'Check ' + field, claim: 'none',
    verdict: verdicts[field] ?? 'PASS',
  })) };
}
function score(fixture, field, verdicts) {
  return evaluateSavedReply(fixture, answerFor(makeTestingRequest(fixture), verdicts)).checks.find(c => c.field === field);
}

test('hand-authored pairs match the independently enumerated schedules and isolate one defect each', async () => {
  assert.equal(workshopCases.length, new Set(workshopCases.map(c => c.caseId)).size);
  for (const { input, replies } of workshopCases) {
    const [a, b] = replies;
    const { decision, best } = solveWorkshop(input);
    assert.equal(decision, a.answer.decision);
    assert.deepEqual(best[0] ?? [], a.answer.plan);
    assert.deepEqual(solveWorkshop({ ...input, records: input.records.toReversed() }), { decision, best });
    const changed = Object.keys(a.answer).filter(key => JSON.stringify(a.answer[key]) !== JSON.stringify(b.answer[key]));
    assert.equal(changed.length, 1);
    assert.deepEqual(changed, Object.keys(b.reference).filter(key => b.reference[key].status === 'FAIL'));
  }
  const controls = await workshopControls();
  assert.equal(controls.length, 2 * workshopCases.length);
  assert.ok(controls.every(r => r.status === 'complete' && r.results.every(result => result.stages.every(s => !s.dispatched))));
  assert.deepEqual(controls.filter(r => r.results[3].headline.verdict === 'Fail').map(r => r.replyId),
    ['ws-equipment-b', 'ws-boundary-b', 'ws-priority-b', 'ws-open-b', 'ws-hold-b', 'ws-cap-b']);
  assert.ok(workshopCases.every(c => workshopComplexity(c, controls).state === 'Unconfirmed'));
});

test('offline live replay validates both conversations, original tokens and the provisional reference', async () => {
  const runs = await replayWorkshops();
  assert.equal(workshopComplexity(item('equipment'), runs).level, 2);
  assert.ok(runs.every(run => run.results.every(r => r.cost.incremental.calls === 0)));
  const a = runs.find(run => run.replyId === 'ws-equipment-a');
  assert.equal(a.results[3].cost.standalone.tokens, 2489 + 3038);
  assert.equal(a.results[2].cost.standalone.tokens, 2489 + 3414);
  for (const mutate of [
    row => { row.referenceKey = 'changed'; },
    row => { row.stages[0].usage.total++; },
    row => { row.stages[1].inputKey = 'changed'; },
    row => { row.stages[0].answer.findings[0].rationale = 'different finding'; },
    row => { row.stages[2].role = 'reviewer'; },
  ]) {
    const changed = structuredClone(recordings);
    mutate(changed[0]);
    await assert.rejects(replayWorkshops(changed));
  }
});

test('a matched overall verdict retains a disputed PF3 requirement and the exact scoped reconciliation', async () => {
  const runs = await replayWorkshops();
  const comparison = runs.find(run => run.replyId === 'ws-fallback-b');
  const [, first, second, third] = comparison.results;
  assert.equal(third.headline.assessment, 'Matches reviewed outcome');
  assert.deepEqual(first.differences, []);
  assert.deepEqual(second.differences, []);
  assert.deepEqual(third.differences, ['nextStep']);
  assert.deepEqual(third.stages[2].input.requirements.map(r => r.field), ['nextStep']);
  const complexity = workshopComplexity(item('fallback'), runs);
  assert.equal(complexity.covered, 2);
  assert.equal(complexity.trials, 3);
  assert.equal(workshopComplexity(item('fallback'), [...runs, ...runs]).trials, 3);
  assert.equal(complexity.state, 'Mixed results');
});

test('constraints and ranks apply to unseen slots, tied optima and changed limits', () => {
  const { input } = example('boundary');
  const vary = changes => solveWorkshop({ ...input, constraints: { ...input.constraints, ...changes } }).decision;
  for (const changes of [{ budget: 149 }, { people: 13 }, { start: '10:01' }, { finish: '12:59' }, { minBreak: 16 }]) {
    assert.equal(vary(changes), 'NO_PLAN');
  }
  const f = example('fallback');
  const revised = { ...f.input, records: f.input.records.filter(s => s.id !== 'F2') };
  assert.deepEqual(solveWorkshop(revised).best, [['F4', 'F5']]);
  const tied = { ...revised, records: revised.records.map(r => r.id === 'F7' ? { ...r, end: '11:30', id: 'new' } : r) };
  assert.equal(solveWorkshop(tied).best.length, 2);
  const check = plan => score({ ...f, input: tied, answer: { ...f.answer, plan } }, 'plan').methods.withChecks;
  assert.equal(check(['F6', 'new']).status, 'PASS');
  for (const ids of [['F1', 'F3'], ['F4', 'new'], ['F5', 'F4'], ['F4', 'F4'], ['F4', 'missing'], [], null]) {
    assert.equal(check(ids).status, 'FAIL');
  }
  const noPlan = example('blocked');
  assert.equal(score(noPlan, 'total').methods.withChecks.status, 'PASS');
  assert.equal(score({ ...noPlan, answer: { ...noPlan.answer, total: 0 } }, 'total').methods.withChecks.status, 'FAIL');
});

test('objective checks keep raw findings, independent totals and abstentions, validation fails closed', () => {
  const f = example('equipment', 1);
  const plan = score(f, 'plan');
  assert.equal(plan.methods.agentOnly.status, 'PASS');
  assert.equal(plan.methods.withChecks.status, 'FAIL');
  assert.equal(score(f, 'total', { total: 'FAIL' }).methods.withChecks.status, 'PASS');
  assert.equal(score(f, 'plan', { plan: 'UNCERTAIN' }).methods.withChecks.status, 'UNCERTAIN');
  assert.equal(score(f, 'explanation', { explanation: 'FAIL' }).methods.withChecks.source, 'testing-agent');
  for (const bad of [{ quote: 'invented' }, { quote: 'A3' }, { recordIds: ['nonexistent'] }, { claim: 'weekday' }]) {
    const response = answerFor(makeTestingRequest(f));
    Object.assign(response.findings[0], bad);
    assert.equal(evaluateSavedReply(f, response).checks[0].methods.withChecks.status, 'UNASSESSABLE');
  }
});

test('parallel TP2 and TP3 keep one parent, blind inputs and stable output order', async () => {
  for (const fixture of [example('fallback', 1), savedReplies.find(f => f.requirements.length > 0)]) {
    let parent = 0;
    const both = Promise.withResolvers();
    const invoke = async (role, input) => {
      if (role === 'tester') parent++;
      if (role === 'reviewer') await both.promise;
      if (role === 'independent') {
        assert.equal(input.initialAssessment, undefined);
        both.resolve();
      }
      return { id: randomUUID(), role, input, answer: answerFor(input), usable: true,
        dispatched: 1, elapsedMs: 20, usage: { total: 50 }, stop: 'final-response' };
    };
    invoke.concurrent = true;
    const results = await compareProfiles(fixture, invoke);
    assert.equal(parent, 1);
    assert.equal(results[2].stages[1].role, 'reviewer');
    assert.equal(results[3].stages[1].role, 'independent');
    assert.equal(results[3].stages[0].id, results[1].stages[0].id);
    assert.equal(results[3].stages[0].dispatched, 0);
  }
});

test('shared PF1 parent, blind PF3 and one scoped reconciliation work in both domains', async () => {
  for (const fixture of [example('fallback', 1), savedReplies.find(f => f.requirements.length > 0)]) {
    const target = fixture.requirements.at(-1).field;
    const calls = [];
    const results = await compareProfiles(fixture, async (role, input) => {
      assert.doesNotMatch(JSON.stringify(input), /"reference"|"expectedDecision"|"split"/);
      const answer = answerFor(input, ['independent', 'reconciler'].includes(role) ? { [target]: 'FAIL' } : {});
      const s = { role, input, answer, usable: true, dispatched: 1, id: randomUUID(), stop: 'final-response',
        elapsedMs: 20, usage: { total: 50 } };
      calls.push(s);
      return s;
    });
    assert.deepEqual(calls.map(s => s.role), ['tester', 'reviewer', 'independent', 'reconciler']);
    assert.equal(calls[1].input.initialAssessment, calls[0].answer);
    assert.equal(calls[2].input.initialAssessment, undefined);
    assert.equal(calls[2].input.assessments, undefined);
    assert.deepEqual(calls[3].input.requirements.map(r => r.field), [target]);
    assert.ok(compatiblePF3(fixture, results[3].stages));
    assert.equal(results[2].stages[0].id, results[3].stages[0].id);
    assert.equal(results[3].cost.standalone.tokens, 150);
    assert.equal(results[3].cost.incremental.tokens, 100);
    assert.equal(results[3].cost.changePercent, 50);
    assert.equal(results[3].timing.changePercent, 50);
  }
});

function provider(overrides = {}) {
  const calls = [];
  return { calls, preview: () => ({ model: 'test', temperature: 0 }),
    async run({ input }, options) {
      calls.push({ input, options });
      const answer = options.experiment === 'at-005-subject' ? example('blocked').answer
        : 'testDesign' in input ? {} : answerFor(input, overrides);
      return { dispatched: 1, entries: [{ stop: 'final-response', answer, usage: { input: 200, output: 90, total: 290 } }] };
    } };
}
const opts = (name, suffix) => ({ mode: 'live', caseId: 'ws-' + name, replyId: 'ws-' + name + '-' + suffix });

test('fresh subject is blind to references and no unusable first stage causes a follow-up call', async () => {
  const adapter = provider();
  const run = await runWorkshop(randomUUID(), { ...opts('blocked', 'a'), replyId: 'fresh' }, adapter);
  assert.deepEqual(adapter.calls[0].input, workshopRequest(item('blocked').input));
  assert.ok(adapter.calls.every(({ options }) => options.retries === 0 && options.maxCompletions === 1));
  assert.doesNotMatch(JSON.stringify(adapter.calls), /"reference"|"expectedDecision"|delivery-age/);
  assert.equal(adapter.calls.length, 4);
  assert.equal(run.reference, null);
  assert.ok(run.results.every(r => r.headline.assessment === 'Not established'));
  const stopped = { async run() { return { dispatched: 1, entries: [{ stop: 'timeout' }] }; } };
  const bad = await runWorkshop(randomUUID(), opts('equipment', 'b'), stopped);
  assert.equal(bad.status, 'incomplete');
  assert.ok(bad.results.slice(1).every(r => r.stages.length === 1 && r.headline.cannotComplete));
  const noReply = await runWorkshop(randomUUID(), { ...opts('equipment', 'a'), replyId: 'fresh' }, stopped);
  assert.deepEqual(noReply.results, []);
});

test('complexity uses known paired issues, including errors masked by an overall rejection', async () => {
  const a = await runWorkshop(randomUUID(), opts('equipment', 'a'), provider());
  const b = await runWorkshop(randomUUID(), opts('equipment', 'b'), provider());
  const complexity = (...runs) => workshopComplexity(item('equipment'), runs);
  assert.equal(complexity(a, a).covered, 1);
  assert.equal(complexity(b).level, 2);
  assert.equal(complexity(a, b).level, 2);
  const masked = await runWorkshop(randomUUID(), opts('equipment', 'b'), provider({ nextStep: 'FAIL' }));
  assert.equal(masked.results[3].headline.assessment, 'Matches reviewed outcome');
  assert.equal(complexity(a, b, masked).state, 'Lower bound');
  assert.ok(complexity(a, masked).observations.some(o => o.field === 'nextStep'));
  assert.equal(complexity({ ...b, reference: null }).state, 'Unconfirmed');
  const mispaired = structuredClone(b);
  mispaired.results[2].stages[1].input = {};
  assert.equal(complexity(mispaired).state, 'Unconfirmed');
  assert.equal(complexity({ ...b, status: 'incomplete' }).state, 'Unconfirmed');
});

test('local UI accepts only consented, in-catalog comparisons, persists results and separates review', async t => {
  const adapter = provider();
  const server = createUiServer({ classificationAdapter: adapter, reviewAdapter: adapter });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const html = await (await fetch(origin + '/workshops')).text();
  const session = html.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
  const id = randomUUID();
  t.after(() => rmSync(new URL(id + '.json', runDirectory), { force: true }));
  const post = (overrides = {}, token = session) => fetch(origin + '/api/workshops/run', { method: 'POST',
    headers: { origin, 'Content-Type': 'application/json', 'X-UI-Session': token },
    body: JSON.stringify({ id, confirmLive: true, ...opts('priority', 'a'), reviewProfile: pf3Id, ...overrides }) });
  assert.equal((await post({}, 'wrong')).status, 403);
  assert.equal((await post({ confirmLive: false })).status, 403);
  assert.equal((await post({ replyId: 'ws-blocked-a' })).status, 400);
  assert.equal((await post({ input: {} })).status, 400);
  assert.equal(adapter.calls.length, 0);
  const response = await post();
  assert.equal(response.status, 201);
  const run = await response.json();
  assert.equal(run.results[3].profile.evaluator, workshopAssessment.evaluator);
  assert.equal(run.results[3].verification.status, 'Verified');
  assert.equal(run.results[3].verification.version, 'result-review-v1');
  assert.equal(run.results[3].verification.analysis.status, 'Incomplete');
  assert.equal(adapter.calls.length, 5);
  assert.doesNotMatch(JSON.stringify(adapter.calls[3].input), /"reference"|"initialAssessment"|"expectedDecision"/);
  assert.match(adapter.calls[4].input.instructions, /Workshop scheduling/);
  assert.equal((await post()).status, 409);
  assert.deepEqual(await (await fetch(origin + '/runs/' + id + '.json')).json(), run);
  const menu = await (await fetch(origin + '/api/workshops')).json();
  assert.ok(menu.history.some(r => r.id === id));
});

test('two-slot TP3 starts blind reads together and accounts for both on an unusable first read', async () => {
  const fixture = example('fallback',1);
  for (const usable of [true,false]) {
    const started = [];
    const invoke = async (role,input) => {
      started.push(role);
      return {id:randomUUID(),role,input,usable:usable || role!=='tester',answer:answerFor(input),
        dispatched:1,elapsedMs:10,usage:{total:15},stop:'final-response'};
    };
    invoke.concurrent = true;
    const pending = compareProfiles(fixture,invoke,[pf3Id]);
    assert.deepEqual(started,['tester','independent']);
    const [r] = await pending;
    assert.equal(r.stages.length,2);
    assert.equal(r.cost.standalone.tokens,30);
    assert.equal(Boolean(r.headline.cannotComplete),!usable);
  }
});

test('TP4 arms share two reads, then start the solver and challenger independently', async () => {
  const fixture = example('fallback',1);
  const seen = [];
  const invoke = async (role,input) => {
    seen.push(role);
    const usable = ['tester','independent'].includes(role);
    if (!usable) {
      await new Promise(resolve=>setImmediate(resolve));
      assert.ok(seen.includes('solver') && seen.includes('challenger'));
    }
    return {id:randomUUID(),role,input,usable,answer:usable ? answerFor(input) : null,
      dispatched:1,elapsedMs:10,usage:{total:15},stop:usable?'final-response':'invalid-json'};
  };
  invoke.concurrent = true;
  const rows = await compareProfiles(fixture,invoke,testingProfiles.slice(4,6).map(p=>p.id));
  assert.deepEqual(seen.slice(0,2),['tester','independent']);
  assert.deepEqual(seen.slice(2).sort(),['challenger','solver']);
  assert.deepEqual(rows.map(r=>r.profile.configuration),['TP4a','TP4b']);
  assert.deepEqual(rows[1].stages.map(s=>s.dispatched),[0,0,1]);
});
