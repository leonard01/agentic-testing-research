import assert from 'node:assert/strict';
import { compareProfiles } from './paired-profiles.mjs';
import { compactAdjudication, runTP4, runTP4b } from './tp4.mjs';
import { matchesAssessment } from './profile-policy.mjs';
import { resultReviewTarget, reviewResult } from './result-verification.mjs';
import { inventoryAgent, inventoryVersion } from './inventory.mjs';
import { baselines, inventoryAssessment } from './inventory-fixtures.mjs';

export const names = ['TP0','TP1','TP2','TP3','TP4a','TP4b'];
export async function compareTrace(fixture, invoke) {
  const results = await compareProfiles(fixture, invoke);
  for (const [arm, execute] of [['TP4a', runTP4], ['TP4b', runTP4b]]) {
    const result = await execute(fixture, (role, input) => {
      if (role === 'tester' || role === 'independent') {
        const stage = results[3].stages.find(s => s.role === role);
        assert.ok(stage && matchesAssessment(stage, input), 'Mismatched shared assessment');
        return { ...stage, reused: true, dispatched: 0 };
      }
      return invoke(role, input, arm);
    }, compactAdjudication);
    results.push({ ...result, baseline: results[1].baseline,
      referenceDecision: fixture.reference.decision, differences: result.errors });
  }
  return { id: fixture.id, replyId: fixture.id, caseId: fixture.caseId, mode: 'captured',
    request: { agent: inventoryAgent, fixtureVersion: inventoryVersion, input: fixture.input,
      requirements: fixture.requirements, expectedDecision: fixture.expectedDecision },
    answer: fixture.answer, reference: fixture.reference, revision: fixture.revision, results };
}

export async function runBaseline(invoke, { fixtures = baselines, reviews = true } = {}) {
  const runs = [];
  for (const f of fixtures) {
    const run = await compareTrace(f, (role, input, arm) => invoke(f, role, input, arm));
    runs.push(run);
  }
  if (!reviews) return runs;
  for (const run of runs) {
    for (const [index, result] of run.results.entries()) {
      if (result.headline.cannotComplete) continue;
      const target = r => resultReviewTarget({ ...r, ...r.results[index], capturedLive: true }, r.id, inventoryAssessment);
      const history = runs.filter(r => r.caseId === run.caseId).map(target);
      const f = fixtures.find(item => item.id === run.id);
      result.baselineReview = await reviewResult(target(run), ({ role, input }) =>
        invoke(f, role, input, role === 'result-reviewer' ? 'blind' : names[index]), { history });
    }
  }
  return runs;
}
