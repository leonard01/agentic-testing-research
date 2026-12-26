import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';
import { completion } from './blind-spot-workflow.mjs';
import { pf3Id, pf3Cost } from './pf3.mjs';
import { elapsedTotal, percentChange } from './profile-timing.mjs';
import originals from './tp4-workshop-c5.json' with { type: 'json' };
import rechecks from './tp4-workshop-rechecks.json' with { type: 'json' };
import insurance from './tp4-reruns.json' with { type: 'json' };
import archive from './tp4-comparisons.json' with { type: 'json' };
import { fingerprint } from './review-evidence.mjs';
import { matchesAssessment } from './profile-policy.mjs';
import { workshopMenuCases, workshopFixture } from './workshop-cases.mjs';
import { replayWorkshops, pilotCaptures } from './workshop-run.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { runTP4, runTP4b, rejudgeTP4, originalAdjudication, scopedAdjudication, compactAdjudication } from './tp4.mjs';
import { captureCall, extendedTimeoutMs, pilotSettings, originalContract, restore } from './tp4-pilot.mjs';

export async function pairedSources() {
  const runs = [...await replayWorkshops(), ...await pilotCaptures()];
  return historicalSources(workshopMenuCases, runs);
}

// Research-only pairs can use the same admission checks without joining the menu.
export function historicalSources(items, runs) {
  const sources = new Map();
  for (const item of items) {
    const oracle = proposeOracle(item);
    for (const reply of item.replies) {
      const run = runs.find(r => r.caseId === item.caseId && r.replyId === reply.id && r.status === 'complete' && !r.subject
        && r.results.some(x => x.profile.id === pf3Id && ['False pass','False fail'].includes(x.headline.assessment)));
      if (!run) continue;
      const fixture = workshopFixture(item, reply);
      const tp3 = run.results.find(x => x.profile.id === pf3Id);
      const expected = oracle.replies.find(r => r.id === reply.id);
      if (Object.entries(expected.expected).some(([field, status]) => fixture.reference[field].status !== status)
          || expected.overall === tp3.headline.verdict.toUpperCase()) throw new Error('Inconsistent TP3 source.');
      const identity = { caseId: item.caseId, replyId: reply.id, source: run.id, revision: oracle.revision,
        referenceKey: fingerprint(fixture.reference), contract: originalContract,
        shared: tp3.stages.slice(0, 2).map(s => ({ role: s.role, inputKey: fingerprint(s.input), answerKey: fingerprint(s.answer) })) };
      sources.set(reply.id, { fixture, tp3, identity, oracle, expected: expected.overall });
    }
  }
  return sources;
}

export function trialIdentity(source, configuration) {
  if (!source) throw new Error('A saved TP3 whole-reply error is required.');
  return { ...source.identity, configuration, activation: 'always', adjudication: scopedAdjudication,
    settings: { ...pilotSettings, timeoutMs: extendedTimeoutMs } };
}

export async function pairedAssessment(source, configuration, invoke, adjudication = scopedAdjudication) {
  const execute = configuration === 'TP4b' ? runTP4b : configuration === 'TP4a' ? runTP4 : null;
  if (!execute || !source) throw new Error('Unknown arrangement or missing TP3 failure.');
  return execute(source.fixture, (role, input) => {
    if (role === 'tester' || role === 'independent') {
      const stage = source.tp3.stages.find(s => s.role === role);
      if (!stage?.usable || !stage.reused || !matchesAssessment(stage, input)) throw new Error('Paired tester input changed.');
      return stage;
    }
    return invoke(role, input);
  }, adjudication);
}

// Opt-in single-reply experiment. Each arm owns its third role and adjudication.
// Original and revised trials remain separate from fresh captures.
export async function runPairedTrial(adapter, replyId, configuration, checkpoint = () => {}) {
  const source = (await pairedSources()).get(replyId);
  const record = { ...trialIdentity(source, configuration), calls: [] };
  const result = await pairedAssessment(source, configuration, async (role, input) => {
    const stage = await completion(adapter, { id: randomUUID(), role, input, timeoutMs: record.settings.timeoutMs });
    record.calls.push(captureCall(stage));
    await checkpoint(structuredClone(record));
    return stage;
  });
  return { record, result, expected: source.expected, referenceStatus: source.oracle.status };
}

