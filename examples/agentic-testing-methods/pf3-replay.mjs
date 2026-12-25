import { createHash } from 'node:crypto';
import { compatiblePF3, makeIndependentRequest, makeReconciliationRequest } from './pf3.mjs';
import captures from './pf3-captures.json' with { type: 'json' };

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function replayPF3(fixture, first, saved = captures) {
  const pilot = saved.find(item => item.replyId === fixture.id);
  if (!pilot || !first?.usable || pilot.referenceHash !== hash(fixture.reference)
    || pilot.parentHash !== hash([first.input, first.answer])) return [];
  return pilot.attempts.flatMap(attempt => {
    const stages = [first];
    for (const record of attempt) {
      const input = stages.length === 1 ? makeIndependentRequest(fixture) : makeReconciliationRequest(fixture, stages);
      if (!input || record.inputHash !== hash(input)) return [];
      stages.push({ ...record, input, dispatched: 0, reused: true });
    }
    return compatiblePF3(fixture, stages) ? [stages] : [];
  });
}
