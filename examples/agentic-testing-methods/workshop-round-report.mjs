import { testComplexityLabel } from './case-complexity.mjs';
import contingencies from './workshop-contingencies.json' with { type: 'json' };
import transfers from './workshop-transfers.json' with { type: 'json' };
import round from './workshop-round.json' with { type: 'json' };
import { workshopCases, workshopFixture, makeWorkshopCase, clarifiedCrewPair, transferredCases,
  identificationCases, followups, revisions as revisionCases, changeCases, trainerControl } from './workshop-cases.mjs';
import { pairedProfiles } from './paired-profiles.mjs';
import { formatRevision, perCallLimit, profileOutputLimit } from './profile-policy.mjs';
import { challengeCases } from './workshop-round.mjs';
import { compareWorkshop, fixtureVersion, workshopCapturesWithReviews, replayWorkshops, workshopComplexity,
  recordedStage, replayCrewClarification } from './workshop-run.mjs';
import { makeTestingRequest, evaluateSavedReply } from './testing-profile.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { recordedExperiments } from './workshop-limits.mjs';
import { fingerprint } from './review-evidence.mjs';

function assessment(run, proposal) {
  const reply = proposal.replies.find(r => r.id === run.replyId);
  if (!reply || Object.entries(reply.expected).some(([field, expected]) =>
    run.reference[field]?.status !== expected)) throw new Error('The reference and review draft disagree.');
  return { id: run.id, trial: run.trial, replyId: reply.id, expected: reply.overall, profiles: run.results.map((r, i) => {
    const review = r.baselineReview;
    const expected = reply.profiles['TP' + i];
    const actual = r.headline.verdict.toUpperCase();
    const differences = [
      ...(r.baseline.decision.status !== reply.expected.decision ? ['decision'] : []),
      ...(i ? r.checks.filter(c => c.verdict.status !== reply.expected[c.field]).map(c => c.field) : []),
    ];
    return { profile: 'TP' + i, expected, actual, differences, inScopeCorrect: actual === expected && !differences.length,
      wholeReplyCorrect: actual === reply.overall, cost: r.cost.standalone,
      review: review ? { status: review.status, analysis: review.analysis.status,
        disagreements: review.checks.filter(c => c.reason).map(c => c.field),
        reliability: review.analysis.diagnosis?.reliability.conclusion, adequacy: review.analysis.diagnosis?.adequacy.conclusion,
        reliabilityWarning: review.analysis.reliabilityWarning,
        conflicts: review.checks.filter(c => c.referenceConflict).map(c => c.field) } : null };
  }) };
}

function measure(calls, stops = []) {
  const attempts = [...calls, ...stops];
  const elapsed = stages => stages.reduce((sum, s) => sum + (s.elapsedMs ?? 0), 0);
  return { completed: calls.length, stopped: stops.length, missingUsage: attempts.filter(s => !s.usage).length,
    recordedTokens: attempts.reduce((sum, s) => sum + (s.usage?.total ?? 0), 0),
    peak: Math.max(0, ...attempts.map(s => s.usage?.total ?? 0)),
    completedElapsedMs: elapsed(calls), stoppedElapsedMs: elapsed(stops), elapsedMs: elapsed(attempts), replayCalls: 0 };
}

function batchUsage(batch) {
  const testing = batch.trials.flatMap(t => t.stages);
  const reviews = batch.reviews.flatMap(r => r.controls.flatMap(c => c.stages));
  return {
    testing: measure(testing, batch.stops.filter(s => !s.role.startsWith('result-'))),
    rp1: measure(reviews, batch.stops.filter(s => s.role.startsWith('result-'))),
    total: measure([...testing, ...reviews], batch.stops), stops: batch.stops,
  };
}

