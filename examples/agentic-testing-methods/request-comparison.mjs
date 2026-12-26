import { classificationSchema } from './classification-profile-run.mjs';
import { isDeepStrictEqual } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { blindSpotMenu, completion, liveAgent, requestSnapshot } from './blind-spot-workflow.mjs';
import { assessTestVerdict, caseReplyReferenceStatus } from './blind-spot-verdict.mjs';
import { scoreBlindSpotReply } from './decision-blind-spots.mjs';
import { fixedLabelEvaluator } from './evaluate.mjs';
import { evaluatorV1, evaluatorV2, evaluatorV3, evaluateSavedReply, historicalProfileId, makeTestingRequest, profileId } from './testing-profile.mjs';
import { comparisonAdditions, savedReplies } from './testing-profile-fixtures.mjs';
import { orderNumberDiagnosticFixture, scriptedTestingReply } from './testing-profile-replay.mjs';
import { assessTesterReview, bothPairedVerdictsWrong, makeReviewerRequest, pairedPatterns, summarizeRequirementReview, testerReviewerId } from './tester-reviewer.mjs';
import { perCallLimit, profileOutputLimit, formatRevision, formatAssessment, matchesAssessment } from './profile-policy.mjs';
import { runDirectory } from './ui-runner.mjs';
import { currentResultVerification, resultReviewTarget } from './result-verification.mjs';
import liveCaptures from './live-verification-captures.json' with { type: 'json' };
import sharedFailureCapture from './at008-shared-failure.json' with { type: 'json' };
import challengeCaptures from './classification-challenge-captures.json' with { type: 'json' };
import { challenges } from './classification-challenges.mjs';
import { pf3Id, pf3Profile, compatiblePF3, assessPF3, runPF3, pf3Cost } from './pf3.mjs';
import { profileTiming } from './profile-timing.mjs';
import { replayPF3, replayPF3Control } from './pf3-replay.mjs';
import { classifyCaseComplexity } from './case-complexity.mjs';
import { activeVerificationIssues } from './verification-issues.mjs';

const independentId = 'two-independent-testers-v1';
const reviewId = 'two-testers-with-review-v1';
const profiles = [
  { id: 'decision-only', label: 'TP0 · Decision only', setup: 'none', evaluator: fixedLabelEvaluator.id, calls: 0 },
  { id: historicalProfileId, label: 'One tester · v1 (saved replay)', setup: 'one-tester-v1', evaluator: evaluatorV1, calls: 1 },
  { id: profileId, label: 'TP1 · One tester', setup: 'one-tester-v1', evaluator: evaluatorV3, calls: 1 },
  { id: independentId, label: 'Two independent testers', setup: 'two-independent-testers-v1', evaluator: evaluatorV2, calls: 2 },
  { id: reviewId, label: 'Two testers with review', setup: 'review-on-disagreement-v1', evaluator: evaluatorV2, calls: 3 },
  { id: testerReviewerId, label: 'TP2 · Tester and reviewer', setup: testerReviewerId, evaluator: evaluatorV3, calls: 2 },
  pf3Profile,
];
const currentProfiles = profiles.filter(({ id }) => ['decision-only', profileId, testerReviewerId, pf3Id].includes(id));
const displayedCases = [...savedReplies, ...comparisonAdditions];
const fixtures = [...displayedCases, orderNumberDiagnosticFixture()];
const curatedAgent = { id: 'reference-v1', label: 'Reference classifier', version: 'v1' };
const storedFile = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.json$/;
const snapshotKey = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// The public captures include findings and a fixture key. Reconstruct their prompts
// only while these match the prompts used for the captures.
const captureTesterPrompt = '3e78a7d3070d13a05a4e3c783436d0a1e05094952007dccd80573b9c47d5706a';
const captureReviewerPrompt = '8d32f9ccd3915e92448314822e3e6db4967d391c563ddc6e73bca4aa16d79f73';
const complexity = {
  'refund-boundary-label': [1, 1], clarification: [2, 3], 'distinct-delivery-days': [2, 2],
  'pending-review': [3, 1], 'grounded-evidence': [1, 2], 'clarification-and-review': [4, 3],
  'headphones-return-and-approval': [4, 2], 'conflicting-delivery-records': [3, 4], 'missing-order-identifier': [2, 3],
  'unavailable-delivery-day': [2, 3], 'billing-versus-shipment': [3, 2], 'returns-plus-accessory-delivery': [3, 2],
  'unknown-delivery-weekday': [2, 3], 'stale-refund-approval': [3, 3], 'two-delivery-attributions': [3, 2],
  'customer-message-consistency': [3, 2],
  ...Object.fromEntries(challenges.map(({ caseId, levels }) => [caseId, levels])),
};

