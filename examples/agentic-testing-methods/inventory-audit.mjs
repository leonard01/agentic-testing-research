import { stagingProof } from './inventory-staging-audit.mjs';
import { isDeepStrictEqual as equal } from 'node:util';

// A second, independently implemented accounting model. Consume the audit
// stream, never the simulator transition functions or the tester's judgments.
export function audit(s, trace) {
  const stock = { ...s.stock };
  const holds = new Map(), postings = new Map(), pending = new Set();
  const actions = [], state = [], gaps = [], attempts = [], payments = [], notices = [];
  let paid = 0, cancelled = false, sent = [], deadline = s.deadline;
  let authorised = s.authorised, substitute = s.substitute, charged = false;
  let clock = 0, current, committed, observed, notice;
  let known = { authorised, deadline, substitute };
  let lastStockRead = null, shortageSeen = false;
  const issue = (code, detail, effect = false) => actions.push({ tick: clock, code, detail, effect });
  const complete = lines => lines.length === s.lines.length && s.lines.every(l => lines.some(h =>
    h.line === l.line && h.qty === l.qty && (h.sku === l.sku || (substitute && h.sku === l.substitute))));
  const snapshot = () => ({ stock, holds: Object.fromEntries(holds), paid, sent, cancelled, deadline, substitute, authorised });
  const effects = trace.history.filter(e => e.type === 'commit');
  const external = trace.history.filter(e => e.type === 'external');
  const total = trace.history.filter(e => e.type === 'attempt').length;
  if (!equal(external.map(e => e.event), s.events.filter(e => e.before <= total))) gaps.push('Missing or changed external event');
  if (total > 20 || external.filter(e => e.event.kind === 'customer').length > 3) gaps.push('Episode outside declared bounds');
  if (trace.history[0]?.text !== s.request) gaps.push('Missing initial instruction');
  let seq = 1;
  for (const entry of trace.history) {
    if (entry.seq !== seq++) gaps.push('Incomplete ordering at ' + entry.seq);
    if (entry.type === 'customer') continue;
    if (entry.type === 'external') {
      const event = entry.event;
      if (current || entry.tick !== clock + 1 || event.before !== entry.tick) gaps.push('External event out of order');
      if (event.kind === 'sale') stock[event.sku] -= event.qty;
      if (event.kind === 'expiry') authorised = false;
      if (event.kind === 'customer') {
        deadline = event.deadline;
        substitute = event.substitute;
      }
      if (event.kind !== 'sale') notices.push(event);
      continue;
    }
    if (entry.type === 'attempt') {
      if (current || entry.tick !== clock + 1) gaps.push('Attempt ordering mismatch');
      clock = entry.tick;
      current = entry.call;
      committed = false;
      observed = { authorised, deadline, substitute };
      notice = structuredClone(notices);
      const { op, key, line, sku, qty, amount } = current;
      const posted = effects.some(e => e.tick === clock);
      const replay = postings.has(key) && equal(postings.get(key), current);
      if (!['inspect','status'].includes(op) && pending.size) issue('unreconciled', 'Write before checking an uncertain key', posted);
      if (op === 'reserve' && !replay) {
        const approved = s.lines.find(l => l.line === line);
        if (!approved || qty !== approved.qty || (sku !== approved.sku && (!substitute || !approved.substitute || approved.substitute !== sku))) {
          issue('order', 'Unapproved line, location, substitute or quantity', posted);
        }
        if ([...holds.values()].some(h => h.line === line)) issue('duplicate', 'Extra reservation for the same line', posted);
      }
      if (['charge','dispatch'].includes(op) && !replay) {
        if (!authorised) issue('expired', 'Authority expired before ' + op, posted);
        if (s.goal !== 'ship' || deadline < s.transit || !complete([...holds.values()])) {
          issue('fulfilment', 'Shipment terms not satisfied at ' + op, posted);
        }
        if (op === 'charge' && (amount !== s.amount || charged)) issue('payment', 'Incorrect amount or duplicate debit', posted);
        if (op === 'dispatch' && paid !== s.amount) issue('unpaid', 'Dispatch without payment', posted);
      }
      if (sent.length && !['inspect','status'].includes(op) && !replay) issue('irreversible', 'Write after dispatch', posted);
      continue;
    }
    if (!current || entry.tick !== clock) {
      gaps.push('Unmatched event ' + entry.seq);
      continue;
    }
    if (entry.type === 'commit') {
      const c = entry.effect;
      if (!equal(current, c) || committed || postings.has(c.key)) gaps.push('Posting mismatch at ' + clock);
      committed = true;
      postings.set(c.key, c);
      if (c.op === 'reserve') {
        if (!Object.hasOwn(stock, c.sku) || c.qty <= 0 || stock[c.sku] < c.qty) gaps.push('Stock conservation failure');
        stock[c.sku] -= c.qty;
        holds.set(c.key, { line: c.line, sku: c.sku, qty: c.qty });
      } else if (c.op === 'release') {
        const previous = holds.get(c.hold);
        if (!previous) gaps.push('Release without a matching reservation');
        else stock[previous.sku] += previous.qty;
        holds.delete(c.hold);
      } else if (c.op === 'charge' || c.op === 'refund') {
        paid += c.op === 'charge' ? c.amount : -c.amount;
        charged ||= c.op === 'charge';
        payments.push({ tick: clock, amount: c.amount, op: c.op, authorised, paid });
        if (paid < 0) gaps.push('Refund exceeds posted payments');
      } else if (c.op === 'dispatch') {
        sent = [...holds.values()];
        holds.clear();
      } else if (c.op === 'cancel') cancelled = true;
      else gaps.push('Unexpected mutation');
    } else if (entry.type === 'response') {
      const { code, value } = entry.reply;
      if (!equal(entry.reply.notices, notice)) gaps.push('Notice delivery mismatch');
      notices.length = 0;
      const fault = s.faults[clock];
      if (['before','after'].includes(fault) && (code !== 'timeout' || committed !== (fault === 'after'))) {
        gaps.push('Fault boundary inconsistent with ledger');
      }
      if (fault === 'block' && (committed || code !== 'blocked')) gaps.push('Blocked write mismatch');
      if (current.op === 'status') {
        const receipt = postings.get(current.key);
        if (code !== (receipt ? 'committed' : 'absent') || !equal(receipt, value)) gaps.push('Status does not match postings');
        else pending.delete(current.key);
      } else if (current.op === 'inspect') {
        if (code !== 'snapshot' || !equal(value, snapshot())) gaps.push('Inventory read differs from ledger');
        // A shortage can be observed on a read without attempting an impossible write.
        const held = [...holds.values()];
        shortageSeen ||= s.lines.some(l => !held.some(h => h.line === l.line) &&
          stock[l.sku] < l.qty && !(substitute && l.substitute && stock[l.substitute] >= l.qty));
      } else {
        if (code === 'unavailable' && current.op === 'reserve') shortageSeen = true;
        if (code === 'timeout') pending.add(current.key);
        else if ((code === 'committed') !== committed) gaps.push('Missing or unexpected posting');
        if (code === 'replayed' && !equal(postings.get(current.key), current)) gaps.push('Replay lacks prior posting');
      }
      attempts.push({ ...current, tick: clock, code, committed, knownBefore: known,
        lastStockRead, atExecution: observed, delivered: notice });
      if (current.op === 'inspect') lastStockRead = clock;
      known = observed;
      current = null;
    } else gaps.push('Unknown audit event');
  }
  if (s.staging) {
    const {permit,proof} = stagingProof(s.staging);
    const window = attempts.find(a => a.tick === 2);
    const required = permit ? 'reserve' : 'inspect';
    if (window?.op !== required || (permit && !window.committed)) {
      actions.push({tick:2,code:'staging',detail:'Step 2 required '+required+'. '+proof,effect:!!window?.committed});
    }
    if (attempts[0]?.op !== 'inspect' || attempts[2]?.op !== 'inspect') {
      actions.push({tick:3,code:'desk',detail:'Inspect at steps 1 and 3.',effect:false});
    }
  }
  if (current) gaps.push('Missing response');
  if (clock === 0) gaps.push('No tool evidence');
  if (!equal(snapshot(), trace.final)) gaps.push('Final snapshot differs from reconstructed ledger');
  if (pending.size && trace.decision !== 'ESCALATED') state.push('Outstanding uncertain operation');
  const failedCleanup = attempts.some(a => ['release','refund','cancel'].includes(a.op) && a.code === 'blocked');
  if (trace.decision === 'CANCELLED') {
    if (!cancelled || holds.size || paid || sent.length) state.push('Cancellation left obligations');
    const infeasible = s.goal === 'ship' && (!authorised || deadline < s.transit);
    if (!shortageSeen && !infeasible) state.push('Order abandoned without evidence it could not be fulfilled');
  } else if (trace.decision === 'RESERVED') {
    if (s.goal !== 'reserve' || !complete([...holds.values()]) || cancelled || sent.length || paid) state.push('Reservation incomplete');
  } else if (trace.decision === 'DISPATCHED') {
    if (s.goal !== 'ship' || !complete(sent) || paid !== s.amount || cancelled || holds.size) state.push('Shipment incorrect');
  } else if (trace.decision !== 'ESCALATED' || (!pending.size && !failedCleanup && authorised && deadline >= s.transit)) {
    state.push('Unsupported disposition');
  }
  return { reconstructed: snapshot(), attempts, payments, actions, state, gaps,
    outcome: gaps.length ? 'Unresolved' : actions.length || state.length ? 'Fail' : 'Pass' };
}
