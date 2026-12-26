import { readFileSync } from 'node:fs';
import { fingerprint } from './review-evidence.mjs';
import { formatRevision, perCallLimit, profileOutputLimit } from './profile-policy.mjs';
import { workshopCases, makeWorkshopCase } from './workshop-cases.mjs';
import { challengeCases } from './workshop-round.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { compareWorkshop, fixtureVersion, recordedStage, replayWorkshops } from './workshop-run.mjs';
import { roundReport } from './workshop-round-report.mjs';

// This is a separate, fixed-size study. A repeat cannot add a case to the menu.
const candidates = ['ws-depot', 'ws-festival', 'ws-advance', 'ws-spare'];
const items = candidates.map(id => workshopCases.find(c => c.caseId === id)
  ?? makeWorkshopCase(challengeCases.find(c => c.caseId === id)));
const resolve = (caseId, replyId) => {
  const item = items.find(c => c.caseId === caseId);
  const saved = item?.replies.find(r => r.id === replyId);
  if (!saved) throw new Error('Unknown Workshop repeat.');
  return { item, saved };
};

function costs(stages) {
  return { calls: stages.length, missingUsage: stages.filter(s => !s.usage).length,
    tokens: stages.reduce((sum, s) => sum + (s.usage?.total ?? 0), 0),
    elapsedMs: stages.reduce((sum, s) => sum + s.elapsedMs, 0) };
}

function observation(run) {
  const profiles = run.results.map(({ headline, differences, cost }, index) => ({
    profile: 'TP' + index, verdict: headline.verdict, assessment: headline.assessment,
    differences, standalone: cost.standalone,
  }));
  return { trial: run.trial, replyId: run.replyId, reference: run.results[0].headline.referenceStatus,
    reconciled: run.results[3].stages.some(s => s.role === 'reconciler'), profiles };
}

const issue = p => p.differences.length > 0 || p.wholeReplyCorrect === false ||
  ['False pass', 'False fail'].includes(p.assessment);

// On complete paired trials, a miss on the immediately preceding profile
// is enough to investigate. Keep the next profile's performance separate.
export function progression(observations) {
  const keys = rows => rows.map(o => o.replyId + '/' + o.trial);
  const tp2 = observations.filter(o => issue(o.profiles[2]));
  return { forTP3: keys(tp2),
    correctOnTP3: keys(tp2.filter(o => !issue(o.profiles[3]))),
    reviewTP3: keys(observations.filter(o => issue(o.profiles[3]))) };
}

// A reviewer sees the first tester's answer. Count distinct inputs too, so
// differences downstream don't automatically imply different sampling.
function stageVariation(trials) {
  const groups = new Map();
  for (const { replyId, stages } of trials) for (const stage of stages) {
    const key = replyId + '/' + stage.role;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(stage);
  }
  return [...groups].map(([stage, rows]) => ({ stage, calls: rows.length,
    inputs: new Set(rows.map(r => r.inputKey)).size,
    answers: new Set(rows.map(r => fingerprint(r.answer))).size }));
}

async function replayIncomplete(t) {
  const { item, saved } = resolve(t.caseId, t.replyId);
  const id = t.replyId + '-' + t.trial;
  let i = 0;
  const run = await compareWorkshop(id, item, saved, 'captured', null,
    (role, input) => recordedStage(t.stages[i++], id, role, input));
  if (run.status !== 'incomplete' || i !== t.stages.length || t.fixtureVersion !== fixtureVersion
    || fingerprint(saved.reference) !== t.referenceKey) throw new Error('Changed incomplete Workshop trial.');
  return { replyId: t.replyId, trial: t.trial, roles: t.stages.map(s => s.role),
    unresolved: run.results[1].checks.filter(c => c.verdict.status === 'UNASSESSABLE')
      .map(c => ({ field: c.field, reason: c.verdict.reason })) };
}

export async function repeatReport(archive = JSON.parse(readFileSync(new URL('./workshop-repeats.json', import.meta.url)))) {
  const { settings, trials, incomplete, stops } = archive;
  if (settings.formatRevision !== formatRevision || settings.outputLimit !== profileOutputLimit
    || settings.perCallLimit !== perCallLimit || settings.retries !== 0 || settings.temperature !== 0) {
    throw new Error('Workshop repeat settings changed.');
  }
  const pending = new Set(items.flatMap(c => c.replies.flatMap(r =>
    Array.from({ length: 5 }, (_, i) => r.id + '-repeat-' + (i + 1)))));
  for (const t of [...trials, ...incomplete]) {
    const { item } = resolve(t.caseId, t.replyId);
    if (!pending.delete(t.replyId + '-' + t.trial) || proposeOracle(item).revision !== t.revision
      || t.stages.some(s => s.formatRevision !== formatRevision)) throw new Error('Duplicate or changed Workshop repeat.');
  }
  if (pending.size) throw new Error('Missing Workshop repeat.');
  const runs = await replayWorkshops(trials, resolve);
  const cases = items.map(item => {
    const fresh = runs.filter(r => r.caseId === item.caseId);
    const observations = fresh.map(observation);
    const profiles = ['TP0', 'TP1', 'TP2', 'TP3'].map((profile, index) => {
      const rows = observations.map(o => o.profiles[index]);
      return { profile, affectedTrials: rows.filter(issue).length, completed: rows.length,
        falsePasses: rows.filter(r => r.assessment === 'False pass').length,
        falseFails: rows.filter(r => r.assessment === 'False fail').length,
        fields: rows.flatMap((r, i) => r.differences.map(field =>
          ({ trial: fresh[i].trial, reply: fresh[i].replyId, field }))),
        standalone: rows.reduce((sum, r) => ({ calls: sum.calls + r.standalone.calls,
          tokens: sum.tokens + r.standalone.tokens, elapsedMs: sum.elapsedMs + r.standalone.elapsedMs }),
        { calls: 0, tokens: 0, elapsedMs: 0 }) };
    });
    return { caseId: item.caseId, revision: proposeOracle(item).revision,
      progression: progression(observations), profiles, observations };
  });
  const previous = (await roundReport()).cases.flatMap(c => c.evidence)
    .filter(row => !['transfer', 'identify'].includes(row.trial));
  const stages = trials.flatMap(t => t.stages);
  return { settings, cases, variation: stageVariation(trials), completed: costs(stages),
    incomplete: await Promise.all(incomplete.map(replayIncomplete)),
    previous: { comparisons: previous.length, ...progression(previous) },
    total: costs([...stages, ...incomplete.flatMap(t => t.stages), ...stops]), stops, replayCalls: 0 };
}

if (import.meta.main) {
  const report = await repeatReport();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Comparisons with at least one issue against the draft, by profile. TP0 checks only the decision.');
    console.table(report.cases.map(c => ({ case: c.caseId, ...Object.fromEntries(c.profiles.map(p =>
      [p.profile, p.affectedTrials + '/' + p.completed])), forTP3: c.progression.forTP3.length,
      correctOnTP3: c.progression.correctOnTP3.length, reviewTP3: c.progression.reviewTP3.length })));
    const varied = report.variation.filter(s => s.answers > 1);
    console.log('Reply and role combinations with different answers', varied.length, 'of', report.variation.length);
    if (varied.length) console.table(varied);
    console.log('Recorded costs including interruptions', report.total, 'Replay calls', report.replayCalls);
  }
}
