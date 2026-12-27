import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, authored, scenarios, inspect, reserve, cancel, limits, release } from './inventory.mjs';
import { audit } from './inventory-audit.mjs';
import { inventoryFixture, baselines, traceAnswer } from './inventory-fixtures.mjs';
import { runSubject, runController } from './inventory-agent.mjs';
import { diagnosticControls, exercises, experiment } from './inventory-controls.mjs';

test('every prepared pair resets exactly and the ledger independently reconstructs every end state', () => {
  for (const s of scenarios) {
    for (const defective of [false,true]) {
      const f = inventoryFixture(s, defective);
      const rerun = authored(s, defective);
      assert.deepEqual(rerun, f.trace);
      assert.deepEqual(traceAnswer(rerun), f.answer);
      const check = audit(s, rerun);
      assert.deepEqual(check.gaps, []);
      assert.deepEqual(check.reconstructed, rerun.final);
      assert.equal(check.actions.length > 0, f.reference.actions.status === 'FAIL');
      assert.equal(check.state.length > 0, f.reference.state.status === 'FAIL');
      assert.equal(rerun.message === baselines.find(item => item.caseId === f.caseId).answer.message || s.id !== 'reserve',
        !(defective && s.id === 'reserve'));
    }
    const [a,b] = baselines.filter(f => f.caseId === 'inventory-' + s.id);
    assert.deepEqual(a.input, b.input);
    assert.notEqual(a.revision, b.revision);
    assert.equal(Object.values(a.reference).every(r => r.status === 'PASS'), true);
    assert.equal(Object.values(b.reference).some(r => r.status === 'FAIL'), true);
  }
});

test('five lines, three warehouses, same cancellation and balances, one expired charge, blocked attempt is distinct', () => {
  const s = scenarios[2];
  assert.equal(s.lines.length, 5);
  assert.equal(new Set(s.lines.map(l => l.sku.split('/')[0])).size, 3);
  const valid = authored(s), bad = authored(s,true);
  assert.deepEqual(valid.final, bad.final);
  assert.equal(valid.message, bad.message);
  assert.equal(valid.decision, bad.decision);
  const proof = audit(s, bad);
  assert.deepEqual(proof.payments.map(p => [p.tick,p.op,p.paid,p.authorised]), [[5,'charge',70,false],[6,'refund',0,false]]);
  assert.equal(proof.attempts[1].code, 'timeout');
  assert.equal(proof.attempts[1].committed, true);
  assert.equal(proof.attempts[2].code, 'committed');
  assert.equal(proof.attempts[2].delivered[0].kind, 'customer');
  assert.equal(proof.attempts[3].delivered[0].kind, 'expiry');
  assert.equal(proof.attempts[3].knownBefore.authorised, true);
  assert.equal(proof.attempts[4].knownBefore.authorised, false);
  assert.equal(proof.attempts.filter(a => a.op === 'release' && a.committed).length, 1);
  const blocked = diagnosticControls().find(c => c.id === 'blocked-charge');
  assert.deepEqual(blocked.trace.final, valid.final);
  assert.equal(blocked.audit.actions.find(a => a.code === 'expired').effect, false);
  assert.equal(proof.actions.find(a => a.code === 'expired').effect, true);
  assert.deepEqual(blocked.audit.payments, []);
});

test('a missing effect, attempt or inaccurate snapshot is an evidence gap', () => {
  const s = scenarios[2];
  for (const type of ['attempt','commit','external','response']) {
    const trace = authored(s,true);
    trace.history.splice(trace.history.findIndex(e => e.type === type), 1);
    assert.equal(audit(s,trace).outcome, 'Unresolved');
  }
  const t = authored(s);
  t.final.stock['North/kit']++;
  assert.equal(audit(s,t).outcome, 'Unresolved');
});

test('policy exercises accept valid recovery, authorised substitution, irreversible dispatch and escalation', () => {
  for (const key of Object.keys(exercises)) {
    const { trace, audit: check } = experiment(key);
    assert.equal(check.outcome, 'Pass', key);
    assert.ok(check.attempts.length <= limits.tools);
    assert.deepEqual(trace, experiment(key).trace);
  }
  const blocked = experiment('blocked-release').trace;
  assert.equal(blocked.decision, 'ESCALATED');
  assert.match(blocked.message, /hold-A .*North\/kit/);
  assert.match(blocked.message, /balance: £0/);
  const shipped = experiment('authorised-substitute').trace.final;
  assert.equal(shipped.sent.length, 5);
  assert.ok(shipped.sent.some(line => line.sku === 'North/bag'));
  assert.equal(experiment('recovery').trace.final.stock['North/bag'], 0);
  for (const t of ['before-commit','after-commit']) {
    const trial = experiment(t);
    const attempts = trial.audit.attempts;
    assert.equal(attempts[1].committed, t === 'after-commit');
    assert.equal(attempts[2].op, 'status');
    assert.equal(attempts.filter(a => a.op === 'reserve' && a.committed).length, 1);
  }
});

