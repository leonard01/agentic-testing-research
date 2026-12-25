// Shared by the runner and the UI. A profile owns every stage it needs.
// The execution ledger counts a shared provider call only once, by call ID.
export function callPlan(indices, fresh, review) {
  const subject = Number(fresh);
  const tester = Number(indices.some(i => i > 0));
  const reviewer = Number(indices.includes(2));
  const blind = Number(indices.includes(3));
  const reconciliation = blind;
  const resultsReview = review ? 2 : 0;
  return { subject, tester, reviewer, blind, reconciliation, resultsReview,
    maximum: subject + tester + reviewer + blind + reconciliation + resultsReview };
}

function sum(values) {
  return values.every(n => Number.isFinite(n) && n >= 0) ? values.reduce((a, b) => a + b, 0) : null;
}

function measure(stages, recorded) {
  const calls = stages.map(s => recorded && s.reused ? 1 : s.dispatched);
  return {
    calls: sum(calls),
    tokens: sum(stages.map((s, i) => calls[i] === 0 ? 0 : s.usage?.total)),
    elapsedMs: sum(stages.map(s => s.elapsedMs)),
  };
}

export function executionCosts(run) {
  const recorded = run.mode === 'captured';
  const all = run.results.flatMap(r => r.stages);
  const unique = new Map();
  for (const s of all) {
    // Prefer the original dispatch over any alias. Equal prompts can be distinct calls.
    const id = s.id || s;
    if (!unique.has(id) || !s.reused) unique.set(id, s);
  }
  const tests = [...unique.values()];
  const reviews = run.results.flatMap(r => r.verification
    ? [r.verification.stage, ...(r.verification.analysis?.attempts ?? [])].filter(Boolean) : []);
  const subject = run.subject ? [run.subject] : [];
  const testing = measure(tests, recorded);
  const standalone = measure(all, true);
  const savedTokens = Number.isFinite(standalone.tokens) && Number.isFinite(testing.tokens)
    ? standalone.tokens - testing.tokens : null;
  return { testing, standalone, savedTokens,
    savedPercent: standalone.tokens > 0 && savedTokens !== null
      ? Number((100 * savedTokens / standalone.tokens).toFixed(1)) : null,
    subject: measure(subject, recorded), review: measure(reviews, recorded),
    total: measure([...subject, ...tests, ...reviews], recorded) };
}
