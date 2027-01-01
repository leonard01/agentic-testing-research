import { pf3Id, pf3Profile, runPF3, assessPF3, pf3Cost } from './pf3.mjs';
import { randomUUID } from 'node:crypto';
import { blindSpotCases } from './decision-blind-spot-fixtures.mjs';
import { blindSpotInput } from './decision-blind-spot-runner.mjs';
import { scoreBlindSpotReply } from './decision-blind-spots.mjs';
import { evaluateSavedReply, evaluatorV1, evaluatorV3, makeTestingRequest, profileId } from './testing-profile.mjs';
import { comparisonAdditions, savedReplies, suiteVersion } from './testing-profile-fixtures.mjs';
import { orderNumberDiagnosticFixture, replayTestingProfile } from './testing-profile-replay.mjs';
import { assessTesterReview, makeReviewerRequest, testerReviewerId } from './tester-reviewer.mjs';
import { assessTestVerdict, caseReplyReferenceStatus } from './blind-spot-verdict.mjs';
import { perCallLimit, profileOutputLimit, profileTimeoutMs, formatAssessment, formatRevision } from './profile-policy.mjs';
import { usageBreakdown, warningThreshold } from './profile-usage.mjs';
import { stopForUsage } from './ui-runner.mjs';

const profiles = [
  { id: 'decision-only', label: 'TP0 · Decision only', description: 'Check the decision label.', completions: 1 },
  { id: profileId, label: 'TP1 · One tester', evaluator: evaluatorV3,
    description: 'Check the label and assess the reply against the case requirements.', completions: 2 },
  { id: testerReviewerId, label: 'TP2 · Tester and reviewer', evaluator: evaluatorV3,
    description: 'A second testing agent reviews each finding before the same deterministic checks run.', completions: 3 },
  { ...pf3Profile, completions: 4,
    description: 'Two independent testers and one optional reconciliation. For a saved reply, first run TP3 under Request results.' },
];
const complexityLevels = [
  { id: 1, description: 'Baseline cases with no observed verification failure in the current profiles.' },
  { id: 2, description: 'Cases that expose a gap in TP0. TP1 can assess the reply requirements that TP0 leaves unchecked.' },
  { id: 3, description: 'Cases where TP1 gives a wrong verdict. The scripted refund example shows TP2 correcting it.' },
  { id: 4, description: 'All three current profiles give a wrong verdict on the same saved reply.' },
];
const casesWithReplies = [...savedReplies, ...comparisonAdditions];
export const liveAgent = { id: 'live-classifier-v1', label: 'Live requests', version: 'v1' };

export function requestSnapshot(fixture, agent, input = fixture.input) {
  const { caseId, title, requirements, expectedDecision } = fixture;
  const kinds = requirements.map(({ behaviour }) => ({
    clarification: 'clarification', 'approval-uncertainty': 'approval wording', 'delivery-evidence': 'evidence',
    'record-conflict': 'evidence', 'message-consistency': 'customer message',
  }[behaviour]));
  const responseType = kinds.length ? 'Decision + ' + kinds.join(' + ') : 'Decision only';
  return { caseId, title, agent, fixtureVersion: suiteVersion, responseType,
    fields: ['decision', ...requirements.map(({ field }) => field)], input, requirements, expectedDecision };
}

function summarizeReplayHistory(replies, referenceDecisions, profile) {
  const labelOnly = profile.id === 'decision-only';
  const verified = replies.flatMap((reply) => {
    const checks = reply.checks.map(({ methods, reference }) => ({
      verdict: labelOnly ? methods.decisionOnly : methods.withChecks, reference,
    }));
    const { assessment, referenceStatus } = assessTestVerdict(
      reply.baseline, checks, referenceDecisions.get(reply.id), labelOnly, true);
    return referenceStatus ? [{ id: reply.id, assessment }] : [];
  });
  return summarizeHistory(verified, labelOnly ? 'Deterministic replay' : 'Scripted replay');
}

