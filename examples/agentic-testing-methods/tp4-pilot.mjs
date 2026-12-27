import { randomUUID } from 'node:crypto';
import { completion } from './blind-spot-workflow.mjs';
import { classificationAssessment } from './classification-assessment.mjs';
import { formatAssessment, formatRevision, perCallLimit, profileOutputLimit, profileTimeoutMs } from './profile-policy.mjs';
import { fingerprint } from './review-evidence.mjs';
import { compareTP4, tp4Profile } from './tp4.mjs';
import { workshopCases, workshopFixture } from './workshop-cases.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { replayWorkshops } from './workshop-run.mjs';
import { pf3Id } from './pf3.mjs';

export const pilotCases = ['ws-premium', 'ws-advance'];
export const pilotSettings = { outputLimit: profileOutputLimit, perCallLimit, timeoutMs: profileTimeoutMs, retries: 0 };
const { configuration, activation } = tp4Profile;
const isCount = n => Number.isSafeInteger(n) && n >= 0;
export const originalContract = 'original';
export const boundedContract = 'bounded-findings-v1';
export const currentContract = 'bounded-findings-v2';
export const extendedTimeoutMs = 300_000;

function checkDeadline(timeoutMs) {
  if (![profileTimeoutMs, extendedTimeoutMs].includes(timeoutMs)) throw new Error('Unsupported TP4 trial timeout.');
}

// Apply one output contract to both comparison arms and to all agents
// returning tester findings. Preserve the original evidence-only solver.
export function pilotFixture(fixture, contract) {
  if (contract === originalContract) return fixture;
  if (![boundedContract, currentContract].includes(contract)) throw new Error('Unexpected tester output contract.');
  const assessment = fixture.assessment ?? classificationAssessment;
  const instructions = assessment.instructions
    + ' Keep the response compact. Each recordIds array is a set. List each cited ID only ONCE per finding, even if used in multiple calculations.'
    + (contract === boundedContract ? ' Use the shortest exact quote and one sentence of at most 30 words per rationale.'
      : ' Only for text fields use a short verbatim excerpt. For an array, number or null the quote MUST be the entire compact JSON value as a string.'
        + ' Include the brackets and ALL elements in order for an array. Use one sentence of at most 30 words per rationale.')
    + ' State the decisive fact or calculation once.'
    + ' Do not repeat or debate a conclusion in the answer. If the evidence cannot settle a check, return UNCERTAIN and name the gap.'
    + ' Finish every finding and close the JSON object.';
  return { ...fixture, assessment: { ...assessment, instructions } };
}

function target(replyId) {
  // Keep report consumers from mutating the catalogue or a later trial.
  const item = structuredClone(workshopCases.find(c => pilotCases.includes(c.caseId) && c.replies.some(r => r.id === replyId)));
  if (!item) throw new Error('Unknown TP4 pilot reply.');
  const reply = item.replies.find(r => r.id === replyId);
  const oracle = proposeOracle(item);
  const expected = oracle.replies.find(r => r.id === replyId);
  if (Object.entries(expected.expected).some(([field, status]) => reply.reference[field]?.status !== status)) {
    throw new Error('Pilot reference conflicts with the draft oracle.');
  }
  return { fixture: workshopFixture(item, reply), oracle, expected };
}

// Admission belongs to the experiment, outside all model conversations.
// Replay rebuilds the exact reply, rubric and input, checks the reference
// fingerprint and validates the source stages. A different reply cannot qualify it.
async function historicalMisses() {
  const misses = new Map();
  for (const run of await replayWorkshops()) {
    if (run.status !== 'complete' || run.subject || !pilotCases.includes(run.caseId)) continue;
    const tp3 = run.results.find(r => r.profile.id === pf3Id);
    if (!tp3 || tp3.headline.cannotComplete || !['False pass', 'False fail'].includes(tp3.headline.assessment)) continue;
    misses.set(run.replyId, { source: run.id, assessment: tp3.headline.assessment, fields: tp3.differences });
  }
  return misses;
}

// Public evidence is an allowlist. Omit account details, wire traces, provider
// identifiers, invalid free text and any internal reasoning.
export function captureCall(stage) {
  const { role, input, formatRevision, usage, elapsedMs, dispatched, stop, usable, answer, reasoningLimitReached } = stage;
  return { role, inputKey: fingerprint(input), formatRevision, dispatched, elapsedMs, usage, stop,
    temperature: stage.settings?.temperature ?? null,
    ...(reasoningLimitReached ? { reasoningLimitReached } : {}), usable, answer: usable ? answer : null };
}

export async function captureTrial(replyId, trial, invoke, contract = currentContract) {
  const { fixture, oracle } = target(replyId);
  const calls = [];
  await compareTP4(pilotFixture(fixture, contract), async (role, input) => {
    const stage = await invoke(role, input);
    calls.push(captureCall(stage));
    return stage;
  });
  return { replyId, trial, configuration, activation, contract, revision: oracle.revision, referenceKey: fingerprint(fixture.reference), calls };
}