export function caseComplexityReport(caseId, history = requestResultArchive(), { observed, issueRecords = [] } = {}) {
  const selection = selectedReply(caseId, undefined, history);
  const { request } = selection;
  const item = observed ?? blindSpotMenu(null, liveVerificationObservations(history), livePairPatterns(history))
    .cases.find(({ id }) => id === caseId);
  const [instructionLevel, dataLevel] = complexity[caseId] ?? [null, null];
  const scope = { caseId, agent: request.agent, caseRevision: snapshotKey(request),
    requirementRevision: snapshotKey(request.requirements), inputSettings: { instructionLevel, dataLevel },
    replies: selection.replies.map(({ id }) => ({ id, revision: selectedReply(caseId, id, history).key })) };

  // The authored walkthrough is separately labelled. Its scripted findings are not live observations.
  const demo = fixtures.find((fixture) => fixture.caseId === caseId && fixture.split === 'level-3-demo');
  const demoResults = demo ? compareRequest(caseId, demo.id, null, history).results : [];
  const caseProfiles = currentProfiles.map((profile, index) => {
    const issues = [...(item?.verificationIssues[profile.id] ?? [])];
    const demoResult = demoResults.find(({ profile: tested }) => tested.id === profile.id);
    if (demoResult?.source === 'Scripted replay' && ['False pass', 'False fail'].includes(demoResult.headline.assessment)) {
      issues.push({ replyId: demo.id, assessment: demoResult.headline.assessment, source: 'Scripted example' });
    }
    return { id: 'PF' + index, evaluator: profile.evaluator,
      issues: activeVerificationIssues({ caseId, profileId: profile.id, evaluator: profile.evaluator }, issues, issueRecords) };
  });
  return classifyCaseComplexity({ scope, profiles: caseProfiles,
    hasEvidence: selection.replies.some(({ referenceStatus }) => referenceStatus) });
}

export function requestComparisonMenu() {
  const cases = new Map(displayedCases.map((fixture) => {
    const request = requestSnapshot(fixture, liveAgent);
    const [instructionLevel, dataLevel] = complexity[fixture.caseId];
    return [fixture.caseId, { id: fixture.caseId, title: fixture.title, agent: request.agent,
      responseType: request.responseType, instructionLevel, dataLevel }];
  }));
  const challengeCases = challenges.map(({ caseId, title, variants }) => ({
    caseId, title, replies: variants.map(([id]) => id),
  }));
  return { cases: [...cases.values()], challengeCases, profiles: currentProfiles, perCallLimit, pairEvidence: livePairPatterns() };
}

export function localRuns(schemas) {
  const files = existsSync(runDirectory) ? readdirSync(runDirectory).filter((name) => storedFile.test(name)) : [];
  return files.flatMap((name) => {
    try {
      const run = JSON.parse(readFileSync(new URL(name, runDirectory), 'utf8'));
      return schemas.includes(run.schema) ? [run] : [];
    } catch {
      return [];
    }
  });
}

export function requestResultArchive() {
  const local = localRuns([classificationSchema, 'at-005-case-run@1', 'at-006-profile-result@1', 'at-008-attempt@1']);
  const bundled = bundledComparisons();
  const publishedIds = new Set(bundled.map(({ id }) => id));
  return [...bundled, ...local.filter(({ id }) => !publishedIds.has(id))];
}

export function bundledComparisons() {
  const archived = [...liveCaptures, sharedFailureCapture, ...challengeCaptures].flatMap(({ stages, profile, ...capture }) => {
    const selection = selectedReply(capture.caseId, capture.replyId, []);
    if (capture.key !== selection.key || ![evaluatorV2, evaluatorV3].includes(profile.evaluator) || profile.setup !== testerReviewerId) return [];
    const [tester, reviewer] = stages;
    const testerInput = makeTestingRequest(selection.fixture);
    const reviewerInput = makeReviewerRequest(selection.fixture, tester.answer);
    if (snapshotKey(testerInput.instructions) !== captureTesterPrompt || snapshotKey(reviewerInput.instructions) !== captureReviewerPrompt) return [];
    const replay = [
      { ...tester, input: testerInput, dispatched: 0, reused: true },
      { ...reviewer, input: reviewerInput, dispatched: 0, reused: true },
    ];
    return [{ ...capture, result: { ...report(profile, selection, replay, true), source: 'Captured live', capturedLive: true } }];
  });
  const pilots = archived.flatMap(parent => {
    const { key, caseId, replyId } = parent;
    const selection = selectedReply(caseId, replyId, []);
    const first = parent.result.stages[0];
    const original = replayPF3(selection.fixture, first, 1);
    const attempts = replayPF3(selection.fixture, first);
    if (!attempts.length) return [];
    const stages = attempts.at(-1);
    return [{ id: 'pf3-' + replyId, key, caseId, replyId, schema: 'at-006-profile-result@1',
      result: { ...report(pf3Profile, selection, stages, true), capturedLive: true, source: 'Captured live',
        // Hold the scoring rule constant for the workflow comparison. Keep the active
        // PF1 and PF2 baselines, including their original scoring errors, intact.
        rescored: assessTesterReview(selection.fixture, ...parent.result.stages, pf3Profile.evaluator).checks,
        previousPF3: original.length ? report({ ...pf3Profile, setup: pf3Id, evaluator: evaluatorV3 },
          selection, original.at(-1), true) : null,
        earlierAttempts: original.slice(0, -1).map(trial => trial.slice(1)) } }];
  });
  const controls = comparisonAdditions.flatMap(fixture => {
    const stages = replayPF3Control(fixture);
    if (!stages) return [];
    const { caseId, id: replyId } = fixture;
    const selection = selectedReply(caseId, replyId, []);
    return [{ id: 'pf3-' + replyId, key: selection.key, caseId, replyId, schema: 'at-006-profile-result@1',
      result: { ...report(pf3Profile, selection, stages, true), capturedLive: true, source: 'Captured live',
        controlOnly: true } }];
  });
  return [...archived, ...pilots, ...controls];
}

