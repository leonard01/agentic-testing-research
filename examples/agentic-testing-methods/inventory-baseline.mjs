import { compareProfiles, testingProfiles } from './paired-profiles.mjs';
import { profileNames } from './profile-catalogue.mjs';
import { resultReviewTarget, reviewResult } from './result-verification.mjs';
import { inventoryAgent, inventoryVersion } from './inventory.mjs';
import { baselines, inventoryAssessment } from './inventory-fixtures.mjs';

// Preserve the original six-profile baseline and its captured review histories.
export const names = profileNames.slice(0,6);
export async function compareTrace(fixture, invoke) {
  const results = await compareProfiles(fixture, invoke, testingProfiles.slice(0,names.length).map(p => p.id));
  return { id: fixture.id, replyId: fixture.id, caseId: fixture.caseId, mode: 'captured',
    request: { agent: inventoryAgent, fixtureVersion: inventoryVersion, input: fixture.input,
      requirements: fixture.requirements, expectedDecision: fixture.expectedDecision },
    answer: fixture.answer, reference: fixture.reference, revision: fixture.revision, results };
}

export async function runBaseline(invoke, { fixtures = baselines, reviews = true, parallel = false } = {}) {
  // Keep each case on one lane to preserve the shared solver and review history.
  const groups = parallel ? Object.values(Object.groupBy(fixtures, f=>f.caseId)) : [fixtures];
  async function eachCase(visit) {
    const queue = [...groups];
    async function lane() {
      while (queue.length) for (const f of queue.shift()) await visit(f);
    }
    const completed = await Promise.allSettled([lane(),lane()]);
    const error = completed.find(r=>r.status === 'rejected');
    if (error) throw error.reason;
  }
  const byFixture = new Map();
  await eachCase(async f => {
    byFixture.set(f, await compareTrace(f, (role, input, arm) => invoke(f, role, input, arm)));
  });
  const runs = fixtures.map(f=>byFixture.get(f));
  if (!reviews) return runs;
  await eachCase(async fixture => {
    const run = byFixture.get(fixture);
    for (const [index, result] of run.results.entries()) {
      if (result.headline.cannotComplete) continue;
      const target = r => resultReviewTarget({ ...r, ...r.results[index], capturedLive: true }, r.id, inventoryAssessment);
      const history = runs.filter(r => r.caseId === run.caseId).map(target);
      const f = fixtures.find(item => item.id === run.id);
      result.baselineReview = await reviewResult(target(run), ({ role, input }) =>
        invoke(f, role, input, role === 'result-reviewer' ? 'blind' : names[index]), { history });
    }
  });
  return runs;
}
