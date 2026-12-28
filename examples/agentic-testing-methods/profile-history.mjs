import { isDeepStrictEqual } from 'node:util';
import { compareProfiles, pairedProfiles, testingProfiles } from './paired-profiles.mjs';
import { formatAssessment, formatRevision } from './profile-policy.mjs';
import { compactAdjudication, simpleAdjudication } from './tp4.mjs';
import { checkedAdjudication } from './profile-calculation.mjs';

// Supplement the original four-column history without changing its TC evidence.
// Replay the exact recorded inputs through the current scorer, never the provider.
export async function withProfileHistory(complexity, history, fixtureFor) {
  const historyByProfile = testingProfiles.map((_, i) =>
    complexity.historyByProfile?.[i] ?? complexity.profiles[i]?.issues ?? []);
  for (const run of history) {
    if (run.caseId !== complexity.caseId || run.mode !== 'live' || run.subject || !run.reference) continue;
    for (const result of run.results ?? []) {
      const index = testingProfiles.findIndex(p => p.id === result.profile.id);
      const compactFormulas=result.profile.adjudication===simpleAdjudication?simpleAdjudication:
        result.profile.adjudication===checkedAdjudication;
      if (index < pairedProfiles.length || (!compactFormulas && result.profile.adjudication !== (testingProfiles[index].adjudication ?? compactAdjudication))
          || result.headline.cannotComplete || result.verification?.checks?.some(c => c.referenceConflict)) continue;
      const fixture = fixtureFor(run.replyId);
      if (!fixture || !isDeepStrictEqual(fixture.answer, run.answer)
          || !isDeepStrictEqual(fixture.reference, run.reference)) continue;
      let next = 0;
      const replay = (role, input) => {
        const stage = result.stages[next++];
        const expected = stage?.formatRevision === formatRevision ? formatAssessment(input) : input;
        if (!stage?.usable || stage.role !== role || (stage.formatRevision && stage.formatRevision !== formatRevision)
            || !isDeepStrictEqual(stage.input, expected)) {
          throw new Error('Saved stage does not match the current request.');
        }
        return stage;
      };
      let checked;
      try {
        [checked] = await compareProfiles(fixture, replay, [result.profile.id],{compactFormulas});
      } catch {
        continue; // A stale or incomplete recording is not a verification error.
      }
      if (checked.headline.cannotComplete || next !== result.stages.length
          || checked.profile.evaluator !== result.profile.evaluator) continue;
      const add = (field, assessment) => historyByProfile[index].push({ id: run.id, replyId: run.replyId, field, assessment });
      if (['False pass', 'False fail'].includes(checked.headline.assessment)) add('result', checked.headline.assessment);
      for (const { field, verdict } of checked.checks) {
        if (checked.differences.includes(field)) add(field, verdict.status === 'PASS' ? 'False pass' : 'False fail');
      }
    }
  }
  return { ...complexity, historyByProfile };
}