function summarizeHistory(verified, source) {
  const count = (assessment) => verified.filter((item) => item.assessment === assessment).length;
  const example = verified.find(({ assessment }) => assessment === 'False pass' || assessment === 'False fail') ?? verified[0];
  return {
    matches: count('Matches reviewed outcome'),
    falsePasses: count('False pass'),
    falseFails: count('False fail'),
    unresolved: count('Not established'),
    total: verified.length,
    exampleId: example?.id ?? null,
    ...(example?.attemptId ? { attemptId: example.attemptId } : {}),
    source,
  };
}

function caseComplexityLevel(history, replyCount) {
  const decision = history['decision-only'];
  const tester = history[profileId];
  if (tester && (tester.falsePasses || tester.falseFails)) return 3;
  if ((decision.falsePasses || decision.falseFails) && tester?.matches === replyCount) return 2;
  return decision.matches === replyCount && replyCount > 0 ? 1 : null;
}

export function blindSpotMenu(adapter, liveObservations = [], pairEvidence = { patterns: [], repeated: [] }) {
  const { replies, diagnostics, extensions } = replayTestingProfile(evaluatorV3);
  const historical = replayTestingProfile(evaluatorV1);
  const historicalReplies = [...historical.replies, ...historical.diagnostics, ...historical.extensions];
  const cases = new Map(casesWithReplies.map(({ caseId, title, input, requirements }) => [caseId, {
    id: caseId, title, request: input.request, replies: [],
    hasRequirements: requirements.length > 0,
  }]));
  const replayReplies = [...replies, ...diagnostics, ...extensions];
  const referenceDecisions = new Map(casesWithReplies.map(({ id, reference }) => [id, reference.decision]));
  for (const reply of replayReplies) {
    const item = cases.get(reply.caseId);
    item.replies.push({ id: reply.id, label: reply.split === 'diagnostic' ? 'Diagnostic · ' + reply.title
      : reply.id.replaceAll('-', ' '),
    referenceStatus: caseReplyReferenceStatus(reply.baseline, reply.checks, referenceDecisions.get(reply.id)) });
  }
  const decisionExamples = blindSpotCases.filter(({ blindSpot }) => blindSpot).map(({ id, title, blindSpot }) => ({
    caseId: id, profileId: 'decision-only', replyId: blindSpot.exampleId, title, explanation: blindSpot.explanation,
  }));
  for (const reply of replayReplies) {
    if (reply.baseline.decision.status !== 'PASS' || decisionExamples.some(({ caseId }) => caseId === reply.caseId)) continue;
    const missed = reply.checks.find(({ reference, methods }) =>
      reference?.status === 'FAIL' && methods.decisionOnly.status === 'UNCHECKED');
    if (missed) decisionExamples.push({ caseId: reply.caseId, profileId: 'decision-only', replyId: reply.id,
      title: reply.title, explanation: missed.reference.reason + ' The decision-only profile leaves this requirement unchecked.' });
  }
  const examples = decisionExamples;
  for (const item of cases.values()) {
    item.knownBlindSpot = examples.find(({ caseId }) => caseId === item.id)?.explanation ?? null;
    const caseReplies = replayReplies.filter(({ caseId }) => caseId === item.id);
    item.profileHistory = Object.fromEntries(profiles.filter(({ id }) => id !== testerReviewerId && id !== pf3Id
      && (id === 'decision-only' || item.hasRequirements))
      .map((profile) => [profile.id, summarizeReplayHistory(caseReplies, referenceDecisions, profile)]));
    const historicalTester = item.hasRequirements ? summarizeReplayHistory(
      historicalReplies.filter(({ caseId, split }) => caseId === item.id && split !== 'level-3-demo'),
      referenceDecisions, profiles[1]) : null;
    const newResearchCase = casesWithReplies.find(({ caseId }) => caseId === item.id)?.split === 'at-008';
    item.complexityLevel = newResearchCase ? null
      : caseComplexityLevel({ ...item.profileHistory, [profileId]: historicalTester },
        caseReplies.filter(({ split }) => split !== 'level-3-demo').length);
    const observations = liveObservations.filter(({ caseId }) => caseId === item.id);
    item.profileRechecks = Object.fromEntries(profiles.map(({ id }) =>
      [id, observations.filter(({ profileId, assessment }) => profileId === id && assessment === 'Recheck needed')]));
    item.profileLiveHistory = Object.fromEntries(profiles.flatMap(({ id }) => {
      const rows = observations.filter(({ profileId, assessment }) => profileId === id && assessment !== 'Recheck needed')
        .map(({ replyId, assessment, attemptId }) => ({ id: replyId, assessment, attemptId }));
      if (!rows.length) return [];
      const summary = summarizeHistory(rows, 'Recorded live verdicts');
      const example = casesWithReplies.find(({ id }) => id === summary.exampleId)?.answer;
      return [[id, { ...summary, exampleText: example?.question ?? example?.reply ?? null }]];
    }));
    const wrong = (assessment) => ['False pass', 'False fail'].includes(assessment);
    item.verificationIssues = Object.fromEntries(profiles.map(({ id }) => [id, observations.filter(
      ({ profileId: tested, assessment }) => tested === id && wrong(assessment))]));
    for (const reply of caseReplies) {
      const { assessment } = assessTestVerdict(reply.baseline, reply.checks.map(({ reference }) => ({ reference })),
        referenceDecisions.get(reply.id), true, true);
      if (wrong(assessment)) item.verificationIssues['decision-only']
        .push({ replyId: reply.id, assessment, source: 'saved-reply' });
    }
    const reviewerMatches = observations.filter(({ profileId: tested, assessment }) => tested === testerReviewerId
      && assessment === 'Matches reviewed outcome');
    const reviewed = new Set(reviewerMatches.map(({ replyId }) => replyId));
    const testerMatched = new Set(observations.filter(({ profileId: tested, assessment }) => tested === profileId
      && assessment === 'Matches reviewed outcome').map(({ replyId }) => replyId));
    const harder = pairEvidence.repeated.filter(({ caseId }) => caseId === item.id).map(({ replyId }) => replyId);
    item.livePatterns = pairEvidence.patterns.filter(({ caseId }) => caseId === item.id);
    const testerIssues = item.livePatterns.filter(({ pattern }) => ['Shared error', 'Corrected error', 'PF1 error'].includes(pattern));
    item.verificationIssues[profileId].push(...testerIssues.map((issue) => ({ ...issue, assessment: issue.initialDirection ?? issue.direction })));
    item.verificationIssues[testerReviewerId].push(...item.livePatterns.filter(({ pattern }) => ['Shared error', 'Introduced error'].includes(pattern))
      .map((issue) => ({ ...issue, assessment: issue.direction })));
    const easier = item.verificationIssues['decision-only'].filter(
      ({ replyId }) => reviewed.has(replyId) && testerMatched.has(replyId));
    const hasIssues = Object.values(item.verificationIssues).some((issues) => issues.length > 0);
    const allWrong = item.livePatterns.filter(({ bothWrong, replyId }) => bothWrong
      && item.verificationIssues['decision-only'].some((issue) => issue.replyId === replyId));
    const demo = caseReplies.find(({ split }) => split === 'level-3-demo');
    item.comparisonSource = demo && !testerIssues.length && !harder.length ? 'Scripted example' : null;
    item.comparisonLevel = allWrong.length ? 4 : harder.length || testerIssues.length || demo ? 3
      : !item.hasRequirements || newResearchCase ? null : hasIssues ? 2 : 1;
    item.comparisonReplies = [...new Set([...allWrong.map(({ replyId }) => replyId), ...harder, ...testerIssues.map(({ replyId }) => replyId),
      ...(demo ? [demo.id] : []), ...easier.map(({ replyId }) => replyId)])];
  }
  return { cases: [...cases.values()], profiles, complexityLevels, knownBlindSpots: examples, pairEvidence,
    liveEnabled: typeof adapter?.run === 'function',
    perCallLimit, retries: 0 };
}

