import { createHash } from 'node:crypto';
import { compatiblePF3, makeIndependentRequest, makeReconciliationRequest } from './pf3.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import revised from './pf3-clarification.json' with { type: 'json' };
import captures from './pf3-captures.json' with { type: 'json' };

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function replayPF3Control(fixture) {
  const record = revised.find(item => item.replyId === fixture.id)?.tester;
  if (!record) return null;
  const input = makeTestingRequest(fixture);
  if (hash(input) !== record.inputHash) return null;
  return replayPF3(fixture, { ...record, input, dispatched: 0, reused: true }).at(-1);
}

// Reuse unchanged stages only when all request, parent and reference hashes match.
export function replayPF3(fixture, first, revision = 2) {
  const saved = revision === 1 ? captures : [...revised, ...captures];
  const pilot = saved.find(item => item.replyId === fixture.id);
  if (!pilot || !first?.usable || pilot.referenceHash !== hash(fixture.reference)
    || pilot.parentHash !== hash([first.input, first.answer])) return [];
  return pilot.attempts.flatMap(attempt => {
    const stages = [first];
    for (const record of attempt) {
      const input = stages.length === 1 ? makeIndependentRequest(fixture, revision) : makeReconciliationRequest(fixture, stages, revision);
      if (!input || record.inputHash !== hash(input)) return [];
      stages.push({ ...record, input, dispatched: 0, reused: true });
    }
    return compatiblePF3(fixture, stages, revision) ? [stages] : [];
  });
}