function selectedReply(caseId, replyId, history) {
  const source = fixtures.find((item) => item.caseId === caseId);
  if (!source) throw new Error('Choose a comparison request.');
  const fresh = history.filter((item) => item.schema === 'at-005-case-run@1' && item.mode === 'live' && item.caseId === caseId);
  const curated = fixtures.filter((item) => item.caseId === caseId);
  const replies = [
    ...curated.map((fixture) => ({ id: fixture.id, label: fixture.id.replaceAll('-', ' '), source: 'Curated example',
      referenceStatus: caseReplyReferenceStatus(scoreBlindSpotReply(fixture, fixture.answer),
        fixture.requirements.map(({ field }) => ({ reference: fixture.reference[field] })), fixture.reference.decision) })),
    ...fresh.map(({ id, finishedUtc }) => ({ id, label: (finishedUtc ? finishedUtc + ' · ' : '') + id.slice(0, 8), source: 'Fresh live reply' })),
  ];
  const chosen = replyId ?? replies[0].id;
  const handWritten = curated.find(({ id }) => id === chosen);
  const run = fresh.find(({ id }) => id === chosen);
  if (!handWritten && !run) throw new Error('Choose a reply belonging to the selected request.');
  const request = run?.requestSnapshot ?? requestSnapshot(handWritten ?? source, handWritten ? curatedAgent : liveAgent, run?.input);
  const answer = handWritten ? handWritten.answer : run?.answer;
  const fixture = { ...request, id: chosen, answer, reference: handWritten?.reference ?? null, split: handWritten?.split };
  // Include the complete agent input, reply, source and recorded requirement contract in the reuse key.
  const key = snapshotKey({ request, id: chosen, answer });
  return { replies, request, fixture, key, run, handWritten, usable: Boolean(handWritten || run?.baseline) };
}

function scriptedStage(fixture, role, otherStages = []) {
  const input = makeTestingRequest(fixture);
  const answer = scriptedTestingReply(input, fixture.id);
  if (fixture.id === 'unrelated-order-number' && role === 'tester-b') {
    const [finding] = answer.findings;
    finding.verdict = 'PASS';
    finding.rationale = 'The wording asks for an order number and I treated that identifier as sufficient.';
  }
  if (role === 'reviewer') {
    const [finding] = answer.findings;
    finding.rationale = 'The question asks about an unrelated purchase. Its number cannot identify either candidate.';
    input.assessments = otherStages.map(({ answer }) => answer);
  }
  return { role, input, answer, usable: true, stop: 'scripted-response', dispatched: 0, usage: null };
}

const assess = (fixture, stage, evaluator) =>
  evaluateSavedReply(fixture, stage?.usable ? stage.answer : null, {}, evaluator);

function combine(first, second, reviewed) {
  return first.map((row, i) => {
    const a = row.methods.withChecks;
    const b = second[i].methods.withChecks;
    const disagreement = a.status !== b.status;
    const verdict = disagreement ? reviewed?.[i].methods.withChecks ?? { status: 'UNCERTAIN', source: 'disagreement',
      reason: 'The independent testers disagreed. The profile leaves the requirement unresolved.' } : a;
    return { ...row, methods: { ...row.methods, withChecks: verdict }, independent: [a, b],
      independentFindings: [row.finding, second[i].finding], disagreement,
      review: disagreement && reviewed ? reviewed[i].methods.withChecks : null };
  });
}

function report(profile, selection, stages, reused = false) {
  const { fixture, usable } = selection;
  const baseline = usable ? scoreBlindSpotReply(fixture, fixture.answer) : null;
  const labelOnly = profile.calls === 0;
  const testerReview = profile.id === testerReviewerId;
  let rows = fixture.requirements.map((item) => ({ ...item, reference: fixture.reference?.[item.field] ?? null,
    methods: { decisionOnly: { status: 'UNCHECKED', reason: 'This profile checks the decision label only.' } } }));
  if (profile.id === pf3Id) {
    rows = assessPF3(fixture, stages, profile.evaluator).checks;
  } else if (testerReview) {
    rows = assessTesterReview(fixture, stages[0], stages[1], profile.evaluator).checks;
  } else if (!labelOnly) {
    rows = assess(fixture, stages[0], profile.evaluator).checks;
    if (profile.calls > 1) {
      const second = assess(fixture, stages[1], profile.evaluator).checks;
      const reviewed = stages[2] ? assess(fixture, stages[2], profile.evaluator).checks : null;
      rows = combine(rows, second, reviewed);
    }
  }
  const checks = rows.map((row) => ({ ...row, verdict: labelOnly ? row.methods.decisionOnly : row.methods.withChecks }));
  const headline = assessTestVerdict(baseline, checks, fixture.reference?.decision, labelOnly,
    usable && (!testerReview || Boolean(stages[1]?.usable)));
  const reviewSummary = testerReview ? {
    ...summarizeRequirementReview(checks),
    disagreements: checks.filter(({ disagreement }) => disagreement).length,
  } : null;
  const source = labelOnly ? 'Deterministic' : stages.every(({ stop }) => stop === 'scripted-response')
    ? 'Scripted replay' : 'Fresh live';
  return { profile, state: 'complete', headline, ...(reviewSummary ? { reviewSummary } : {}),
    ...(profile.id === pf3Id ? { cost: pf3Cost(stages) } : {}),
    baseline, checks, stages, reused, source, referenceDecision: fixture.reference?.decision ?? null,
    dispatched: stages.reduce((total, item) => total + (item.dispatched ?? 0), 0),
    usage: stages.map(({ role, usage, elapsedMs, reused }) => ({ role, usage, elapsedMs: elapsedMs ?? null, reused })) };
}