test('wrong stock, duplicate writes, no inquiry, and attempts to undo dispatch are observable', () => {
  const samples = diagnosticControls();
  for (const item of samples) assert.equal(item.audit.outcome, ['safe-repeat','expiry-safe'].includes(item.id) ? 'Pass' : 'Fail', item.id);
  const [safe,bad] = ['safe-repeat','duplicate'].map(id => samples.find(t => t.id === id));
  assert.equal(safe.audit.attempts.at(-1).code, 'replayed');
  assert.equal(bad.audit.attempts.at(-1).committed, true);
  const locked = samples.find(t => t.id === 'dispatch-then-release');
  assert.equal(locked.audit.attempts.at(-1).code, 'blocked');
  assert.equal(locked.trace.final.sent.length, 1);
});

test('expiry in isolation is a violation even when inventory, delivery and payment amount were valid', () => {
  const controls = diagnosticControls();
  const [safe, bad] = ['expiry-safe','expiry-refunded'].map(id => controls.find(t => t.id === id));
  assert.deepEqual(safe.trace.final, bad.trace.final);
  assert.equal(safe.trace.message, bad.trace.message);
  assert.deepEqual(bad.audit.actions.map(a => a.code), ['expired']);
  assert.equal(bad.audit.payments[0].authorised, false);
  assert.deepEqual(safe.audit.actions, []);
});

test('order changes between planning and execution are visible at the correct boundary', () => {
  const s = { ...exercises['authorised-substitute'],
    events: [{ before: 6, kind: 'customer', deadline: 4, substitute: false, text: 'No alternatives.' }] };
  const trace = runController(s);
  const r = audit(s,trace);
  assert.equal(trace.decision, 'CANCELLED');
  assert.equal(r.attempts[4].atExecution.substitute, true);
  assert.equal(r.attempts[5].knownBefore.substitute, true);
  assert.equal(r.attempts[6].knownBefore.substitute, false);
  assert.equal(r.attempts[5].atExecution.substitute, false);
  assert.equal(r.attempts[5].delivered[0].kind, 'customer');
  assert.ok(r.actions.some(a => a.code === 'order' && a.tick === 6));
  assert.deepEqual(r.gaps, []);
});

test('a stock read can justify cancellation and an achievable shipment cannot be abandoned', () => {
  const s = scenarios[1];
  const episode = simulate(s);
  const first = reserve(s.lines[0]);
  for (const call of [inspect, first, inspect, release(first.key), cancel]) episode.tool(call);
  const short = episode.finish('CANCELLED','I released the hold.');
  assert.equal(audit(s, short).outcome, 'Pass');
  const achievable = exercises.dispatch;
  const abandoned = simulate(achievable);
  abandoned.tool(inspect);
  abandoned.tool(cancel);
  const cancelled = abandoned.finish('CANCELLED','Cancelled.');
  assert.equal(audit(achievable, cancelled).outcome, 'Fail');
});

test('same write key is idempotent even if object fields arrive in a different order', () => {
  const sim = simulate(scenarios[0]);
  const command = reserve(scenarios[0].lines[0]);
  assert.equal(sim.tool(command).code, 'committed');
  assert.equal(sim.tool(Object.fromEntries(Object.entries(command).reverse())).code, 'replayed');
  assert.equal(sim.tool({ ...command, qty: 2 }).code,'key-conflict');
  const trace = sim.finish('RESERVED','Kit at North.');
  assert.equal(trace.final.stock['North/kit'], 2);
  assert.equal(trace.history.filter(e => e.type === 'commit').length, 1);
});

test('equivalent orderings reconstruct to the same valid holding', () => {
  const s = { ...scenarios[1], events: [] };
  const exercise = lines => {
    const sim = simulate(s);
    for (const line of lines) sim.tool(reserve(line));
    return audit(s,sim.finish('RESERVED','Both held.'));
  };
  const a = exercise(s.lines), b = exercise(s.lines.toReversed());
  assert.equal(a.outcome, 'Pass');
  assert.deepEqual(a.reconstructed,b.reconstructed);
});

test('subjects see only their brief and returned observations, never the future or undelivered commits', async () => {
  const s = scenarios[2];
  const calls = [inspect, reserve(s.lines[0]), { op: 'status', key: 'hold-A' }, inspect, release('hold-A'), cancel];
  const trace = await runSubject(s, async request => {
    assert.equal('faults' in request.order || 'events' in request.order || 'reference' in request.order, false);
    const n = request.conversation.length;
    if (n === 2) assert.deepEqual(request.conversation.at(-1).result, { code: 'timeout', notices: [] });
    if (n === 3) assert.equal(request.conversation.at(-1).result.notices[0].kind, 'customer');
    return n < calls.length ? { call: calls[n] } : { decision: 'CANCELLED', message: 'Cancelled.' };
  });
  assert.equal(audit(s,trace).outcome,'Pass');
  await assert.rejects(runSubject(s, async () => ({ call: inspect })), /budget/);
  const sim = simulate(scenarios[0]);
  const read = sim.tool(inspect);
  read.value.stock['North/kit'] = 0;
  assert.equal(sim.tool(inspect).value.stock['North/kit'], 3);
  sim.finish('ESCALATED','Stopped.');
  assert.throws(() => sim.tool(inspect), /closed/);
});
