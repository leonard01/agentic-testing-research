import { openLedger } from './pendra-pool.mjs';

const median = items => {
  const a = [...items].sort((x, y) => x-y);
  const i = Math.floor(a.length / 2);
  return !a.length ? null : (a[i] + a[a.length-1-i]) / 2;
};

export function summarise(rows) {
  const finished = rows.filter(r => r.ended && r.started);
  const single = finished.filter(r => r.details?.dispatched === 1 && r.details.started != null);
  const calls = finished.flatMap(r => r.details?.calls ?? []);
  const usable = calls.filter(c => c.stop === 'final-response');
  const measured = calls.filter(c => c.total != null);
  const tokens = measured.reduce((s, c) => s + c.total, 0);
  const known = !rows.some(r=>r.state==='running' || (r.state==='reconciled' && !r.ended)) && finished.every(r => r.details?.dispatched != null);
  const dispatched = finished.reduce((s,r) => s + (r.details?.dispatched ?? 0), 0);
  // Sweep half-open client intervals. Waiting for a slot is not concurrent work.
  let last, busy = 0, overlap = 0, peak = 0, active = 0;
  for (const [time, delta] of finished.flatMap(r => [[r.started, 1], [r.ended, -1]])
    .sort(([a,x],[b,y]) => a-b || x-y)) {
    if (active > 0) busy += time-last;
    if (active > 1) overlap += time-last;
    active += delta;
    peak = Math.max(active, peak);
    last = time;
  }
  const measuredOutput = measured.filter(c=>c.reasoning != null);
  return { attempts: rows.length, dispatched: known ? dispatched : null,
    measuredInput: measured.reduce((s,c)=>s+c.input,0),
    measuredOutput: measured.reduce((s,c)=>s+c.output,0),
    reasoningRecords: measuredOutput.length,
    measuredReasoning: measuredOutput.reduce((s,c)=>s+c.reasoning,0),
    measuredResponse: measuredOutput.reduce((s,c)=>s+c.response,0),
    missingUsage: known ? Math.max(0, dispatched - measured.length) : null,
    unconfirmed: rows.filter(r=>['unknown','running'].includes(r.state)).length,
    cancelledBeforeStart: rows.filter(r=>r.state==='cancelled').length,
    acceptedResponses: usable.length, otherStops: calls.length - usable.length,
    invalidJson: calls.filter(c=>c.stop==='invalid-json').length,
    rateLimited: calls.filter(c=>c.http===429).length, budgetNotices: calls.filter(c=>c.budgetNotice).length,
    measuredTokens: tokens, usageRecords: measured.length,
    tokensPerAcceptedResponse: known && dispatched===measured.length && usable.length ? tokens/usable.length : null,
    medianQueueMs: median(finished.map(r=>r.started-r.queued)),
    medianSingleCallMs: median(single.map(r=>r.ended-r.details.started)),
    aggregateMs: finished.reduce((n,r)=>n+r.ended-r.started,0),
    busyMs: busy, overlapMs: overlap, peak, spanMs: finished.length ?
      Math.max(...finished.map(r=>r.ended))-Math.min(...finished.map(r=>r.queued)) : null };
}

// Pool-wide even when a cohort is selected. Queued work does not own a slot.
export function slotStatus(db) {
  const active = db.prepare("SELECT id, state, capacity FROM attempts WHERE state IN ('running','unknown') ORDER BY queued").all();
  const exclusive = active.some(r => r.capacity === 1);
  return { capacity: 2, free: exclusive ? 0 : Math.max(0, 2-active.length), exclusive,
    running: active.filter(r => r.state === 'running').map(r => r.id),
    unknown: active.filter(r => r.state === 'unknown').map(r => r.id) };
}

export function metrics(db, cohort) {
  const rows = (cohort ? db.prepare('SELECT * FROM attempts WHERE cohort=? ORDER BY queued').all(cohort)
    : db.prepare('SELECT * FROM attempts ORDER BY queued').all())
    .map(({ pid, ...row }) => ({ ...row, details: JSON.parse(row.details) }));
  const arms = Object.groupBy(rows, r=>r.cohort + '/' + r.capacity);
  return { slots: slotStatus(db), totals: summarise(rows), arms: Object.fromEntries(Object.entries(arms).map(([k,v])=>[k,summarise(v)])), rows };
}

export function reconcile(db, id) {
  const row = db.prepare('SELECT * FROM attempts WHERE id=?').get(id);
  if (row?.state === 'running') {
    try { process.kill(row.pid, 0); throw Error('The owner is still running.'); }
    catch (e) { if (e.code !== 'ESRCH') throw e; }
  } else if (row?.state !== 'unknown') throw Error('No unresolved attempt with that id.');
  db.prepare("UPDATE attempts SET state='reconciled' WHERE id=? AND state=?").run(id, row.state);
}

if (import.meta.main) {
  const db = openLedger();
  try {
    const args = process.argv.slice(2);
    if (args.length === 3 && args[0] === '--reconcile' && args[2] === '--confirmed-idle') reconcile(db, args[1]);
    else if (args.length && !(args.length === 1 && args[0] === '--slots') && !(args.length === 2 && args[0] === '--cohort')) {
      throw Error('Use --slots, --cohort <uuid> or --reconcile <attempt-id> --confirmed-idle.');
    }
    console.log(JSON.stringify(args[0] === '--slots' ? slotStatus(db) : metrics(db, args[0] === '--cohort' ? args[1] : undefined), null, 2));
  } finally { db.close(); }
}
