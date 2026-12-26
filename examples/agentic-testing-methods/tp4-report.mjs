import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { pilotCases, pilotRows, replayPilot, runPilot } from './tp4-pilot.mjs';

export function recordedPilot() {
  const archive = JSON.parse(readFileSync(new URL('./tp4-captures.json', import.meta.url)));
  return replayPilot(archive);
}

async function main(args) {
  const options = args.filter(a => a !== '--json');
  let report;
  if (options.length) {
    const [live, module, name] = options;
    if (options.length !== 3 || live !== '--live' || !module.startsWith('--adapter=') || !module.slice(10)
        || !pilotCases.includes(name)) {
      throw new Error('Use --json for replay, or --live --adapter=<trusted module path> ws-premium|ws-advance for one pair.');
    }
    const adapter = (await import(pathToFileURL(resolve(module.slice(10))).href)).default;
    const dir = new URL('../../.agentic-testing-local/tp4/', import.meta.url);
    mkdirSync(dir, { recursive: true });
    const id = randomUUID();
    const archive = await runPilot(adapter, [name + '-a', name + '-b'], data => {
      const path = new URL(id + '-' + data.trials.length + '.json', dir);
      writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
      console.error('Saved checkpoint', path.href);
    });
    report = await replayPilot(archive);
  } else report = await recordedPilot();
  if (args.includes('--json')) return console.log(JSON.stringify(report, null, 2));
  console.log('Workshop development trials · provisional references · standalone costs relative to TP3');
  console.table(pilotRows(report));
  console.log('Actual usage counts each shared assessment once.');
  console.table(report.runs.map(r => ({ replyId: r.replyId, trial: r.trial, ...r.actual })));
  console.log('Use --json to inspect prompts, evidence, field judgments and execution failures.');
}

if (import.meta.main) await main(process.argv.slice(2));
