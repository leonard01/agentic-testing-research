import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { completion } from './blind-spot-workflow.mjs';
import fixtures from './pf3-evidence-fixtures.json' with { type: 'json' };
import { developmentCases } from './pf3-evidence-cases.mjs';
import { runEvidenceComparison, runFrozenTrial, summarizeTrial } from './pf3-evidence-trial.mjs';
import { evidenceRevision } from './pf3-evidence-revision.mjs';
import { makeBatchAuditRequest, makeBlindBatchReview, scoreBlindBatch } from './pf3-evidence-audit.mjs';
import { readEvidenceRun } from './pf3-evidence-report.mjs';
import { runEvidenceStage } from './pf3-evidence-transport.mjs';

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const frozenRevision = 'da04781dc792d0f74aee4daa178aad02de455f09';
const budgets = {
  baseline: { trials: 5, maxRoleCalls: 20 },
  retest: { trials: 5, maxRoleCalls: 15 },
  controls: { trials: 6, maxRoleCalls: 42 },
  audit: { trials: 0, maxRoleCalls: 2 },
};

if (import.meta.main) {
  const [mode, adapterPath, privateDirectory, confirmation, baselineDirectory, ...moreDirectories] = process.argv.slice(2);
  const plan = budgets[mode];
  assert(plan && adapterPath && privateDirectory && confirmation === '--confirm-live',
    'Usage: node pf3-evidence-live.mjs <baseline|retest|controls|audit> <local adapter> <private output directory> --confirm-live [source run directories]');
  const output = pathToFileURL(resolve(privateDirectory) + '/');
  assert(!existsSync(output), 'Use a new output directory for this experiment.');
  const adapter = (await import(pathToFileURL(resolve(adapterPath)).href)).default;
  assert(typeof adapter?.run === 'function' && typeof adapter?.preview === 'function');
  const tokenLimit = 20_000;
  const timeoutMs = 90_000;
  assert.deepEqual(adapter.evidenceLimits, { tokenLimit, timeoutMs }, 'Use the configured experiment adapter with the declared limits.');
  const fixture = fixtures[0];
  assert.equal(fixture.id, 'credit-batch-1');
  const readBaseline = (name) => JSON.parse(readFileSync(resolve(baselineDirectory, name + '.json'), 'utf8'));
  if (mode === 'retest') {
    assert(baselineDirectory && readBaseline('finished'));
    const original = readBaseline('manifest');
    assert.equal(original.mode, 'baseline');
    assert.equal(original.fixtureHash, hash(fixture));
    assert.equal(original.frozenRevision, frozenRevision);
  }
  const { model, temperature, max_tokens } = adapter.preview({ instructions: 'Settings preview.' }, 1024);
  assert(model && max_tokens === 1024);
  const pacingMs = Number(process.env.PF3_EVIDENCE_PACING_MS ?? 4500);
  assert(Number.isSafeInteger(pacingMs) && pacingMs >= 0 && pacingMs <= 60_000);
  const maxTransportRetries = 1;
  const retryDelayMs = 15_000;
  const evidenceOutputLimit = 2048;
  const maximumCalls = (1 + maxTransportRetries) * plan.maxRoleCalls;
  const startedUtc = new Date().toISOString();
  mkdirSync(output, { recursive: true });
  const save = (name, value) => writeFileSync(new URL(name + '.json', output), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
  const audited = mode === 'audit' ? [baselineDirectory, ...moreDirectories].filter(Boolean).flatMap(readEvidenceRun) : [];
  const inputs = mode === 'controls' ? developmentCases.slice(1)
    : mode === 'audit' ? developmentCases.filter(({ fixture }) => audited.some(({ replyId }) => replyId === fixture.id))
      : [developmentCases[0]];
  if (mode === 'audit') assert(inputs.length, 'Supply saved development run directories for the batch review.');
  else assert.equal(mode === 'controls' ? inputs.length : 5, plan.trials);
  if (mode === 'retest') {
    const prior = readBaseline('manifest').settings;
    assert.deepEqual([model, temperature, max_tokens], [prior.model, prior.temperature, prior.max_tokens]);
  }
  save('manifest', { mode, ...plan, maximumCalls, startedUtc, frozenRevision, evidenceRevision, fixtures: inputs.map((item) => item.fixture),
    fixtureHash: hash(fixture),
    settings: { model, temperature, max_tokens, adapterRetries: 0, maxTransportRetries, perCallLimit: tokenLimit,
      evidenceOutputLimit, timeoutMs, pacingMs, retryDelayMs } });
  let calls = 0;
  let roles = 0;
  const invoke = async (role, input) => {
    const outputLimit = role.startsWith('evidence-') || role.startsWith('batch-') ? evidenceOutputLimit : max_tokens;
    const settings = adapter.preview(input, outputLimit);
    assert.deepEqual([settings.model, settings.temperature, settings.max_tokens], [model, temperature, outputLimit]);
    assert(roles < plan.maxRoleCalls, 'Role budget exhausted.');
    roles++;
    return runEvidenceStage(async () => {
      assert(calls < maximumCalls, 'Completion budget exhausted.');
      if (calls) await pause(pacingMs);
      calls++;
      return completion(adapter, { id: randomUUID(), role, input, outputLimit, tokenLimit, timeoutMs });
    }, { wait: pause, retryDelayMs, save(stage) {
      save('call-' + calls, stage);
      console.log('Call', calls, role, stage.stop, stage.usage?.total ?? 'unknown tokens', stage.retryOf ? 'transport retry' : '');
    } });
  };
  if (mode === 'audit') {
    const blindStage = await invoke('batch-reviewer-blind', makeBlindBatchReview(audited));
    const blind = scoreBlindBatch(audited, blindStage);
    save('blind-judgments', blind);
    if (blindStage.usable) await invoke('batch-reviewer-evidence', makeBatchAuditRequest(audited, blind));
  }
  for (let trial = 1; trial <= plan.trials; trial++) {
    const input = mode === 'controls' ? inputs[trial - 1] : inputs[0];
    const stages = mode === 'baseline' ? await runFrozenTrial(input.fixture, invoke)
      : await runEvidenceComparison(input, invoke, mode === 'retest' ? readBaseline('trial-' + trial).stages : undefined);
    save('trial-' + trial, { trial, replyId: input.fixture.id, caseId: input.fixture.caseId, parentId: stages.baselinePair[0].id,
      stages, checks: stages.checks ?? summarizeTrial(input.fixture, stages) });
  }
  save('finished', { finishedUtc: new Date().toISOString(), calls, roles });
}