export async function completion(adapter, { id, role, input, outputLimit = profileOutputLimit, tokenLimit = perCallLimit, timeoutMs = profileTimeoutMs }) {
  const assessment = ['tester', 'tester-b', 'reviewer', 'independent', 'challenger', 'reconciler', 'result-reviewer'].includes(role)
    && Array.isArray(input.requirements);
  if (assessment) input = formatAssessment(input);
  const stage = { id, role, input, ...(assessment ? { formatRevision } : {}), dispatched: null, answer: null, outputText: null, usage: null };
  let execution;
  const started = performance.now();
  try {
    const preview = adapter.preview?.(input, outputLimit);
    if (preview?.model) stage.settings = { model: preview.model, temperature: preview.temperature ?? null,
      ...(assessment ? { formatRevision } : {}), outputLimit: preview.max_tokens ?? outputLimit, perCallLimit: tokenLimit, retries: 0 };
  } catch {
    // A missing settings snapshot limits comparisons. The adapter can still run the test.
  }
  try {
    execution = await adapter.run({ side: 'run', input }, {
      id, experiment: role === 'subject' ? 'at-005-subject' : 'at-005-tester',
      retries: 0, maxCompletions: 1, outputLimit, tokenLimit, timeoutMs, ...(adapter.managedPendra ? { role } : { signal: AbortSignal.timeout(timeoutMs) }),
    });
  } catch {
    return { ...stage, elapsedMs: Math.round(performance.now() - started), stop: 'adapter-error',
      error: 'The live adapter did not return a result for this step.' };
  }
  if (!Array.isArray(execution?.entries) || execution.entries.length > 1 || ![0, 1].includes(execution.dispatched)) {
    return { ...stage, elapsedMs: Math.round(performance.now() - started), stop: 'invalid-adapter-result',
      error: 'The live adapter returned an invalid result.' };
  }
  if (adapter.managedPendra) {
    stage.queueMs = execution.queueMs;
    stage.attemptId = execution.attemptId;
    if (execution.outcomeUnknown) stage.outcomeUnknown = true;
  }
  const entry = execution.entries[0];
  const usage = usageBreakdown(entry?.usage);
  const counts = Object.fromEntries(['input', 'output', 'total'].map((key) =>
    [key, Number.isSafeInteger(usage?.[key]) && usage[key] >= 0 ? usage[key] : null]));
  const error = execution.error ?? (execution.dispatched === 1 && entry?.stop === 'final-response'
    ? stopForUsage(counts, tokenLimit) : null);
  const answer = entry?.answer;
  return { ...stage, elapsedMs: Math.max(0, Math.round(performance.now() - started) - (stage.queueMs ?? 0)), dispatched: execution.dispatched,
    answer: answer ?? null, outputText: entry?.outputText ?? null,
    ...(entry?.stop === 'provider-error' ? { transportStop: entry.stop } : {}),
    ...(Number.isInteger(entry?.httpStatus) ? { httpStatus: entry.httpStatus } : {}),
    ...(entry?.noticeCode === 'reasoning_budget_reached' ? { reasoningLimitReached: true } : {}),
    ...(counts.total >= warningThreshold ? { usageWarning: true } : {}),
    usage: usage ?? null, stop: entry?.stop === 'timeout' ? 'timeout' : error ? 'stopped' : entry?.stop ?? 'not-started', error,
    usable: execution.dispatched === 1 && !error && entry?.stop === 'final-response'
      && answer !== null && typeof answer === 'object' && !Array.isArray(answer) };
}

