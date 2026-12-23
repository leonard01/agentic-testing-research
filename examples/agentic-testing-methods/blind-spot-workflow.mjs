import { randomUUID } from 'node:crypto';
import { blindSpotCases } from './decision-blind-spot-fixtures.mjs';
import { blindSpotInput } from './decision-blind-spot-runner.mjs';
import { scoreBlindSpotReply } from './decision-blind-spots.mjs';
import { evaluateSavedReply, makeTestingRequest, profileId } from './testing-profile.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';
import { replayTestingProfile } from './testing-profile-replay.mjs';
import { perCallLimit, stopForUsage } from './ui-runner.mjs';

const profiles = [
  { id: 'decision-only', label: 'Decision only', description: 'Check the decision label.', completions: 1 },
  { id: profileId, label: 'One testing agent with deterministic checks',
    description: 'Check the label and assess the reply against the case requirements.', completions: 2 },
];

export function blindSpotMenu(adapter) {
  const { replies, diagnostics, knownBlindSpots } = replayTestingProfile();
  const cases = new Map(savedReplies.map(({ caseId, title, input }) => [caseId, {
    id: caseId, title, request: input.request, replies: [],
  }]));
  for (const reply of [...replies, ...diagnostics]) {
    const item = cases.get(reply.caseId);
    item.replies.push({ id: reply.id, label: reply.split === 'diagnostic' ? 'Diagnostic · ' + reply.title
      : reply.id.replaceAll('-', ' ') });
  }
  const decisionExamples = blindSpotCases.filter(({ blindSpot }) => blindSpot).map(({ id, title, blindSpot }) => ({
    caseId: id, profileId: 'decision-only', replyId: blindSpot.exampleId, title, explanation: blindSpot.explanation,
  }));
  return { cases: [...cases.values()], profiles, knownBlindSpots: [...knownBlindSpots, ...decisionExamples],
    liveEnabled: typeof adapter?.run === 'function',
    perCallLimit, retries: 0 };
}

async function completion(adapter, { id, role, input, outputLimit }) {
  const stage = { id, role, input, dispatched: null, answer: null, outputText: null, usage: null };
  let execution;
  try {
    execution = await adapter.run({ side: 'run', input }, {
      id, experiment: `at-005-${role}`, retries: 0, maxCompletions: 1, outputLimit, signal: AbortSignal.timeout(50_000),
    });
  } catch {
    return { ...stage, stop: 'adapter-error', error: 'The live adapter did not return a result for this step.' };
  }
  if (!Array.isArray(execution?.entries) || execution.entries.length > 1 || ![0, 1].includes(execution.dispatched)) {
    return { ...stage, stop: 'invalid-adapter-result', error: 'The live adapter returned an invalid result.' };
  }
  const entry = execution.entries[0];
  const usage = entry?.usage;
  const counts = Object.fromEntries(['input', 'output', 'total'].map((key) =>
    [key, Number.isSafeInteger(usage?.[key]) && usage[key] >= 0 ? usage[key] : null]));
  const error = execution.error ?? (execution.dispatched === 1 && entry?.stop === 'final-response'
    ? stopForUsage(counts) : null);
  const answer = entry?.answer;
  return { ...stage, dispatched: execution.dispatched, answer: answer ?? null, outputText: entry?.outputText ?? null,
    usage: usage ?? null, stop: error ? 'stopped' : entry?.stop ?? 'not-started', error,
    usable: execution.dispatched === 1 && !error && entry?.stop === 'final-response'
      && answer !== null && typeof answer === 'object' && !Array.isArray(answer) };
}

export async function runBlindSpotWorkflow(id, { caseId, replyId, profileId: selectedProfile, mode }, adapter) {
  const source = savedReplies.find((item) => item.caseId === caseId);
  const profile = profiles.find((item) => item.id === selectedProfile);
  if (!source || !profile) throw new Error('Choose a case and a testing profile');
  const result = { schema: 'at-005-case-run@1', id, caseId, mode, profile, perCallLimit, retries: 0, stages: [] };

  if (mode === 'saved') {
    const { replies, diagnostics, knownBlindSpots } = replayTestingProfile();
    const reply = [...replies, ...diagnostics].find((item) => item.caseId === caseId && item.id === replyId);
    if (!reply) throw new Error('Choose a saved reply for the selected case');
    return { ...result, status: 'complete', replyId, title: reply.title, input: reply.request.task, answer: reply.request.reply,
      baseline: reply.baseline, checks: reply.checks.map(({ methods, finding, ...check }) => profile.id === profileId
        ? { ...check, methods, finding }
        : { ...check, methods: { decisionOnly: methods.decisionOnly } }),
      knownBlindSpot: knownBlindSpots.find((item) => item.replyId === replyId) ?? null };
  }

  if (mode !== 'live' || replyId !== undefined) throw new Error('Invalid live case selection');
  if (typeof adapter?.run !== 'function') throw new Error('The live adapter is not configured');
  const input = blindSpotInput(source);
  const subject = await completion(adapter, { id, role: 'subject', input, outputLimit: 512 });
  result.stages.push(subject);
  const fixture = { ...source, id, input, answer: subject.usable ? subject.answer : null,
    reference: null, split: 'fresh' };
  let assessment = null;
  if (subject.usable && profile.id === profileId) {
    const tester = await completion(adapter, { id: randomUUID(), role: 'tester', input: makeTestingRequest(fixture), outputLimit: 1024 });
    result.stages.push(tester);
    assessment = evaluateSavedReply(fixture, tester.usable ? tester.answer : null);
  }
  const stopped = !subject.usable || (assessment && !result.stages[1].usable);
  return { ...result, status: stopped ? 'stopped' : 'complete', title: source.title, input, answer: subject.answer,
    baseline: subject.usable ? scoreBlindSpotReply(fixture, fixture.answer) : null, checks: assessment?.checks ?? null };
}
