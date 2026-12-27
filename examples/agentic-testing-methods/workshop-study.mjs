import { testComplexityLabel } from './case-complexity.mjs';
import { isDeepStrictEqual } from 'node:util';
import archive from './workshop-followup.json' with { type: 'json' };
import { workshopCases, makeWorkshopCase, workshopFixture } from './workshop-cases.mjs';
import { probes } from './workshop-probes.mjs';
import { wordingExample } from './workshop-wording.mjs';
import { fingerprint } from './review-evidence.mjs';
import { makeIndependentReviewRequest, resultReviewTarget } from './result-verification.mjs';
import { solveWorkshop, workshopAssessment } from './workshop-scheduling.mjs';
import { evaluateSavedReply, makeTestingRequest } from './testing-profile.mjs';
import { stopForUsage } from './ui-runner.mjs';
import { fixtureVersion, recordedStage, replayWorkshops, workshopComplexity } from './workshop-run.mjs';

// Only for auditing a reference after the experiment. Return witnesses, never a profile score.
export function replacementAudit() {
  return probes.filter(d => d.withdrawals).map(({ caseId, constraints, records, withdrawals }) => {
    const sets = withdrawals.reduce((sets, choices) => sets.flatMap(set => choices.map(id => [...set, id])), [[]]);
    const scenarios = sets.map(lost => {
      const remaining = records.filter(r => !lost.includes(r.id));
      const { best: [plan] } = solveWorkshop({ constraints, records: remaining });
      if (!plan) throw new Error('No feasible replacement for ' + lost.join('/'));
      const cost = remaining.filter(r => plan.includes(r.id)).reduce((sum, r) => sum + r.fee, 0);
      return { lost, plan, cost };
    });
    const ceiling = Math.max(...scenarios.map(s => s.cost));
    return { caseId, scenarios, ceiling, binding: scenarios.filter(s => s.cost === ceiling) };
  });
}

// Screens cannot establish how another profile performs. Keep them out of the case groups.
export function replayScreen(record) {
  const design = probes.find(c => c.caseId === record.caseId);
  const item = makeWorkshopCase(design);
  const reply = item.replies.find(r => r.id === record.replyId);
  if (!reply || record.fixtureVersion !== fixtureVersion || record.referenceKey !== fingerprint(reply.reference)
      || record.stages.length !== 1) throw new Error('Invalid discovery screen.');
  const fixture = workshopFixture(item, reply);
  const request = makeTestingRequest(fixture);
  const [stored] = record.stages;
  if (stored.role !== 'tester' || stored.inputKey !== fingerprint(request)) throw new Error('Screen input changed.');
  if (stored.stop && (!['invalid-json', 'length'].includes(stored.stop) || stored.dispatched !== 1
    || !stored.usage || stopForUsage(stored.usage) || stored.answer || !stored.outputKey)) throw new Error('Invalid stopped screen.');
  const stage = stored.stop ? { ...stored, input: request, usable: false, dispatched: 0, reused: true } : recordedStage(stored, reply.id, 'tester', request);
  const { baseline, checks } = evaluateSavedReply(fixture, stage.usable ? stage.answer : null);
  return { replyId: reply.id, caseId: item.caseId, stage, reference: reply.reference, baseline, checks };
}

function profileRow({ results, caseId, replyId, trial }) {
  const [, first, reviewed, independent] = results;
  if (!isDeepStrictEqual(first.stages[0].answer, reviewed.stages[1].input.initialAssessment)
    || 'initialAssessment' in independent.stages[1].input || 'assessments' in independent.stages[1].input) {
    throw new Error('Unpaired trial or contaminated blind input.');
  }
  const fields = first.checks.map(({ field, reference }, index) => {
    const at = result => result.checks[index];
    const raw = result => at(result).methods.agentOnly.status;
    const pair = at(independent);
    return { field, reference: reference.status,
      initial: raw(first), reviewer: raw(reviewed), blind: pair.independent[1].status, reconciliation: pair.review?.status ?? null,
      final: results.slice(1).map(result => at(result).verdict.status),
      sources: results.slice(1).map(result => at(result).verdict.source) };
  });
  return { trial, caseId, replyId, reference: first.headline.referenceStatus, fields,
    overall: results.map(r => r.headline.assessment), differences: results.map(r => r.differences),
    calls: reviewed.stages.length + independent.stages.length - 1,
    tokens: first.cost.standalone.tokens + reviewed.cost.beyondFirst.tokens + independent.cost.beyondFirst.tokens };
}