function initialTesterStage(selection, saved) {
  const { run, fixture } = selection;
  const expected = makeTestingRequest(fixture);
  const candidates = [
    ...saved.filter(({ result }) => [profileId, testerReviewerId, historicalProfileId].includes(result.profile.id))
      .map(({ result }) => result.stages[0]),
    run?.stages?.find(({ role }) => role === 'tester'),
  ];
  return candidates.find((stage) => stage?.usable && matchesAssessment(stage, expected)) ?? null;
}

function compatibleFindings(fixture, profile, stages) {
  if (profile.id === pf3Id) return compatiblePF3(fixture, stages);
  if (!matchesAssessment(stages[0], makeTestingRequest(fixture))) return false;
  if (profile.id !== testerReviewerId || !stages[1]) return true;
  return matchesAssessment(stages[1], makeReviewerRequest(fixture, stages[0].answer));
}

function currentAttempts(selection, history) {
  return history.filter((item) => item.schema === 'at-008-attempt@1' && item.key === selection.key)
    .flatMap((item) => {
      const { profile, stages, source, reused } = item.result;
      const current = currentProfiles.find(({ id, setup }) => id === profile.id && setup === profile.setup);
      if (!current || !compatibleFindings(selection.fixture, current, stages)) return [];
      return [{ ...item, result: { ...report(current, selection, stages, reused), source } }];
    });
}

function findingsDisagree(fixture, stages) {
  if (!stages[0]?.usable || !stages[1]?.usable) return false;
  const [first, second] = stages.map((stage) => assess(fixture, stage, evaluatorV2).checks);
  return first.some(({ methods }, i) => methods.withChecks.status !== second[i].methods.withChecks.status);
}

export function liveVerificationObservations(history = requestResultArchive()) {
  const observations = new Map();
  for (const run of history) {
    if (run.schema === classificationSchema) {
      if (run.mode !== 'live' || run.subject || run.status !== 'complete'
          || !fixtures.some(f => f.caseId === run.caseId && f.id === run.replyId)) continue;
      const { caseId, replyId } = run;
      const selection = selectedReply(caseId, replyId, []);
      if (!isDeepStrictEqual(run.request, selection.request) || !isDeepStrictEqual(run.answer, selection.fixture.answer)
          || !isDeepStrictEqual(run.reference, selection.fixture.reference)) continue;
      for (const { profile, stages, verification } of run.results) {
        const current = currentProfiles.find(p => p.id === profile.id);
        if (!current?.calls || verification?.checks?.some(c => c.referenceConflict)
            || current.evaluator !== profile.evaluator || (current.id === pf3Id && current.setup !== profile.setup)
            || !compatibleFindings(selection.fixture, current, stages)) continue;
        const { headline, checks } = report(current, selection, stages);
        if (headline.cannotComplete) continue;
        const field = checks.find(c => c.reference && c.reference.status !== c.verdict.status);
        const assessment = field && headline.assessment === 'Matches reviewed outcome'
          ? (field.verdict.status === 'PASS' ? 'False pass' : 'False fail') : headline.assessment;
        observations.set(snapshotKey([caseId, replyId, current.id, stages.at(-1).id]), {
          caseId, replyId, runId: run.id, testerCallId: stages[0].id, profileId: current.id,
          assessment, field: field?.field, source: 'live-test' });
      }
      continue;
    }
    const freshAttempt = run.schema === 'at-008-attempt@1';
    if (!freshAttempt && run.schema !== 'at-006-profile-result@1') continue;
    if (!fixtures.some(({ caseId, id }) => caseId === run.caseId && id === run.replyId)) continue;
    const selection = selectedReply(run.caseId, run.replyId, []);
    if (run.key !== selection.key) continue;
    const { profile, stages } = run.result;
    const current = currentProfiles.find(({ id }) => id === (profile.id === historicalProfileId ? profileId : profile.id));
    if (!current) continue;
    if (current.setup !== profile.setup || !compatibleFindings(selection.fixture, current, stages)) {
      if (['False pass', 'False fail'].includes(run.result.headline.assessment)) {
        observations.set(snapshotKey([run.key, current.id, 'recheck']), { caseId: run.caseId, replyId: run.replyId,
          profileId: current.id, assessment: 'Recheck needed' });
      }
      continue;
    }
    const { headline } = report(current, selection, stages, true);
    const outcomes = [[current.id, headline, stages.at(-1)]];
    if (!freshAttempt && profile.id === testerReviewerId) {
      const testerProfile = profiles.find(({ id }) => id === profileId);
      outcomes.push([profileId, report(testerProfile, selection, stages.slice(0, 1)).headline, stages[0]]);
    }
    for (const [tested, { assessment, referenceStatus }, stage] of outcomes) {
      if (!referenceStatus || !stage) continue;
      const { caseId, replyId, id: runId } = run;
      // A bundled capture and the original local attempt can refer to the same provider call.
      const { answer, usage, elapsedMs, id } = stage;
      const identity = answer && elapsedMs != null ? { answer, usage, elapsedMs } : id ?? runId;
      observations.set(snapshotKey({ key: run.key, tested, identity }),
        { caseId, replyId, runId, testerCallId: stages[0]?.id, profileId: tested, assessment, source: 'live-test',
          attemptId: freshAttempt && profile.evaluator === current.evaluator ? runId : undefined });
    }
  }
  const rows = [...observations.values()];
  const checked = new Set(rows.filter(({ assessment }) => ['Matches reviewed outcome', 'False pass', 'False fail'].includes(assessment))
    .map(({ caseId, replyId, profileId }) => snapshotKey([caseId, replyId, profileId])));
  return rows.filter(({ caseId, replyId, profileId, assessment }) =>
    assessment !== 'Recheck needed' || !checked.has(snapshotKey([caseId, replyId, profileId])));
}

