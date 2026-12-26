import assert from 'node:assert/strict';
import test from 'node:test';
import { pairedSources, recordedComparisons, runPairedTrial, checkCompactFormat } from './tp4-paired.mjs';
import { scopedAdjudication, compactAdjudication } from './tp4.mjs';
import { workshopMenuCases } from './workshop-cases.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import archive from './tp4-comparisons.json' with { type: 'json' };

test('the four matched comparisons keep both incomplete attempts and their separate follow-ups', async () => {
  const runs = await recordedComparisons();
  const correct = 'Matches reviewed outcome';
  const scores = Object.fromEntries(runs.map(run => {
    const pick = (name, revision = scopedAdjudication) => run.results.find(
      r => r.profile.configuration === name && r.profile.adjudication === revision);
    const first = pick('TP4b');
    const followup = pick('TP4b', compactAdjudication);
    if (followup) {
      assert.equal(first.headline.cannotComplete, true);
      assert.equal(followup.cost.incremental.calls, 1);
      assert.deepEqual(followup.stages.slice(0, 3).map(s => s.answer), first.stages.slice(0, 3).map(s => s.answer));
    }
    return [run.replyId, [pick('TP4a').headline.assessment, first.headline.assessment, followup?.headline.assessment]];
  }));
  assert.deepEqual(scores, {
    'ws-premium-a': [correct, correct, undefined],
    'ws-premium-b': [correct, 'Not established', correct],
    'ws-amended-cap-b': [correct, 'False pass', undefined],
    'ws-rental-a': ['False fail', 'Not established', correct],
  });
  const changed = structuredClone(archive.find(r => r.formatTrial));
  changed.formatTrial.sourceKey += 'x';
  await assert.rejects(recordedComparisons([changed]), /Wrong format trial source/);
});

test('only exact historical TP3 misses are eligible and approval cannot follow edited cases', async () => {
  const sources = await pairedSources();
  for (const id of ['ws-rental-a', 'ws-amended-cap-b', 'ws-premium-a', 'ws-premium-b']) {
    const source = sources.get(id);
    assert.ok(source);
    assert.notEqual(source.tp3.headline.verdict.toUpperCase(), source.expected);
    assert.equal(source.oracle.status, id === 'ws-rental-a' ? 'Provisional' : 'Confirmed');
    const changed = structuredClone(workshopMenuCases.find(item => item.caseId === source.identity.caseId));
    changed.input.request += ' New instruction.';
    assert.equal(proposeOracle(changed).status, 'Provisional');
  }
  let count = 0;
  const adapter = { run: () => { count++; } };
  await assert.rejects(runPairedTrial(adapter, 'ws-amended-cap-a', 'TP4b'), /whole-reply error/);
  await assert.rejects(runPairedTrial(adapter, 'ws-premium-b', 'unknown'), /Unknown arrangement/);
  assert.equal(count, 0);
});

test('replay rejects changes to the source, call order, prompt, reference or cost', async () => {
  for (const edit of [
    r => r.source += '-other', r => r.shared[0].answerKey += 'x', r => r.revision += 'x',
    r => r.referenceKey += 'x', r => r.calls[0].inputKey += 'x', r => r.calls[0].usage.total++,
    r => r.calls.reverse(), r => r.activation = 'other',
  ]) {
    const copy = structuredClone(archive.find(r => r.configuration === 'TP4b'));
    edit(copy);
    await assert.rejects(recordedComparisons([copy]));
  }
});

test('paired comparisons retain blind stage identities and charge only newly executed calls', async () => {
  const runs = await recordedComparisons();
  for (const run of runs) {
    const [tp3, ...variants] = run.results;
    const fresh = [];
    for (const variant of variants) {
      assert.deepEqual(variant.stages.slice(0, 2), tp3.stages.slice(0, 2));
      assert.ok(variant.stages.length <= 4);
      const third = variant.stages[2];
      assert.equal('assessments' in third.input || 'reference' in third.input, false);
      assert.equal('reply' in third.input, variant.profile.configuration === 'TP4b');
      const added = variant.stages.filter(s => !s.reused);
      assert.equal(variant.cost.incremental.calls, added.length);
      fresh.push(...added);
    }
    assert.equal(run.actual.calls, fresh.length);
    assert.equal(run.actual.tokens, fresh.reduce((sum, s) => sum + s.usage.total, 0));
    const paired = variants.filter(v => v.profile.adjudication === scopedAdjudication && v.stages.length === 4);
    if (paired.length === 2) {
      const [a,b] = paired;
      assert.equal(a.stages[3].input.instructions, b.stages[3].input.instructions);
      assert.notEqual(a.stages[3].id, b.stages[3].id);
      assert.notEqual(a.stages[2].id, b.stages[2].id);
    }
  }
});

test('invalid response identity remains unresolved and a format check cannot replace a scored answer', async () => {
  const source = (await pairedSources()).get('ws-rental-a');
  const rental = (await recordedComparisons()).find(r => r.replyId === 'ws-rental-a');
  const invalid = rental.results.find(r => r.profile.configuration === 'TP4b' && r.profile.adjudication === scopedAdjudication);
  assert.equal(invalid.headline.cannotComplete, true);
  assert.equal(invalid.headline.verdict, null);
  assert.equal(invalid.problem, 'adjudicator · incorrect case or reply ID');
  await assert.rejects(checkCompactFormat(source, rental.results[1], assert.fail), /unresolved/);
  const attempt = await checkCompactFormat(source, invalid, (role, input) => {
    assert.equal(role, 'adjudicator');
    assert.deepEqual({ ...input, instructions: invalid.stages[3].input.instructions }, invalid.stages[3].input);
    assert.ok(input.instructions.includes(input.replyId) && input.instructions.includes(input.caseId));
    return { role, input, usable: false, dispatched: 1, stop: 'timeout' };
  });
  assert.equal(attempt.profile.adjudication, compactAdjudication);
  assert.equal(attempt.cost.incremental.calls, 1);
  assert.equal(attempt.headline.cannotComplete, true);
});