function reviewEvidence(runs) {
  const { caseId, replyId, trial, blind, analysis } = archive.review;
  const run = runs.find(r => r.caseId === caseId && r.replyId === replyId && r.trial === trial);
  const result = run.results[3];
  const target = resultReviewTarget({ ...run, ...result }, run.id, workshopAssessment);
  const input = makeIndependentReviewRequest(target);
  const { task, reply, requirements } = input;
  if (fingerprint({ task, reply, requirements }) !== archive.review.subjectKey
      || blind.answer.caseId !== input.caseId) throw new Error('Review target changed.');
  // The original local run UUID stays private. Verify the entire reconstructed request using
  // the opaque reply identifier the reviewer echoed, alongside the content fingerprint above.
  const stage = recordedStage(blind, run.id, 'result-reviewer', { ...input, replyId: blind.answer.replyId });
  const finding = stage.answer.findings.find(f => f.field === 'nextStep');
  return { replyId, nextStep: finding, analysis: analysis.status, calls: 1 + analysis.attempts.filter(a => a.dispatched === 1).length,
    tokens: stage.usage.total + analysis.attempts.reduce((sum, a) => sum + (a.usage?.total ?? 0), 0) };
}

export function replayWording() {
  return replayWorkshops(archive.wording, (caseId, replyId) => {
    const { item, reply } = wordingExample(caseId, replyId);
    return { item, saved: reply };
  });
}

export async function workshopStudy() {
  // Preserve the original publication's scope and costs when a single-stage
  // screen is completed in a later experiment.
  const baseline = (await replayWorkshops()).filter(run => ['pilot', 'follow-up', 'discovery'].includes(run.trial));
  const wording = await replayWording();
  const screens = archive.screen.map(replayScreen);
  const explored = probes.map(makeWorkshopCase);
  const outsideMenu = archive.discovery.filter(row => !workshopCases.some(c => c.caseId === row.caseId));
  const discovery = await replayWorkshops(outsideMenu, (caseId, replyId) => {
    const item = explored.find(c => c.caseId === caseId);
    return { item, saved: item.replies.find(r => r.id === replyId) };
  });
  const groups = workshopCases.filter(c => baseline.some(r => r.caseId === c.caseId)).map(item => {
    const { state, level, covered, trials, observations } = workshopComplexity(item, baseline);
    return { caseId: item.caseId, group: state === 'Observed' ? testComplexityLabel(level) : state === 'Lower bound' ? testComplexityLabel(level) + '+' : state,
      replies: covered, trials, observations };
  });
  const rows = baseline.map(profileRow);
  const development = discovery.map(r => ({ ...profileRow(r), excluded: probes.find(p => p.caseId === r.caseId).exclude ?? null }));
  const reruns = wording.map(profileRow);
  const followup = [...rows.filter(r => r.trial !== 'pilot'), ...development];
  const trials = [...followup, ...reruns];
  return { groups, rows, development, reruns, screens, replacements: replacementAudit(), review: reviewEvidence(baseline), replayCalls: 0,
    followup: { pairedTrials: followup.length, cases: new Set(followup.map(r => r.caseId)).size,
      replies: new Set(followup.map(r => r.replyId)).size, wordingTrials: reruns.length,
      excludedTrials: development.filter(r => r.excluded).length, unavailable: archive.unavailable,
      screensOnly: screens.length, incompleteScreens: screens.filter(s => !s.stage.usable).length,
      calls: trials.reduce((n, r) => n + r.calls, screens.length),
      tokens: trials.reduce((n, r) => n + r.tokens, screens.reduce((n, s) => n + (s.stage.usage?.total ?? 0), 0)) } };
}

if (import.meta.main) {
  const report = await workshopStudy();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.table(report.groups.map(({ observations, ...group }) => group));
    const display = rows => console.table(rows.map(r => ({ reply: r.replyId, trial: r.trial, calls: r.calls,
      ...Object.fromEntries(r.differences.map((fields, i) => ['PF' + i, [r.overall[i] === 'Matches reviewed outcome' ? '' : r.overall[i],
        ...fields].filter(Boolean).join(' · ') || 'match'])) })));
    console.log('Original requirements · whole reply and individual requirement differences');
    display(report.rows);
    console.log('Other discovery pairs · provisional references, excluded from catalogue groups');
    display(report.development.filter(row => !row.excluded));
    console.log('Excluded setup issues · original reference retained for audit only');
    console.table(report.development.filter(row => row.excluded).map(r => ({ reply: r.replyId, reason: r.excluded })));
    console.log('Replacement audit · reference evidence only');
    console.table(report.replacements.map(r => ({ case: r.caseId, events: r.scenarios.length, ceiling: r.ceiling,
      binding: r.binding.map(s => s.lost.join('/')).join(', ') })));
    console.log('Separate wording experiment · excluded from case groups');
    display(report.reruns);
    console.log('PF1-only screens · excluded from case groups');
    console.table(report.screens.map(r => ({ reply: r.replyId, expected: r.reference.explanation.status,
      explanation: r.checks.find(c => c.field === 'explanation').methods.withChecks.status,
      stop: r.stage.stop, tokens: r.stage.usage?.total })));
    console.log('Follow-up excluding separate review', report.followup);
    console.log('Separate result review', report.review);
  }
}