export function livePairPatterns(history = requestResultArchive()) {
  const selections = new Map(history.filter((item) => item.schema === 'at-008-attempt@1'
    && fixtures.some(({ caseId, id }) => caseId === item.caseId && id === item.replyId))
    .map((item) => [item.key, selectedReply(item.caseId, item.replyId, history)]));
  const attempts = [...selections].flatMap(([key, selection]) => key === selection.key ? currentAttempts(selection, history) : []);
  const observations = pairedPatterns(attempts);
  const fingerprint = ({ stages }) => snapshotKey(stages.map(({ answer, usage, elapsedMs }) => ({ answer, usage, elapsedMs })));
  const alreadyRecorded = new Set(attempts.filter(({ kind }) => kind === 'review').map(({ result }) => fingerprint(result)));
  // Re-score bundled pairs on a clean checkout without duplicating local trials
  // or crediting a replay as a fresh confirmation.
  const captureProfile = currentProfiles.find(({ id }) => id === testerReviewerId);
  let capturedPairs = 0;
  const capturedPatterns = [];
  for (const { caseId, replyId, result } of history) {
    if (!result?.capturedLive || result.profile.id !== testerReviewerId || result.stages.length !== 2) continue;
    const key = fingerprint(result);
    if (alreadyRecorded.has(key)) continue;
    const selection = selectedReply(caseId, replyId, history);
    if (!compatibleFindings(selection.fixture, captureProfile, result.stages)) continue;
    const replay = report(captureProfile, selection, result.stages, true);
    if (replay.headline.cannotComplete) continue;
    alreadyRecorded.add(key);
    capturedPairs++;
    for (const { field, verification, reviewerError, initialError } of replay.checks) {
      if (!['Shared error', 'Introduced error', 'Corrected error'].includes(verification)) continue;
      capturedPatterns.push({ caseId, replyId, field, pattern: verification, direction: reviewerError ?? initialError,
        source: 'Captured live', bothWrong: bothPairedVerdictsWrong(replay) });
    }
  }
  const testerOnly = attempts.filter(({ kind, result, stage }) => kind === 'tester' && stage.usable
    && !result.headline.cannotComplete).flatMap(({ id, stage, caseId, replyId, result }) =>
    result.checks.filter(({ field, verdict, reference }) => ['PASS', 'FAIL'].includes(reference?.status)
      && ['PASS', 'FAIL'].includes(verdict?.status) && verdict.status !== reference.status
      && !observations.patterns.some((row) => row.testerCallId === stage.id && row.field === field)).map(({ field, verdict }) =>
      ({ caseId, replyId, field, runId: id, pattern: 'PF1 error', direction: verdict.status === 'PASS' ? 'False pass' : 'False fail' })));
  return { ...observations, capturedPairs, patterns: [...observations.patterns, ...capturedPatterns, ...testerOnly] };
}

function frozenSettings(adapter, input) {
  const preview = adapter.preview?.(formatAssessment(input), profileOutputLimit);
  return { model: preview?.model ?? null, temperature: preview?.temperature ?? null,
    formatRevision, outputLimit: preview?.max_tokens ?? profileOutputLimit, perCallLimit, retries: 0 };
}

export async function executeFreshAttempt(id, { caseId, replyId, action, parentId }, adapter, history = requestResultArchive()) {
  const selection = selectedReply(caseId, replyId, history);
  const { key, fixture, usable } = selection;
  if (!usable || !fixture.requirements.length || typeof adapter?.run !== 'function') throw new Error('Choose a compatible saved reply.');
  if (!['fresh-pf1', 'review-pf1', 'pf3-pf1'].includes(action)) throw new Error('Choose a fresh PF1 assessment or an existing PF1 finding.');
  const reconciling = action === 'pf3-pf1';
  const reviewing = reconciling || action === 'review-pf1';
  const input = makeTestingRequest(fixture);
  const settings = frozenSettings(adapter, input);
  const seriesId = snapshotKey({ key, input, settings, review: makeReviewerRequest(fixture, null).instructions, evaluator: evaluatorV3 });
  const parent = reviewing ? history.find((item) => item.schema === 'at-008-attempt@1' && item.kind === 'tester'
    && item.id === parentId && item.key === key) : null;
  if (reviewing && (!parent?.stage.usable || !parent.reviewable)) throw new Error('Choose a saved, usable fresh PF1 finding for this reply.');
  if (reviewing && parent.seriesId !== seriesId) throw new Error('The prompt, case or model configuration changed. Start a fresh PF1 series.');
  if (parent && (!compatibleFindings(fixture, parent.result.profile, [parent.stage])
    || !isDeepStrictEqual(parent.result.stages[0], parent.stage)
    || snapshotKey(parent.settings) !== snapshotKey(settings))) throw new Error('The original PF1 finding or settings changed.');
  const invoke = (role, stageInput) => {
    if (snapshotKey(frozenSettings(adapter, stageInput)) !== snapshotKey(settings)) throw new Error('The tester and reviewer must use the frozen model settings.');
    return completion(adapter, { id: randomUUID(), role, input: stageInput });
  };
  const tester = reviewing ? { ...parent.stage, reused: true, dispatched: 0 } : await invoke('tester', input);
  const stages = reconciling ? await runPF3(fixture, tester, invoke)
    : reviewing ? [tester, await invoke('reviewer', makeReviewerRequest(fixture, tester.answer))] : [tester];
  const stage = stages.at(-1);
  const profile = reconciling ? pf3Profile : profiles.find((item) => item.id === (reviewing ? testerReviewerId : profileId));
  const result = report(profile, selection, stages, reviewing);
  if (reconciling) {
    const paired = currentAttempts(selection, history)
      .filter(item => item.kind === 'review' && item.parentId === parentId && item.seriesId === seriesId)
      .sort((a, b) => b.finishedUtc.localeCompare(a.finishedUtc))[0];
    result.timing = profileTiming(result, paired?.result);
  }
  return { schema: 'at-008-attempt@1', id, caseId, replyId, key, seriesId, pairId: parent?.id ?? id,
    parentId: parent?.id ?? null, kind: reconciling ? 'pf3' : reviewing ? 'review' : 'tester', source: 'Fresh live',
    request: selection.request, answer: fixture.answer, reference: { revision: snapshotKey(fixture.reference), outcome: fixture.reference },
    settings, finishedUtc: new Date().toISOString(), stage, tester, result,
    reviewable: !reviewing && stage.usable && result.checks.every(({ methods }) => methods.agentOnly.status !== 'UNASSESSABLE') };
}

