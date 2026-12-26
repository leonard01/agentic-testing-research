import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordedComparisons, runPairedTrial } from './tp4-paired.mjs';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { extendedTimeoutMs, pilotCases, pilotRows, replayPilot, runPilot } from './tp4-pilot.mjs';

export async function recordedPilot() {
  const archive = JSON.parse(readFileSync(new URL('./tp4-captures.json', import.meta.url)));
  const reruns = JSON.parse(readFileSync(new URL('./tp4-reruns.json', import.meta.url)));
  if (!isDeepStrictEqual(archive.settings, reruns.settings)) throw new Error('Mismatched TP4 pilot defaults.');
  archive.trials.push(...reruns.trials);
  return { ...await replayPilot(archive), comparisons: await recordedComparisons() };
}

async function main(args) {
  const options = args.filter(a => a !== '--json');
  let report;
  if (options.length) {
    const [live, module, name, argument] = options;
    if (options.length === 4 && live === '--live' && module.startsWith('--adapter=') && module.slice(10)
        && ['TP4a', 'TP4b'].includes(name)) {
      const adapter = (await import(pathToFileURL(resolve(module.slice(10))).href)).default;
      const dir = new URL('../../.agentic-testing-local/tp4/', import.meta.url);
      mkdirSync(dir, { recursive: true });
      const id = randomUUID();
      const trial = await runPairedTrial(adapter, argument, name, data => {
        const path = new URL(id + '-' + data.calls.length + '.json', dir);
        writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
        console.error('Saved checkpoint', path.href);
      });
      return console.log(JSON.stringify(args.includes('--json') ? trial : {
        profile: name, replyId: argument, status: trial.referenceStatus, expected: trial.expected,
        verdict: trial.result.headline, problem: trial.result.problem, cost: trial.result.cost,
      }, null, 2));
    }
    if (options.length < 3 || options.length > 4 || (argument !== undefined && argument !== '--extended-timeout')
        || live !== '--live' || !module.startsWith('--adapter=') || !module.slice(10)
        || !pilotCases.includes(name)) {
      throw new Error('Use --json for replay, or --live --adapter=<trusted module path> ws-premium [--extended-timeout] for the eligible pair, or --live --adapter=<trusted module path> TP4a|TP4b <reply-id> for a paired trial.');
    }
    const adapter = (await import(pathToFileURL(resolve(module.slice(10))).href)).default;
    const dir = new URL('../../.agentic-testing-local/tp4/', import.meta.url);
    mkdirSync(dir, { recursive: true });
    const id = randomUUID();
    const archive = await runPilot(adapter, [name + '-a', name + '-b'], data => {
      const path = new URL(id + '-' + data.trials.length + '.json', dir);
      writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
      console.error('Saved checkpoint', path.href);
    }, argument ? extendedTimeoutMs : undefined);
    report = await replayPilot(archive);
  } else report = await recordedPilot();
  if (args.includes('--json')) return console.log(JSON.stringify(report, null, 2));
  if (report.comparisons) {
    console.log('Saved TP3 errors · standalone costs and changes relative to the exact source trial');
    console.table(report.comparisons.flatMap(r => r.results.map(row => ({
      reply: r.replyId, reference: r.referenceStatus, expected: r.expected, profile: row.profile.configuration ?? 'TP3',
      adjudication: row.profile.adjudication, outcome: row.headline.assessment, ...row.cost.standalone,
      tokenChange: row.change?.tokens, timeChange: row.change?.time,
    }))));
  }
  console.log('Earlier Workshop trials · standalone costs relative to TP3');
  console.table(pilotRows(report));
  console.log('Actual usage counts each shared assessment once.');
  console.table(report.runs.map(r => ({ replyId: r.replyId, trial: r.trial, timeoutMs: r.timeoutMs, ...r.actual })));
  console.log('Use --json to inspect prompts, evidence, field judgments and execution failures.');
}

if (import.meta.main) await main(process.argv.slice(2));
