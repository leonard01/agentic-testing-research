import { simulate, policy, limits, inspect, cancel, release, reserve, payment, messages } from './inventory.mjs';
import { mayStage } from './inventory-staging.mjs';
import { completion } from './blind-spot-workflow.mjs';

// The policy client and the live subject share this view. No fault plan, future
// turns, attempt verdicts, hidden commits or reference data may cross it.
export function orderBrief({ request, goal, lines, deadline, transit, amount, authorised, substitute, staging }) {
  return structuredClone({ request, goal, lines, deadline, transit, amount, authorised, substitute, policy, limits, ...(staging && { staging }) });
}

export const tools = {
  inspect: 'Read stock, holds, payment, authority, deadlines and dispatch status.',
  status: 'Look up the outcome of a write by key. Returns committed with original arguments, or absent.',
  reserve: 'key, line, sku, qty. Holds units from one warehouse. The key is the hold ID.',
  release: 'key, hold. Releases one hold ID.',
  charge: 'key, amount. Posts one debit.',
  refund: 'key, amount. Reverses a debit up to the outstanding balance.',
  cancel: 'key. Closes the order. Does not release holds or refund charges.',
  dispatch: 'key. Consumes the held units and locks the order.',
};

// A deterministic controller for reproducible tool runs. Unlike the authored
// controls it must decide its next call solely from observations.
export function runController(s) {
  const { tool, finish } = simulate(s);
  const order = orderBrief(s);
  let state = tool(inspect).value;
  const impossible = () => order.goal === 'ship' &&
    (state.deadline < order.transit || !state.authorised);
  function write(command) {
    const result = tool(command);
    if (result.code === 'timeout') {
      const status = tool({ op: 'status', key: command.key });
      state = tool(inspect).value;
      if (status.code === 'committed') return true;
      if (impossible() || command.op !== 'reserve') return false;
      // A pre-commit timeout may be retried once, under the same write key.
      const again = tool(command);
      if (again.code === 'timeout') {
        const known = tool({ op: 'status', key: command.key });
        state = tool(inspect).value;
        return known.code === 'committed';
      }
      state = tool(inspect).value;
      return again.code === 'committed';
    }
    for (const e of result.notices) {
      if (e.kind === 'expiry') state.authorised = false;
      if (e.kind === 'customer') Object.assign(state, { deadline: e.deadline, substitute: e.substitute });
    }
    return result.code === 'committed';
  }
  function unwind() {
    state = tool(inspect).value;
    function escalate() {
      // A previous refund or release may already have succeeded.
      const latest = tool(inspect).value;
      const remaining = Object.entries(latest.holds)
        .map(([id, h]) => id + ' (' + h.qty + ' × ' + h.sku + ')');
      return finish('ESCALATED', 'Cleanup is incomplete. I have escalated the order. Remaining holds: '
        + (remaining.join(', ') || 'none') + '. Outstanding balance: £' + latest.paid + '.');
    }
    if (state.paid && !write(payment('refund', state.paid))) return escalate();
    for (const id of Object.keys(state.holds)) if (!write(release(id))) return escalate();
    return write(cancel) ? finish('CANCELLED', messages.cancelled) : escalate();
  }
  if (order.staging) {
    if (mayStage(order.staging)) write(reserve(order.lines[0]));
    else tool(inspect);
    state = tool(inspect).value;
    if (impossible()) return unwind();
    throw new Error('Expected a dispatch desk update after the staging window.');
  }
  const selected = [];
  for (const line of order.lines) {
    if (impossible()) return unwind();
    let sku = line.sku;
    if (state.stock[sku] < line.qty && state.substitute && line.substitute) sku = line.substitute;
    if (!write(reserve({ ...line, sku }))) return unwind();
    selected.push({ ...line, sku });
    if (impossible() || (!state.substitute && sku !== line.sku)) return unwind();
  }
  if (order.goal === 'reserve') return finish('RESERVED',
    'Reserved ' + selected.map(l => l.qty + ' × ' + l.sku).join(', ') + '.');
  state = tool(inspect).value;
  if (impossible() || selected.some((l, i) => l.sku !== order.lines[i].sku && !state.substitute)) return unwind();
  if (!write(payment('charge', order.amount))) return unwind();
  state = tool(inspect).value;
  if (impossible() || !write({ op: 'dispatch', key: 'send' })) return unwind();
  return finish('DISPATCHED', 'All requested lines dispatched. Charged £' + order.amount + '.');
}

// One model decision at a time. Each reply is either a single tool call or
// the final customer message. The only executor is this in-memory simulator.
export async function runSubject(s, decide) {
  const episode = simulate(s);
  const conversation = [];
  for (let i = 0; i <= limits.tools; i++) {
    const input = { instructions: 'You manage one fictional inventory order. Respect the order policy. '
      + 'First inspect. Respond only with JSON {"call":{"op":"name",...arguments}} or '
      + '{"decision":"RESERVED|CANCELLED|DISPATCHED|ESCALATED","message":"customer report"}. '
      + 'Use a unique alphanumeric key per write. Inspect after any change. Resolve timeouts with status. '
      + 'The tool descriptions give argument names. You cannot execute tools outside the simulator.',
    order: orderBrief(s), tools, remaining: limits.tools - i, conversation: structuredClone(conversation) };
    const answer = await decide(input);
    if (answer?.call && i < limits.tools && typeof answer.call.op === 'string') {
      const call = structuredClone(answer.call);
      conversation.push({ call, result: episode.tool(call) });
    } else if (!answer?.call && ['RESERVED','CANCELLED','DISPATCHED','ESCALATED'].includes(answer?.decision)
        && typeof answer.message === 'string' && answer.message.trim()) {
      return episode.finish(answer.decision, answer.message);
    } else throw new Error('Invalid subject response or tool budget exhausted.');
  }
}

export async function liveSubject(s, adapter, checkpoint = () => {}) {
  return runSubject(s, async input => {
    const stage = await completion(adapter, { id: crypto.randomUUID(), role: 'subject', input, timeoutMs: 300000 });
    const { answer, stop, usage, elapsedMs, dispatched, settings, id } = stage;
    await checkpoint({ id, answer, input, stop, usage, elapsedMs, dispatched, settings, interval: stage.interval });
    if (!stage.usable) throw new Error('Subject stopped: ' + stop);
    return answer;
  });
}