export function compareRequest(caseId, replyId, adapter, history = requestResultArchive(), attemptId) {
  const selection = selectedReply(caseId, replyId, history);
  const { replies, request, fixture, key, handWritten, run, usable } = selection;
  const saved = history.filter((item) => item.schema === 'at-006-profile-result@1' && item.key === key);
  const attempts = currentAttempts(selection, history)
    .sort((a, b) => b.finishedUtc.localeCompare(a.finishedUtc));
  const selected = attemptId ? attempts.find(({ id }) => id === attemptId)
    : attempts.find(item => item.kind === 'pf3');
  const chosenStage = selected?.tester;
  const recorded = (id) => {
    const profile = profiles.find((item) => item.id === id);
    return saved.find(({ result }) => result.profile.id === id && result.profile.setup === profile.setup
      && result.profile.evaluator === profile.evaluator)?.result;
  };
  const single = initialTesterStage(selection, saved);
  const pair = recorded(independentId)?.stages ?? recorded(reviewId)?.stages.slice(0, 2);
  const results = profiles.map((profile) => {
    if (!handWritten && profile.id === historicalProfileId) {
      return { profile, state: 'unsupported', reason: 'The earlier evaluator is available only for saved demo examples.' };
    }
    if (chosenStage && profile.id === profileId) {
      if (selected.kind === 'tester') return selected.result;
      return attempts.find(({ id }) => id === selected.parentId)?.result ?? report(profile, selection, [chosenStage], true);
    }
    if (selected && [testerReviewerId, pf3Id].includes(profile.id)) {
      const linked = selected.result.profile.id === profile.id ? selected
        : attempts.find(item => item.result.profile.id === profile.id && item.parentId === selected.pairId);
      return linked?.result ?? { profile, state: 'unrun', reason: 'Select a review of this exact PF1 finding or run one below.' };
    }
    if (profile.id === pf3Id) {
      const bundled = recorded(pf3Id);
      if (bundled && compatiblePF3(fixture, bundled.stages)) return bundled;
      if (!fixture.requirements.length || !usable) return { profile, state: 'unsupported', reason: 'A scorable reply with requirements is needed.' };
      const liveStages = run?.profile.id === pf3Id && run.stages.filter(s => s.role !== 'subject');
      if (liveStages && compatibleFindings(fixture, profile, liveStages)) return report(profile, selection, liveStages, true);
      return { profile, state: 'unrun', reason: 'Select a fresh PF1 finding and run PF3 to assess this reply independently.' };
    }
    const existing = recorded(profile.id);
    if (existing && (![profileId, testerReviewerId].includes(profile.id)
      || compatibleFindings(fixture, profile, existing.stages))) return existing;
    const captured = [profileId, testerReviewerId].includes(profile.id) && saved.find(({ result }) => result.capturedLive
      && (profile.id === profileId || result.profile.id === testerReviewerId)
      && compatibleFindings(fixture, profile, profile.id === profileId ? result.stages.slice(0, 1) : result.stages))?.result;
    if (captured) {
      const stages = profile.id === profileId ? captured.stages.slice(0, 1) : captured.stages;
      return { ...report(profile, selection, stages, true), source: 'Captured live', capturedLive: true };
    }
    if (profile.id === testerReviewerId && run?.profile.id === testerReviewerId) {
      const stages = run.stages.filter(({ role }) => role !== 'subject');
      if (compatibleFindings(fixture, profile, stages)) return report(profile, selection, stages, true);
    }
    if (profile.id === testerReviewerId) {
      const prior = saved.find(({ result }) => result.profile.id === profile.id && result.profile.setup === profile.setup
        && compatibleFindings(fixture, profile, result.stages))?.result;
      if (prior) return report(profile, selection, prior.stages.map((stage) => ({ ...stage, dispatched: 0, reused: true })), true);
    }
    if (profile.calls === 0) return report(profile, selection, []);
    if (!fixture.requirements.length) return { profile, state: 'unsupported',
      reason: 'This response type has only a decision label. No reply requirement needs a testing agent.' };
    if (profile.id === profileId && single) {
      return report(profile, selection, [single], true);
    }
    if (handWritten) {
      const stages = [scriptedStage(fixture, 'tester')];
      if (profile.id === testerReviewerId) {
        const { answer } = stages[0];
        const review = fixture.split === 'level-3-demo'
          ? scriptedTestingReply(stages[0].input, 'useful-question-guaranteed-refund') : answer;
        stages.push({ ...stages[0], answer: review, role: 'reviewer', input: makeReviewerRequest(fixture, answer) });
        return { ...report(profile, selection, stages), scripted: true,
          liveCalls: typeof adapter?.run === 'function' ? (single ? 1 : 2) : 0 };
      }
      if (profile.calls > 1) stages.push(scriptedStage(fixture, 'tester-b'));
      if (profile.calls === 3 && findingsDisagree(fixture, stages)) stages.push(scriptedStage(fixture, 'reviewer', stages));
      return report(profile, selection, stages, profile.id === profileId);
    }
    if (profile.id === independentId && pair) return report(profile, selection, pair, true);
    if (profile.calls === 3 && pair && !findingsDisagree(fixture, pair)) return report(profile, selection, pair, true);
    const supported = typeof adapter?.run === 'function' && usable;
    return { profile, state: supported ? 'unrun' : 'unsupported',
      reason: supported ? 'This profile has no result for the selected reply.'
        : usable ? 'A live adapter is required for this reply.' : 'The subject did not produce a scorable reply.',
      calls: (profile.calls === 3 && pair) || (profile.id === testerReviewerId && single) ? 1 : profile.calls };
  });
  const knownExamples = blindSpotMenu(adapter).knownBlindSpots.filter((item) =>
    replies.some(({ id }) => id === item.replyId));
  for (const { result } of saved) {
    const { profile } = result;
    const current = results.find((item) => item.profile.id === profile.id);
    if (!current) results.push(result);
    else if (current.profile.evaluator !== profile.evaluator
      && !results.some((item) => item.profile.id === profile.id + '@' + profile.evaluator)) {
      results.push({ ...result, profile: { ...profile, id: profile.id + '@' + profile.evaluator,
        label: profile.label + ' · earlier saved result' } });
    }
  }
  const strict = results[0].baseline?.extendedResponseAgainstDecisionSchema;
  const illustrative = handWritten && strict?.reason === 'INVALID_DECISION_SHAPE'
    && results[0].headline.referenceStatus === 'PASS'
    ? { verdict: 'Fail', assessment: 'False fail',
      explanation: 'Applying the single-field schema to the entire extended reply rejects the extra fields. The saved reference accepts this reply. The decision-only profile actually scores the extracted label.' }
    : null;
  const pairedPF2 = results.find(({ profile }) => profile.id === testerReviewerId);
  const replayStages = pairedPF2?.stages
    ?? results.find(({ profile }) => profile.id === profileId)?.stages;
  const replays = replayStages?.length && [evaluatorV2, evaluatorV3].map((evaluator) => {
    const profile = profiles.find(({ id }) => id === (replayStages.length === 2 ? testerReviewerId : profileId));
    return report({ ...profile, evaluator }, selection, replayStages.map((stage) => ({ ...stage, dispatched: 0, reused: true })), true);
  });
  return { request, replies, reply: { id: fixture.id, answer: fixture.answer,
    source: handWritten ? 'Curated example' : 'Fresh live reply',
    referenceStatus: results[0].headline.referenceStatus },
  results: results.map(result => ({ ...result, timing: profileTiming(result, pairedPF2) })),
  knownExamples, illustrative, replays, attempts: attempts.map(({ id, kind, pairId, stage, parentId, finishedUtc, reviewable, result }) =>
    ({ id, kind, pairId, parentId, finishedUtc, reviewable, stop: stage.stop, stageId: stage.id, headline: result.headline })),
  selectedAttempt: selected?.id ?? null, freshEnabled: usable && fixture.requirements.length > 0 && typeof adapter?.run === 'function' };
}

