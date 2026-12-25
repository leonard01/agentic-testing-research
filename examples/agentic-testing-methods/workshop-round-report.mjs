import round from './workshop-round.json' with { type: 'json' };
import { workshopCases, workshopFixture, makeWorkshopCase } from './workshop-cases.mjs';
import { challengeCases } from './workshop-round.mjs';
import { workshopCapturesWithReviews, replayWorkshops, workshopComplexity, recordedStage } from './workshop-run.mjs';
import { makeTestingRequest, evaluateSavedReply } from './testing-profile.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { recordedExperiments } from './workshop-limits.mjs';
import { fingerprint } from './review-evidence.mjs';

function assessment(run, proposal) {
  const reply = proposal.replies.find(r => r.id === run.replyId);
  if (!reply || Object.entries(reply.expected).some(([field, expected]) =>
    run.reference[field]?.status !== expected)) throw new Error('The reference and review draft disagree.');
  return { id: run.id, replyId: reply.id, expected: reply.overall, profiles: run.results.map((r, i) => {
    const review = r.baselineReview;
    const expected = reply.profiles['TP' + i];
    const actual = r.headline.verdict.toUpperCase();
    const differences = [
      ...(r.baseline.decision.status !== reply.expected.decision ? ['decision'] : []),
      ...(i ? r.checks.filter(c => c.verdict.status !== reply.expected[c.field]).map(c => c.field) : []),
    ];
    return { profile: 'TP' + i, expected, actual, differences, inScopeCorrect: actual === expected && !differences.length,
      wholeReplyCorrect: actual === reply.overall, cost: r.cost.standalone,
      review: review ? { status: review.status, analysis: review.analysis.status, reliabilityWarning: review.analysis.reliabilityWarning,
        conflicts: review.checks.filter(c => c.referenceConflict).map(c => c.field) } : null };
  }) };
}