export async function runPilot(adapter, replyIds, checkpoint = () => {}, timeoutMs = profileTimeoutMs) {
  checkDeadline(timeoutMs);
  if (typeof adapter?.run !== 'function' || !replyIds.length || new Set(replyIds).size !== replyIds.length) {
    throw new Error('Choose a trusted adapter and distinct prepared replies.');
  }
  replyIds.forEach(target);
  const misses = await historicalMisses();
  for (const id of replyIds) {
    if (!misses.has(id)) throw new Error('TP4 requires a recorded TP3 false pass or false fail on this reply. Replay only for ' + id + '.');
  }
  const archive = { settings: { ...pilotSettings }, trials: [] };
  const width = adapter.managedPendra ? adapter.capacity : 1;
  for (let i = 0; i < replyIds.length; i += width) {
    const rows = await Promise.all(replyIds.slice(i, i + width).map(replyId =>
      captureTrial(replyId, 1, (role, input) =>
        completion(adapter, { id: randomUUID(), role, input, timeoutMs }))));
    for (const row of rows) {
      archive.trials.push({ ...row, timeoutMs });
      await checkpoint(archive);
    }
  }
  return archive;
}

export function restore(saved, id, role, request) {
  const format = ['tester', 'independent', 'reconciler', 'challenger'].includes(role) ? formatRevision : undefined;
  const input = format ? formatAssessment(request) : request;
  if (!saved || saved.role !== role || saved.formatRevision !== format || saved.inputKey !== fingerprint(input)) {
    throw new Error('TP4 pilot call order or input changed.');
  }
  const { usage, elapsedMs, dispatched, stop, usable, answer, reasoningLimitReached, temperature } = saved;
  const complete = dispatched === 1 && stop === 'final-response' && answer !== null
    && typeof answer === 'object' && !Array.isArray(answer);
  if (complete !== usable || (!usable && answer !== null) || ![null, 0, 1].includes(dispatched)
      || typeof stop !== 'string' || !isCount(elapsedMs) || (usable && (!usage || elapsedMs === 0))
      || (usage && (![usage.input, usage.output, usage.total].every(isCount)
        || usage.input + usage.output !== usage.total || (usable && usage.total > perCallLimit)
        || ((usage.reasoning !== undefined || usage.response !== undefined)
          && (![usage.reasoning, usage.response].every(isCount) || usage.reasoning + usage.response !== usage.output))))) {
    throw new Error('Inconsistent TP4 pilot execution record.');
  }
  // Keep historical dispatch counts for the cost ledger. Replay has no adapter.
  return { id, role, input, formatRevision: format, dispatched, elapsedMs, usage, stop, usable, answer, reasoningLimitReached, temperature };
}

export async function replayPilot({ settings, trials }) {
  if (fingerprint(settings) !== fingerprint(pilotSettings)) throw new Error('TP4 pilot settings changed.');
  const misses = await historicalMisses();
  const runs = [];
  const seen = new Set();
  for (const record of trials) {
    const { replyId, trial, revision, referenceKey, calls, contract = originalContract } = record;
    const { timeoutMs = settings.timeoutMs } = record;
    checkDeadline(timeoutMs);
    if (record.configuration !== configuration || record.activation !== activation) {
      throw new Error('Unexpected TP4 arrangement or activation policy.');
    }
    const key = replyId + '-' + trial;
    const { fixture, oracle, expected } = target(replyId);
    if (!isCount(trial) || !trial || seen.has(key) || revision !== oracle.revision || referenceKey !== fingerprint(fixture.reference)) {
      throw new Error('Duplicate trial or changed TP4 pilot reference.');
    }
    seen.add(key);
    let i = 0;
    const comparison = await compareTP4(pilotFixture(fixture, contract), (role, input) => restore(calls[i++], key + '-' + i, role, input));
    if (i !== calls.length) throw new Error('Unused TP4 pilot call.');
    runs.push({ ...comparison, trial, configuration, activation, contract, timeoutMs, caseId: fixture.caseId, title: fixture.title, reply: fixture.answer,
      historicalTP3: misses.get(replyId) ?? null,
      expected: expected.overall, revision, reference: oracle.reason, referenceStatus: oracle.status });
  }
  return { settings, replayCalls: 0, runs };
}

export function pilotRows(report) {
  return report.runs.flatMap(({ replyId, trial, contract, expected, results }) => results.map((r, i) => ({
    replyId, trial, contract, expected, profile: ['TP3', 'TP3 revision', configuration][i],
    verdict: r.headline.cannotComplete ? 'Unresolved' : r.headline.verdict,
    assessment: r.headline.cannotComplete ? 'Not established' : r.headline.assessment,
    errors: r.problem ?? r.errors.join(', '), ...r.cost.standalone,
    tokensVsTP3: r.change?.tokens ?? null, timeVsTP3: r.change?.time ?? null,
  })));
}