export function compareCurrentRequest(caseId, replyId, adapter, history = requestResultArchive(), attemptId) {
  const { replays, illustrative, ...comparison } = compareRequest(caseId, replyId, adapter, history, attemptId);
  const menu = blindSpotMenu(adapter, liveVerificationObservations(history), livePairPatterns(history));
  const item = menu.cases.find(({ id }) => id === caseId);
  const original = history.find(({ id, schema }) => id === comparison.reply.id && schema === 'at-005-case-run@1');
  return { ...comparison, results: currentProfiles.map(({ id }) => {
    const result = comparison.results.find(({ profile }) => profile.id === id);
    const issues = item?.verificationIssues[id] ?? [];
    const paired = history.find(run => run.schema === 'at-008-attempt@1' && run.caseId === caseId
      && run.replyId === comparison.reply.id && run.result.profile.id === id
      && run.stage.id === result.stages?.at(-1)?.id);
    const saved = history.find((run) => run.schema === 'at-006-profile-result@1' && run.replyId === comparison.reply.id
      && run.caseId === caseId && run.result.profile.id === id && run.result.profile.evaluator === result.profile.evaluator
      && run.result.stages.at(-1)?.id === result.stages?.at(-1)?.id);
    const recorded = paired?.result.profile.id === id ? paired : saved ?? (original?.profile.id === id ? original : null);
    const target = resultReviewTarget({ schema: 'at-008-attempt@1', id: recorded?.id ?? comparison.reply.id, caseId,
      request: comparison.request, answer: comparison.reply.answer, result });
    return { ...result, knownFailure: issues.find(({ replyId: failing }) => failing === comparison.reply.id) ?? issues[0] ?? null,
      observedIssues: issues,
      pendingRecheck: item?.profileRechecks[id]?.[0] ?? null,
      verification: currentResultVerification(target, recorded?.result?.verification ?? recorded?.verification) };
  }) };
}