// Only fully paired trials contribute to this round's target counts. Historical
// pilot projections and one-tester screens have their own sections.
export async function roundReport() {
  const runs = await workshopCapturesWithReviews();
  const research = challengeCases.map(makeWorkshopCase).filter(item => round.research.some(t => t.caseId === item.caseId));
  const resolve = (caseId, replyId) => {
    const item = research.find(c => c.caseId === caseId);
    return { item, saved: item.replies.find(r => r.id === replyId) };
  };
  const extra = await replayWorkshops(round.research, resolve);
  const cases = [...workshopCases, ...research].map(item => {
    const published = workshopCases.includes(item);
    const paired = (published ? runs : extra).filter(r => r.caseId === item.caseId);
    const result = workshopComplexity(item, paired);
    const oracle = proposeOracle(item);
    const evidence = paired.map(r => assessment(r, oracle));
    const disputed = evidence.some(row => row.profiles.some(p => p.review?.conflicts.length));
    const group = disputed || result.covered !== item.replies.length ? 'unconfirmed' : result.group;
    const profiles = [0, 1, 2, 3].filter(i => item.replies.every(r => evidence.some(row =>
      row.replyId === r.id && row.profiles[i].review?.analysis === 'Complete')));
    return { caseId: item.caseId, published, group, status: oracle.status, revision: oracle.revision,
      reviewed: profiles.map(i => 'TP' + i), disputed, evidence };
  });
  const targets = [1, 2, 3, 4].map(level => {
    const rows = cases.filter(c => c.published && c.group === String(level));
    return { level: 'C' + level, observed: rows.length, reviewedPairs: rows.filter(r => r.reviewed.length).length,
      confirmed: rows.filter(r => r.status === 'Confirmed').length, shortfall: Math.max(0, 3 - rows.length) };
  });
  const published = cases.filter(c => c.published);
  const totals = Object.fromEntries(['1', '2', '3', '4', 'lower-bound', 'mixed', 'unconfirmed'].map(group =>
    [group === 'lower-bound' ? 'C5+' : group.length === 1 ? 'C' + group : group,
      published.filter(c => c.group === group).length]));
  const screens = round.screens.map(row => {
    const item = makeWorkshopCase(challengeCases.find(c => c.caseId === row.caseId));
    const reply = item.replies.find(r => r.id === row.replyId);
    const f = workshopFixture(item, reply);
    const draft = proposeOracle(item).replies.find(r => r.id === reply.id);
    if (fingerprint(reply.reference) !== row.referenceKey || Object.entries(draft.expected)
      .some(([field, expected]) => reply.reference[field]?.status !== expected)) {
      throw new Error('Changed discovery reference.');
    }
    const stage = recordedStage(row.stage, reply.id, 'tester', makeTestingRequest(f));
    const checks = evaluateSavedReply(f, stage.answer, {}, f.assessment.evaluator).checks;
    return { caseId: item.caseId, reply: reply.id, expected: draft.overall, differences: checks.filter(c => c.methods.withChecks.status !== c.reference.status).map(c => c.field) };
  });
  const discovery = challengeCases.map(({ caseId }) => {
    const pair = cases.find(c => c.caseId === caseId);
    const first = pair ? pair.evidence.map(row => ({ reply: row.replyId, differences: row.profiles[1].differences }))
      : screens.filter(s => s.caseId === caseId);
    return { caseId, replies: new Set(first.map(r => r.reply)).size,
      initialDifferences: first.filter(r => r.differences.length).map(r => r.reply),
      comparison: pair?.group ?? null, inMenu: Boolean(pair?.published) };
  });
  const revisions = (await recordedExperiments(runs)).filter(r => ['validation', 'matched'].includes(r.trial))
    .map(r => ({ reply: r.replyId, trial: r.trial, verdict: r.headline.verdict, differences: r.differences,
      projection: r.projection, review: r.review ? { status: r.review.status, analysis: r.review.analysis.status,
        conflicts: r.review.checks.filter(c => c.referenceConflict).map(c => c.field),
        reliabilityWarning: r.review.analysis.reliabilityWarning } : null, cost: r.cost, tokenChange: r.tokenChange, timeChange: r.timeChange }));
  const calls = [...round.trials, ...round.research, ...round.validation, ...round.matched,
    ...[...round.reviews, ...round.experimentReviews].flatMap(row => row.controls)].flatMap(r => r.stages).concat(round.screens.map(r => r.stage));
  const attempts = [...calls, ...round.stops];
  const usage = { completed: calls.length, stopped: round.stops.length, missingUsage: attempts.filter(r => !r.usage).length,
    recordedTokens: attempts.reduce((s, r) => s + (r.usage?.total ?? 0), 0),
    peak: Math.max(...calls.map(r => r.usage.total)), elapsedMs: attempts.reduce((s, r) => s + (r.elapsedMs ?? 0), 0), replayCalls: 0 };
  return { totals, targets, cases, discovery, screens, revisions, stops: round.stops, usage };
}

if (import.meta.main) {
  const report = await roundReport();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Published Workshop pairs', report.totals);
    console.table(report.targets);
    console.table(report.cases.map(({ caseId, group, status, reviewed, published }) =>
      ({ caseId, group, oracle: status, RP1: reviewed.join(', ') || 'No paired review', published })));
    console.table(report.revisions.map(({ reply, trial, verdict, differences, projection, review }) =>
      ({ reply, trial, verdict, differences: differences.join(', '), projection, RP1: review?.conflicts.length ? 'Reference disputed' : review?.status ?? 'Not run' })));
    console.table(report.discovery.map(({ caseId, replies, initialDifferences, comparison, inMenu }) =>
      ({ challenge: caseId, replies, TP1: initialDifferences.join(', ') || 'No mismatch',
        comparison: comparison ?? 'Screen only', inMenu })));
    for (const row of report.cases.flatMap(c => c.evidence)) {
      for (const profile of row.profiles) if (profile.review?.reliabilityWarning) {
        console.log(row.replyId, profile.profile, profile.review.reliabilityWarning);
      }
    }
    console.log('New research calls only', report.usage);
  }
}