export async function runBlindSpotWorkflow(id, { caseId, replyId, profileId: selectedProfile, mode }, adapter, savedComparison, subjectAdapter) {
  const source = casesWithReplies.find((item) => item.caseId === caseId);
  const profile = profiles.find((item) => item.id === selectedProfile);
  if (!source || !profile) throw new Error('Choose a case and a testing profile');
  if (source.requirements.length === 0 && (profile.id === testerReviewerId || profile.id === pf3Id || (mode === 'live' && profile.id !== 'decision-only'))) {
    throw new Error('This case has only a decision label to assess.');
  }
  const result = { schema: 'at-005-case-run@1', id, caseId, mode, profile, perCallLimit, retries: 0, stages: [] };

  if (mode === 'saved') {
    const { replies, diagnostics, extensions } = replayTestingProfile(evaluatorV3);
    const reply = [...replies, ...diagnostics, ...extensions].find((item) => item.caseId === caseId && item.id === replyId);
    if (!reply) throw new Error('Choose a saved reply for the selected case');
    const savedFixture = casesWithReplies.find(({ id }) => id === replyId);
    const liveReplay = savedComparison?.stages?.some(({ stop }) => stop === 'final-response');
    if (profile.id === pf3Id && !savedComparison?.checks) {
      throw new Error('No saved TP3 assessment for this reply. Run TP1 and TP3 in Request results first.');
    }
    let checks = savedComparison?.checks ?? reply.checks;
    if (profile.id === testerReviewerId && !savedComparison?.checks) {
      const fixture = savedFixture ?? orderNumberDiagnosticFixture();
      const scripted = { usable: true, answer: reply.response };
      checks = assessTesterReview(fixture, scripted, scripted, evaluatorV3).checks;
    }
    return { ...result, ...(liveReplay ? { capturedLive: true, stages: savedComparison.stages } : {}),
      status: 'complete', replyId, title: reply.title, input: reply.request.task, answer: reply.request.reply,
      referenceDecision: savedFixture?.reference.decision ?? null,
      baseline: reply.baseline, checks: checks.map(({ methods, finding, ...check }) => profile.id !== 'decision-only'
        ? { ...check, methods, finding }
        : { ...check, methods: { decisionOnly: methods.decisionOnly } }),
      knownBlindSpot: blindSpotMenu(adapter).knownBlindSpots.find((item) =>
        item.replyId === replyId && item.profileId === profile.id) ?? null };
  }

  if (mode !== 'live' || replyId !== undefined) throw new Error('Invalid live case selection');
  if (typeof adapter?.run !== 'function') throw new Error('The live adapter is not configured');
  const input = blindSpotInput(source);
  // Pick the backend before preview() records the model. Tester and review calls stay on adapter.
  let receipt;
  try {
    receipt = await subjectAdapter?.beginSubject?.(id);
  } catch {
    throw new Error('Could not claim the subject run. Check its history before starting another.');
  }
  const subject = await completion(subjectAdapter ?? adapter, { id, role: 'subject', input, outputLimit: 512 });
  if (receipt) {
    subject.historyId = receipt.id;
    try {
      const uncertain = Boolean(subject.outcomeUnknown)
        || ['adapter-error', 'invalid-adapter-result', 'timeout'].includes(subject.stop);
      await receipt.settle({ usable: subject.usable, uncertain, usage: subject.usage, elapsedMs: subject.elapsedMs });
    } catch {
      // The provider may already have answered. Keep the original evidence for review.
      result.saveWarning = 'Subject history could not be confirmed. Check the existing run before retrying.';
    }
  }
  result.stages.push(subject);
  const fixture = { ...source, id, input, answer: subject.usable ? subject.answer : null,
    reference: null, split: 'fresh' };
  let assessment = null;
  if (subject.usable && profile.id !== 'decision-only') {
    const tester = await completion(adapter, { id: randomUUID(), role: 'tester', input: makeTestingRequest(fixture) });
    result.stages.push(tester);
    if (profile.id === pf3Id) {
      const stages = await runPF3(fixture, tester, (role, request) =>
        completion(adapter, { id: randomUUID(), role, input: request }));
      result.stages.push(...stages.slice(1));
      result.cost = pf3Cost(stages);
      assessment = assessPF3(fixture, stages);
    } else if (profile.id === testerReviewerId) {
      const reviewer = tester.usable ? await completion(adapter, { id: randomUUID(), role: 'reviewer',
        input: makeReviewerRequest(fixture, tester.answer) }) : null;
      if (reviewer) result.stages.push(reviewer);
      assessment = assessTesterReview(fixture, tester, reviewer, evaluatorV3);
    } else {
      assessment = evaluateSavedReply(fixture, tester.usable ? tester.answer : null, {}, evaluatorV3);
    }
  }
  const { id: backend, label, version } = subjectAdapter?.subjectIdentity ?? liveAgent;
  const stopped = result.stages.some(({ usable }) => !usable);
  return { ...result, status: stopped ? 'stopped' : 'complete', title: source.title, input, answer: subject.answer,
    requestSnapshot: requestSnapshot(source, { id: backend, label, version }, input), finishedUtc: new Date().toISOString(),
    baseline: subject.usable ? scoreBlindSpotReply(fixture, fixture.answer) : null, checks: assessment?.checks ?? null };
}