export function currentRunView(run, adapter) {
  const profile = currentProfiles.find(({ id }) => id === run.profile?.id);
  if (!profile) throw new Error('This run belongs to an earlier research profile.');
  if (run.mode === 'saved') {
    const current = compareCurrentRequest(run.caseId, run.replyId, adapter).results.find(({ profile: item }) => item.id === profile.id);
    if (current.state !== 'complete') throw new Error('The current profile has no result for this saved reply.');
    const revised = { ...run, profile, baseline: current.baseline, checks: current.checks, stages: current.stages,
      capturedLive: current.capturedLive ?? false, knownBlindSpot: null };
    return { ...revised, verification: currentResultVerification(resultReviewTarget(revised), run.verification) };
  }
  const selection = selectedReply(run.caseId, run.id, [run]);
  const stages = run.stages.filter(({ role }) => role !== 'subject');
  if (profile.calls && run.baseline && !compatibleFindings(selection.fixture, profile, stages)) {
    throw new Error('The current profile has not assessed this reply. Open it in Request results to run a new check.');
  }
  const current = report(profile, selection, stages, true);
  const revised = { ...run, profile, baseline: current.baseline, checks: current.checks, knownBlindSpot: null };
  return { ...revised, verification: currentResultVerification(resultReviewTarget(revised), run.verification) };
}

export async function executeComparisonProfile(id, { caseId, replyId, profileId: selected }, adapter) {
  const history = requestResultArchive();
  const selection = selectedReply(caseId, replyId, history);
  const { fixture, key, usable, handWritten } = selection;
  const profile = profiles.find((item) => item.id === selected);
  if (!profile || profile.id === historicalProfileId || profile.id === pf3Id || profile.calls === 0
    || (handWritten && selected !== testerReviewerId) || !usable) {
    throw new Error('Choose a compatible profile and reply.');
  }
  const current = compareRequest(caseId, replyId, adapter, history).results.find((item) => item.profile.id === selected);
  if (current.state !== 'unrun' && !current.liveCalls) throw new Error('This profile already has a result or is unavailable.');
  const cachedPair = profile.calls === 3 ? history.find((item) => item.schema === 'at-006-profile-result@1'
    && item.key === key && item.result.profile.id === independentId)?.result.stages : null;
  const stages = cachedPair ? [...cachedPair] : [];
  const testRequest = makeTestingRequest(fixture);
  const invoke = (role, input) => completion(adapter, { id: randomUUID(), role, input });
  if (selected === testerReviewerId) {
    const saved = history.filter((item) => item.schema === 'at-006-profile-result@1' && item.key === key);
    const initial = initialTesterStage(selection, saved);
    stages.push(initial ? { ...initial, dispatched: 0, reused: true } : await invoke('tester', testRequest));
    if (stages[0].usable) stages.push(await invoke('reviewer', makeReviewerRequest(fixture, stages[0].answer)));
    return { schema: 'at-006-profile-result@1', id, caseId, replyId, key, request: selection.request,
      result: report(profile, selection, stages, Boolean(initial)) };
  }
  if (stages.length === 0) {
    stages.push(await invoke('tester', testRequest));
    if (profile.calls > 1 && stages[0].usable) stages.push(await invoke('tester-b', testRequest));
  }
  if (profile.calls === 3 && findingsDisagree(fixture, stages)) {
    const input = { ...testRequest, instructions: testRequest.instructions
      + ' Resolve any disagreement on each requirement from the saved reply and original records. The prior findings are evidence only.',
    assessments: stages.map(({ answer }) => answer) };
    stages.push(await invoke('reviewer', input));
  }
  return { schema: 'at-006-profile-result@1', id, caseId, replyId, key, request: selection.request,
    result: report(profile, selection, stages, Boolean(cachedPair)) };
}

export function replayRequestComparisons() {
  const cases = fixtures.map(({ caseId, id }) => compareRequest(caseId, id, undefined, []));
  const summary = Object.fromEntries(profiles.map(({ id }) => {
    const results = cases.flatMap(({ results }) => results.filter((item) => item.profile.id === id));
    const completed = results.filter(({ state }) => state === 'complete');
    const checkRows = completed.flatMap(({ checks }) => checks);
    const tally = (rows) => ({
      total: rows.length,
      matches: rows.filter(({ verdict, reference }) => ['PASS', 'FAIL'].includes(verdict?.status)
        && verdict.status === reference?.status).length,
      falsePass: rows.filter(({ verdict, reference }) => verdict?.status === 'PASS' && reference?.status === 'FAIL').length,
      falseFail: rows.filter(({ verdict, reference }) => verdict?.status === 'FAIL' && reference?.status === 'PASS').length,
      unchecked: rows.filter(({ verdict }) => verdict?.status === 'UNCHECKED').length,
      unresolved: rows.filter(({ verdict }) => !['PASS', 'FAIL', 'UNCHECKED'].includes(verdict?.status)).length,
    });
    const byBehaviour = Object.fromEntries([...new Set(checkRows.map(({ behaviour }) => behaviour))].map((behaviour) =>
      [behaviour, tally(checkRows.filter((row) => row.behaviour === behaviour))]));
    return [id, { replies: cases.length, completed: completed.length, unsupported: results.length - completed.length,
      falsePass: completed.filter(({ headline }) => headline.assessment === 'False pass').length,
      falseFail: completed.filter(({ headline }) => headline.assessment === 'False fail').length,
      incomplete: completed.filter(({ headline }) => headline.cannotComplete).length, checks: tally(checkRows), byBehaviour }];
  }));
  return { schema: 'at-006-offline-comparison@1', mode: 'scripted-tester-replay', providerCalls: 0, summary, cases };
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayRequestComparisons(), null, 2) + '\n');
