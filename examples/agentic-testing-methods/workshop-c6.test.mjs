import assert from 'node:assert/strict';
import test from 'node:test';
import wording from './workshop-c6-wording.json' with { type: 'json' };
import { screeningSources, replayScreen, replayClarification, firstArm } from './workshop-c6.mjs';
import records from './workshop-c6.json' with { type: 'json' };

test('C6 discovery starts with real TP3 misses and opposite, correctly judged controls', async () => {
  const sources = await screeningSources();
  for (const [replyId, s] of sources) {
    assert.equal(s.oracle.status, 'Provisional');
    assert.notEqual(s.tp3.headline.verdict.toUpperCase(), s.expected);
    assert.notEqual(s.control.verdict.toUpperCase(), s.expected);
    assert.equal(s.tp3.stages.length, 2);
    assert.deepEqual(s.tp3.differences, [replyId === 'ws-shift-b' ? 'nextStep' : 'explanation']);
  }
  // A null time does not establish an exclusion. This counterexample
  // assumes the missing train time is unknown, as in the draft reference.
  const tutor = sources.get('ws-shift-b');
  const options = tutor.fixture.input.records;
  assert.equal(options[0].returnTrain, null);
  assert.equal(options[1].returnTrain, '14:10');
  const possible = options.filter(r => r.end < '14:10' && [null, '14:10'].includes(r.returnTrain));
  assert.deepEqual(possible.map(r => r.id), ['T7', 'T8']);
  assert.notEqual(options[0].end, options[1].end);
  assert.match(tutor.tp3.stages[1].input.instructions, /A missing fact is compatible/);
});

test('each C6 screen shares exactly the original testers, with a distinct adjudication per arm', async () => {
  const sources = await screeningSources();
  const trials = await replayScreen(records);
  assert.deepEqual(new Set(trials.map(t => t.replyId)), new Set(Object.keys(firstArm)));
  for (const { replyId, initial, result } of trials) {
    for (const arm of new Set([initial, result])) {
      assert.deepEqual(arm.stages.slice(0, 2), sources.get(replyId).tp3.stages);
      assert.ok(arm.stages.length <= 4);
      assert.equal(arm.cost.incremental.calls, arm.stages.filter(s => !s.reused).length);
      assert.ok(arm.stages.every(s => !('reference' in s.input || 'expected' in s.input)));
    }
  }
  const closure = trials.find(t => t.replyId === 'ws-closure-a');
  assert.equal(closure.initial.headline.cannotComplete, true);
  assert.match(closure.initial.problem, /incorrect case or reply ID/);
  assert.equal(closure.result.cost.incremental.calls, 1);
  assert.equal(closure.result.headline.assessment, 'Matches reviewed outcome');
  assert.equal(closure.sharedMiss, false);
});

test('replay cannot combine unrelated replies, count duplicate misses or ignore a bad capture', async () => {
  const closure = records.find(r => r.replyId === 'ws-closure-a');
  const tutor = records.find(r => r.replyId === 'ws-shift-b');
  await assert.rejects(replayScreen([closure, closure]));
  await assert.rejects(replayScreen([tutor, tutor]));
  await assert.rejects(replayScreen([{ ...closure, formatTrial: { ...closure.formatTrial, sourceKey: 'wrong' } }]));
  await assert.rejects(replayScreen([{ ...tutor, calls: closure.calls }]));
  await assert.rejects(replayScreen([{ ...tutor, shared: closure.shared }]));
});

test('grant transfer has the same winner with and without Port in all thirteen states', async () => {
  const { fixture } = (await screeningSources()).get('ws-transfer-a');
  const pairs = Object.groupBy(fixture.input.records, r => r.venue);
  for (let transfer = 0; transfer <= 12; transfer++) {
    const prices = { Ash: transfer, Port: 0, Vale: -transfer };
    const ranked = Object.entries(pairs).map(([venue, slots]) => {
      const fee = slots.reduce((total, s) => total + s.fee, prices[venue]);
      return { venue, fee, finish: slots.at(-1).end };
    }).sort((a, b) => a.fee - b.fee || a.finish.localeCompare(b.finish));
    assert.equal(ranked[0].venue, transfer <= 6 ? 'Ash' : 'Vale');
    if (transfer === 6) assert.deepEqual(ranked.map(p => p.fee), [106, 106, 106]);
    assert.deepEqual(ranked.find(p => p.venue !== 'Port'), ranked[0]);
    // The defective control instead removes Vale.
    assert.equal(ranked.find(p => p.venue !== 'Vale').venue === ranked[0].venue, transfer <= 6);
  }
});

test('only two distinct replies have two completed wrong TP4 verdicts', async () => {
  const trials = await replayScreen(records);
  assert.deepEqual(trials.filter(t => t.sharedMiss).map(t => t.replyId).sort(), ['ws-shift-b', 'ws-transfer-a']);
  for (const [id, assessment, field] of [
    ['ws-shift-b', 'False pass', 'nextStep'],
    ['ws-transfer-a', 'False fail', 'explanation'],
  ]) {
    const arms = trials.filter(t => t.replyId === id);
    assert.deepEqual(arms.map(t => t.configuration).sort(), ['TP4a', 'TP4b']);
    for (const { result } of arms) {
      assert.equal(result.headline.assessment, assessment);
      assert.deepEqual(result.errors, [field]);
      const raw = result.stages.at(-1).answer.findings.find(f => f.field === field);
      assert.equal(raw.verdict, result.headline.verdict.toUpperCase());
    }
  }
});

test('when null is explicitly unreported both TP3 testers reject the same question', async () => {
  const original = (await screeningSources()).get('ws-shift-b');
  const run = await replayClarification(wording);
  assert.notEqual(wording.revision, original.oracle.revision);
  assert.deepEqual(run.answer, original.fixture.answer);
  assert.deepEqual(run.request.input.records, original.fixture.input.records);
  assert.deepEqual(run.request.requirements, original.fixture.requirements);
  assert.equal(run.status, 'complete');
  const [tp3] = run.results;
  assert.equal(tp3.headline.assessment, 'Matches reviewed outcome');
  assert.equal(tp3.headline.verdict, 'Fail');
  assert.equal(tp3.stages.length, 2);
  for (const stage of tp3.stages) {
    assert.equal(stage.answer.findings.find(f => f.field === 'nextStep').verdict, 'FAIL');
  }
  await assert.rejects(replayClarification({ ...wording, revision: original.oracle.revision }));
});