// Original and revised TP4a runs on the two discovery cases keep their
// own stage identities. An earlier wrong verdict remains visible.
async function replayRevision(source, row) {
  const { trial, observed, calls, ...info } = row;
  const { adjudication, ...identity } = trialIdentity(source, 'TP4a');
  if (!isDeepStrictEqual(info, identity)) throw new Error('Changed TP4a discovery source.');
  const prior = await replayCalls(source, row, originalAdjudication);
  const rerun = rechecks.find(r => r.replyId === row.replyId);
  if (rerun?.sourceKey !== fingerprint(row) || rerun.adjudication !== adjudication) {
    throw new Error('Changed TP4a revision source.');
  }
  const updated = await rejudgeTP4(source.fixture, prior, (role, input) =>
    restore(rerun.call, row.replyId + '-recheck', role, input));
  return [prior, updated];
}

async function replayCalls(source, row, adjudication) {
  let i = 0;
  const id = row.replyId + '-' + row.configuration;
  const result = await pairedAssessment(source, row.configuration, (role, input) => {
    if (role === 'solver' && row.solverSource) {
      const original = insurance.trials.find(t => t.trial === row.solverSource.trial && t.replyId === row.replyId);
      const saved = original?.calls.find(c => c.role === role);
      if (original?.revision !== row.revision || !saved || fingerprint(saved) !== row.solverSource.key) {
        throw new Error('Changed insurance solver source.');
      }
      return { ...restore(saved, id + '-solver', role, input), reused: true, dispatched: 0 };
    }
    return restore(row.calls[i++], id + '-' + role, role, input);
  }, adjudication);
  if (i !== row.calls.length) throw new Error('Unused TP4 call.');
  return result;
}

// A format-only follow-up has its own trial and never edits an invalid answer.
// Require a recorded format error before reusing the first three stages.
export async function checkCompactFormat(source, previous, invoke) {
  if (!previous.headline.cannotComplete || !['adjudicator · incorrect case or reply ID', 'adjudicator · length'].includes(previous.problem)) {
    throw new Error('Expected an unresolved adjudicator format error.');
  }
  return pairedAssessment(source, previous.profile.configuration, (role, input) => {
    if (role === 'adjudicator') return invoke(role, input);
    const third = previous.stages[2];
    if (role !== third.role || !matchesAssessment(third, input)) throw new Error('Changed third stage.');
    return { ...third, reused: true, dispatched: 0 };
  }, compactAdjudication);
}

export async function recordedComparisons(records = archive) {
  const sources = await pairedSources();
  const groups = new Map();
  function add(source, result) {
    const { replyId } = source.identity;
    const rows = groups.get(replyId) ?? [];
    if (rows.some(r => r.profile.id === result.profile.id && r.profile.adjudication === result.profile.adjudication)) {
      throw new Error('Duplicate TP4 arrangement and revision.');
    }
    rows.push(result);
    groups.set(replyId, rows);
  }
  for (const row of originals) {
    const source = sources.get(row.replyId);
    for (const result of await replayRevision(source, row)) add(source, result);
  }
  for (const row of records) {
    const source = sources.get(row.replyId);
    const { calls, solverSource, formatTrial, ...info } = row;
    if (!isDeepStrictEqual(info, trialIdentity(source, row.configuration))) throw new Error('Changed TP4 comparison source.');
    const result = await replayCalls(source, row, row.adjudication);
    add(source, result);
    if (formatTrial) {
      if (formatTrial.sourceKey !== fingerprint(solverSource ? { ...info, solverSource, calls } : { ...info, calls })) throw new Error('Wrong format trial source.');
      add(source, await checkCompactFormat(source, result, (role, input) =>
        restore(formatTrial.call, row.replyId + '-explicit-ids', role, input)));
    }
  }
  return [...groups].map(([replyId, rows]) => {
    const { fixture, tp3, identity, oracle, expected } = sources.get(replyId);
    const results = [{ ...tp3, errors: tp3.differences }, ...rows];
    const actual = pf3Cost(rows.flatMap(r => r.stages.filter(s => !s.reused))).standalone;
    for (const r of rows) {
      const paired = !r.headline.cannotComplete;
      r.change = { tokens: paired ? percentChange(r.cost.standalone.tokens, tp3.cost.standalone.tokens) : null,
        time: paired ? percentChange(elapsedTotal(r.stages), elapsedTotal(tp3.stages)) : null };
    }
    return { ...identity, results, actual, historicalTP3: { ...tp3.headline, source: identity.source },
      title: fixture.title, reply: fixture.answer, reference: oracle.reason, referenceStatus: oracle.status,
      expected, trial: 'Paired', timeoutMs: extendedTimeoutMs };
  });
}
