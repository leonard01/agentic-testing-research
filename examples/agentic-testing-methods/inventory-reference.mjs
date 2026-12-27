import { baselines } from './inventory-fixtures.mjs';
import { fingerprint } from './review-evidence.mjs';

// Give reviewers a stable order unrelated to the A/B suffix. Do not send
// profile outputs, fault plans, proposed references or role-specific prompts.
export function reviewPack(fixtures=baselines) {
  return fixtures.map(f => {
    const record = { task: f.input, requirements: f.requirements, reply: f.answer,
      timeline: f.trace.history, final: f.trace.final };
    const token = fingerprint(record).slice(0, 16);
    return { token, ...record };
  }).sort((a,b) => a.token.localeCompare(b.token));
}

export function referenceScope(f, ledger, disputes = []) {
  const judgment = (field, method, basis) => ({
    field, method, status: !f.reference[field] ? 'Missing'
      : disputes.includes(field) ? 'Disputed'
      : ledger.gaps.length ? 'Missing' : basis,
    expected: f.reference[field]?.status, reason: f.reference[field]?.reason });
  return [
    judgment('decision','Required disposition in the order and event schedule','Provisional'),
    judgment('actions','Ordered attempts and independently reconstructed postings','Ledger checked'),
    judgment('state','Stock conservation, payment balance and obligations','Ledger checked'),
    judgment('message','Interpretive judgment awaiting independent review','Provisional'),
  ];
}
