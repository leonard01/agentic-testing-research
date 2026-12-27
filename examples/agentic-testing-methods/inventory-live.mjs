import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { completion } from './blind-spot-workflow.mjs';
import { compareProfiles, pairedProfiles } from './paired-profiles.mjs';
import { runTP4, runTP4b, compactAdjudication } from './tp4.mjs';
import { resultReviewTarget, reviewResult } from './result-verification.mjs';
import { liveSubject } from './inventory-agent.mjs';
import { exercises } from './inventory-controls.mjs';
import { audit } from './inventory-audit.mjs';
import { inventoryAgent, inventoryVersion } from './inventory.mjs';
import { inventoryAssessment, baselines } from './inventory-fixtures.mjs';
import { names } from './inventory-baseline.mjs';

export function livePlan(body) {
  if (body?.confirmLive !== true || !['subject','assessment'].includes(body.mode)) throw new Error('Confirm live execution.');
  if (body.mode === 'subject') {
    if (!Object.hasOwn(exercises, body.exercise)) throw new Error('Unknown exercise.');
    return { scenario: exercises[body.exercise] };
  }
  const fixture = baselines.find(f => f.id === body.replyId);
  const index = names.indexOf(body.profile);
  if (!fixture || index < 0 || typeof body.review !== 'boolean') throw new Error('Select an exact trace and profile.');
  return { fixture, index, review: body.review };
}

export async function liveInventory(plan, adapter, reviewAdapter, checkpoint = () => {}) {
  const { fixture, scenario, index, review } = plan;
  const calls = [];
  const save = stage => {
    const { id, role, input, answer, settings, usage, dispatched, stop, elapsedMs } = stage;
    calls.push({ id, role: role ?? 'subject', input, answer, settings, usage, dispatched, stop, elapsedMs });
    checkpoint(calls);
  };
  if (scenario) {
    const trace = await liveSubject(scenario, adapter, save);
    return { source: 'Fresh model agent', scenario, trace, audit: audit(scenario, trace), calls,
      reference: null, review: null };
  }
  if (review && !reviewAdapter?.run) throw new Error('A review adapter is required.');
  const invoke = async (role, input) => {
    const a = role.startsWith('result-') ? reviewAdapter : adapter;
    const stage = await completion(a, { id: randomUUID(), role, input, timeoutMs: 300000 });
    save(stage);
    return stage;
  };
  let result;
  if (index < 4) {
    [result] = await compareProfiles(fixture, invoke, [pairedProfiles[index].id]);
  } else {
    const execute = index === 4 ? runTP4 : runTP4b;
    result = await execute(fixture, invoke, compactAdjudication);
    const [decision] = await compareProfiles(fixture, invoke, [pairedProfiles[0].id]);
    result.baseline = decision.baseline;
    result.referenceDecision = fixture.reference.decision;
    result.differences = result.errors;
  }
  const record = { id: randomUUID(), mode: 'live', replyId: fixture.id, caseId: fixture.caseId,
    request: { input: fixture.input, agent: inventoryAgent, fixtureVersion: inventoryVersion, requirements: fixture.requirements },
    answer: fixture.answer, reference: fixture.reference, revision: fixture.revision, ...result };
  if (review && !result.headline.cannotComplete) {
    const target = resultReviewTarget(record, record.id, inventoryAssessment);
    record.verification = await reviewResult(target, ({ role, input }) => invoke(role, input));
  }
  return { source: 'Fresh testing of prepared trace', record, calls };
}

export async function saveInventoryRun(plan, adapter, reviewAdapter) {
  const id = randomUUID();
  const dir = new URL('../../.agentic-testing-local/inventory-runs/' + id + '/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  const save = (name, value) => writeFileSync(new URL(name + '.json', dir),
    JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
  const report = await liveInventory(plan, adapter, reviewAdapter,
    calls => save(String(calls.length), calls.at(-1)));
  save('result', report);
  return { id, ...report };
}