// The first trainer message and TP2-only searches are available for audit
// without allowing them to set a menu level or inflate paired counts.
async function transferReport(runs) {
  const { settings, trials, development, screens, stops } = transfers;
  if (settings.formatRevision !== formatRevision || settings.perCallLimit !== perCallLimit
    || settings.outputLimit !== profileOutputLimit || settings.retries !== 0 || settings.temperature !== 0) {
    throw new Error('Changed transfer settings.');
  }
  const items = [...workshopCases, ...transferredCases, trainerControl, ...identificationCases, ...followups, ...revisionCases, ...changeCases];
  const resolve = (id, replyId) => {
    const item = items.find(c => c.caseId === id);
    const saved = item?.replies.find(r => r.id === replyId);
    if (!saved) throw new Error('Unknown transfer reply.');
    return { item, saved };
  };
  const all = [...trials, ...development, ...screens];
  const seen = new Set();
  for (const t of all) {
    const { item, saved } = resolve(t.caseId, t.replyId);
    if (seen.has(t.replyId) || proposeOracle(item).revision !== t.revision
      || t.fixtureVersion !== fixtureVersion || t.referenceKey !== fingerprint(saved.reference)
      || t.stages.some(s => s.formatRevision !== formatRevision)) throw new Error('Changed or duplicate transfer.');
    seen.add(t.replyId);
  }
  const original = await replayWorkshops(development, resolve);
  const scored = run => assessment(run, proposeOracle(resolve(run.caseId, run.replyId).item));
  const screened = [];
  for (const t of screens) {
    const { item, saved } = resolve(t.caseId, t.replyId);
    let i = 0;
    const run = await compareWorkshop('screen-' + t.replyId, item, saved, 'captured', null,
      (role, input) => recordedStage(t.stages[i++], t.replyId, role, input),
      pairedProfiles.slice(0, 3).map(p => p.id));
    if (i !== t.stages.length || run.status !== 'complete') throw new Error('Invalid TP2 screen.');
    run.trial = t.trial;
    screened.push(scored(run));
  }
  const paired = runs.filter(r => trials.some(t => t.replyId === r.replyId && t.trial === r.trial)).map(scored);
  if (paired.length !== trials.length) throw new Error('Missing transfer comparison.');
  return { paired, development: original.map(scored), screened,
    usage: measure(all.flatMap(t => t.stages), stops), stops };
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
    return { level: testComplexityLabel(level), observed: rows.length, reviewedPairs: rows.filter(r => r.reviewed.length).length,
      confirmed: rows.filter(r => r.status === 'Confirmed').length, shortfall: Math.max(0, 3 - rows.length) };
  });
  const published = cases.filter(c => c.published);
  const totals = Object.fromEntries(['1', '2', '3', '4', 'lower-bound', 'mixed', 'unconfirmed'].map(group =>
    [group === 'lower-bound' ? 'TC5+' : group.length === 1 ? testComplexityLabel(group) : group,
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
  // The three targeted pairs are separate from the earlier discovery sample.
  // Each saved tester call is charged once even when all three profiles used it.
  const contingency = batchUsage(contingencies);
  const alternative = await replayCrewClarification();
  const clarification = alternative ? { ...batchUsage(contingencies.clarification),
    source: alternative.originalReplyId, answer: alternative.answer,
    evidence: assessment(alternative, proposeOracle(clarifiedCrewPair())) } : null;
  return { totals, targets, cases, discovery, screens, revisions, stops: round.stops, transfers: await transferReport(runs),
    usage: measure(calls, round.stops), contingency, clarification };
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
    const controls = report.cases.flatMap(c => c.evidence).filter(r => r.trial === 'contingency');
    console.table(controls.map(r => ({ reply: r.replyId, draft: r.expected,
      ...Object.fromEntries(r.profiles.map(p => [p.profile, p.actual])),
      RP1: r.profiles.slice(1).map(p => p.profile + ' ' + (p.review?.conflicts.length ? 'disputed'
        : p.review?.status ?? 'not reviewed')).join(' · ') })));
    console.log('Targeted contingency calls', report.contingency);
    console.log('Classification transfers and follow-up questions');
    console.table(['paired', 'development', 'screened'].flatMap(group => report.transfers[group].map(r => ({
      group, reply: r.replyId, draft: r.expected, ...Object.fromEntries(r.profiles.map(p => [p.profile, p.actual])),
      fieldErrors: r.profiles.flatMap(p => p.differences.map(d => p.profile + ' ' + d)).join(', '),
    }))));
    console.log('Transfer calls', report.transfers.usage);
    if (report.clarification) {
      console.log('Separate wording check · no additional case', report.clarification.total);
      console.table(report.clarification.evidence.profiles.map(p => ({ profile: p.profile, actual: p.actual,
        differences: p.differences.join(', '), RP1: p.review?.conflicts.length ? 'disputed' : p.review?.status ?? 'Not run' })));
    }
    console.log('Earlier verification round only', report.usage);
  }
}
