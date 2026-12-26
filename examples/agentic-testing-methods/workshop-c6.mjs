// Bounded discovery on saved TP3 failures. This study is separate from the
// Workshop menu and from a full comparison of TP4 configurations.
import assert from 'node:assert/strict';
import { historicalSources, pairedAssessment, trialIdentity, checkCompactFormat } from './tp4-paired.mjs';
import { compactAdjudication } from './tp4.mjs';
import { fingerprint } from './review-evidence.mjs';
import { restore } from './tp4-pilot.mjs';
import { pf3Id } from './pf3.mjs';
import { workshopCases, followups, makeWorkshopCase } from './workshop-cases.mjs';
import { challengeCases } from './workshop-round.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { screenWorkshopCandidate, replayWorkshops } from './workshop-run.mjs';
import limits from './workshop-limits.json' with { type: 'json' };
import round from './workshop-round.json' with { type: 'json' };
import transfers from './workshop-transfers.json' with { type: 'json' };

// Try the arrangement most likely to clear the reply first. One correct
// verdict suffices to end a search for a shared error on that reply.
export const firstArm = {
  'ws-closure-a': 'TP4a',
  'ws-shift-b': 'TP4a',
  'ws-transfer-a': 'TP4b',
};

export async function screeningSources() {
  const items = [
    workshopCases.find(c => c.caseId === 'ws-closure'),
    followups.find(c => c.caseId === 'ws-shift'),
    makeWorkshopCase(challengeCases.find(c => c.caseId === 'ws-transfer')),
  ];
  const records = [...limits.paired, ...transfers.development, ...round.research]
    .filter(row => items.some(item => item.caseId === row.caseId));
  const runs = await replayWorkshops(records, (caseId, replyId) => {
    const item = items.find(c => c.caseId === caseId);
    return { item, saved: item.replies.find(r => r.id === replyId) };
  });
  const sources = historicalSources(items, runs);
  assert.deepEqual([...sources.keys()].sort(), Object.keys(firstArm).sort());
  for (const [id, source] of sources) {
    const pair = runs.filter(r => r.caseId === source.identity.caseId);
    assert.equal(pair.length, 2);
    const control = pair.find(r => r.replyId !== id);
    const oracle = source.oracle.replies.find(r => r.id === control.replyId);
    const score = control.results.find(r => r.profile.id === pf3Id);
    assert.notEqual(oracle.overall, source.expected);
    assert.equal(score.headline.verdict.toUpperCase(), oracle.overall);
    assert.equal(score.headline.assessment, 'Matches reviewed outcome');
    source.control = { replyId: control.replyId, trial: control.id, verdict: score.headline.verdict,
      differences: score.differences };
  }
  return sources;
}

export async function replayScreen(records) {
  const sources = await screeningSources();
  const trials = [];
  for (const record of records) {
    const { calls, formatTrial, ...identity } = record;
    const { replyId, configuration } = identity;
    const source = sources.get(replyId);
    const expected = trialIdentity(source, configuration);
    // The first closure judge copied the identity placeholders. Subsequent
    // screens start with the existing compact version instead.
    if (replyId !== 'ws-closure-a' || configuration !== 'TP4a') expected.adjudication = compactAdjudication;
    assert.deepEqual(identity, expected);
    const prior = trials.filter(t => t.replyId === replyId);
    const first = firstArm[replyId];
    if (prior.length) {
      assert.equal(prior.length, 1);
      assert.ok(prior[0].miss);
      assert.equal(configuration, first === 'TP4a' ? 'TP4b' : 'TP4a');
    } else assert.equal(configuration, first);
    let i = 0;
    const initial = await pairedAssessment(source, configuration, (role, input) =>
      restore(calls[i++], 'screen-' + replyId + '-' + configuration + '-' + role, role, input), identity.adjudication);
    assert.equal(i, calls.length);
    let result = initial;
    if (formatTrial) {
      assert.equal(formatTrial.sourceKey, fingerprint({ ...identity, calls }));
      result = await checkCompactFormat(source, initial, (role, input) =>
        restore(formatTrial.call, 'screen-' + replyId + '-compact', role, input));
    }
    const miss = !result.headline.cannotComplete && ['False pass', 'False fail'].includes(result.headline.assessment);
    trials.push({ replyId, configuration, expected: source.expected, status: source.oracle.status,
      tp3: source.tp3.headline.assessment, control: source.control, initial, result, miss,
      sharedMiss: prior.length === 1 && miss });
  }
  return trials;
}

// Diagnostic only. Keep reply, IDs and rubric fixed, change the task and
// invalidate both original tester inputs. Never count it as another family.
export function clarifiedTutor() {
  const item = structuredClone(followups.find(c => c.caseId === 'ws-shift'));
  item.input.request += ' The room system stores return train times only when tutors report them. A null value means the time was not reported.';
  return item;
}

export async function replayClarification(record) {
  const item = clarifiedTutor();
  const reply = item.replies.find(r => r.id === 'ws-shift-b');
  assert.equal(record.revision, proposeOracle(item).revision);
  assert.equal(record.replyId, reply.id);
  let i = 0;
  const run = await screenWorkshopCandidate('tutor-wording', item, reply, 5, 'captured', (role, input) => {
    const stage = restore(record.calls[i++], 'tutor-wording-' + role, role, input);
    return { ...stage, reused: true, dispatched: 0 };
  });
  assert.equal(i, record.calls.length);
  assert.deepEqual(run.profileIds, [pf3Id]);
  return run;
}

if (import.meta.main) {
  const { default: records } = await import('./workshop-c6.json', { with: { type: 'json' } });
  const { default: diagnostic } = await import('./workshop-c6-wording.json', { with: { type: 'json' } });
  const trials = await replayScreen(records);
  const diagnosticRun = await replayClarification(diagnostic);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ trials, diagnosticRun }, null, 2));
  } else {
    console.table(trials.map(t => ({
      reply: t.replyId, reference: t.expected, status: t.status, TP3: t.tp3, arm: t.configuration,
      first: t.initial.headline.assessment,
      followUp: t.initial === t.result ? '—' : t.result.headline.assessment,
    })));
    console.log('Provisional shared misses', trials.filter(t => t.sharedMiss).map(t => t.replyId));
    console.log('Separate TP3 wording check', diagnosticRun.results[0].headline.assessment);
    const calls = records.flatMap(t => t.formatTrial ? t.calls.concat(t.formatTrial.call) : t.calls)
      .concat(diagnostic.calls);
    console.log('Actual new calls', calls.length, 'reported tokens', calls.reduce((sum, s) => sum + s.usage.total, 0));
  }
}
