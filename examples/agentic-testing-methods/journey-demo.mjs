import { readFileSync } from 'node:fs';
import { collectJourneys } from './journeys.mjs';
import { rescoreJourneys } from './evaluate-journeys.mjs';

const [action, input, ...rest] = process.argv.slice(2);
if (rest.length || !['capture', 'rescore'].includes(action) || Boolean(input) !== (action === 'rescore')) {
  console.error('Use capture or rescore <capture.json>.');
  process.exitCode = 1;
} else {
  const output = action === 'capture' ? collectJourneys() : rescoreJourneys(JSON.parse(readFileSync(input, 'utf8')));
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
}
