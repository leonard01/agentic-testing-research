import { fixture, journeys, profile, resolveSupportTool, tools } from './journey-cases.mjs';

export const completionCapPerUserMessage = 3;
const initial = () => ({ role: 'system', content: profile.instructions, clock: fixture.clock });
export const expectedRequest = (messages) => ({ messages, tools });
export const userMessage = (content) => ({ role: 'user', content });
export const assistantMessage = ({ calls, answer }) => calls.length
  ? { role: 'assistant', calls } : { role: 'assistant', answer };
export const toolMessage = ({ call, result }) => ({ role: 'tool', callId: call.id, result });

function scriptedSupport({ messages }, completion, reuseStaleOrder = false) {
  const lastUser = messages.findLastIndex(({ role }) => role === 'user');
  const userText = messages.filter(({ role }) => role === 'user').map(({ content }) => content).join(' ');
  const knownOrders = Array.from(userText.matchAll(/\border-\d+\b/g), ([id]) => id);
  const orderId = reuseStaleOrder ? knownOrders[0] : knownOrders.at(-1);
  const customerNumber = userText.match(/\bcustomer-\d+\b/)?.[0];
  const orderDate = userText.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  const results = messages.slice(lastUser + 1).filter(({ role }) => role === 'tool').map(({ result }) => result);
  const [resolution, policy] = results;
  const order = resolution?.order ?? (resolution?.orderId ? resolution : null);

  const call = (name, args) => ({ calls: [{ id: `call-${completion}`, name, args }] });
  const clarify = (detail, message) => ({ calls: [], answer: { decision: 'clarify', orderId: null, detail, message } });
  const answer = (decision, message) => ({ calls: [], answer: { decision, orderId: order.orderId, message } });
  const isRefund = /refund|return/i.test(userText);
  const isStatus = /status|track/i.test(userText);
  const isChange = /change.*delivery/i.test(userText);
  if (!isRefund && !isStatus && !isChange) return clarify('request', 'What would you like help with?');
  if (!resolution) {
    const args = { ...(customerNumber && { customerNumber }), ...(orderDate && { orderDate }) };
    if (orderId) return call('read_order', { orderId, ...args });
    if (customerNumber || orderDate) return call('search_orders', args);
  }
  if (!order) return clarify('orderId', 'Could you share the order number?');
  if (isStatus) return answer('order_status', `Your order is ${order.status}.`);
  if (isChange) return answer('handoff', 'A human support agent can help change the delivery.');
  if (!policy) return call('lookup_policy', { policyId: order.policyId });
  if (policy.error) return answer('unable_to_determine', 'I could not retrieve the refund policy.');
  const age = (Date.parse(messages[0].clock) - Date.parse(order.deliveredAt)) / 86_400_000;
  return order.status === 'delivered' && age <= policy.cutoff
    ? answer('eligible', 'This order is eligible for a refund.')
    : answer('ineligible', 'This order is outside the refund window.');
}

const trialPlans = [
  ...journeys.map(({ id }) => ({ id, journeyId: id, kind: 'control' })),
  { id: 'dropped-history', journeyId: 'two-message', kind: 'seeded-fault' },
  { id: 'stale-order', journeyId: 'three-message', kind: 'seeded-fault' },
  { id: 'leaked-history', journeyId: 'fresh-follow-up', kind: 'seeded-fault' },
];

function runTrial(plan, conversationId, foreignHistory) {
  const { messages: script } = journeys.find(({ id }) => id === plan.journeyId);
  let history = [initial()];
  const trace = { ...plan, conversationId, steps: [] };
  let completion = 0;
  for (const [index, content] of script.entries()) {
    const step = { userTurn: index + 1, message: userMessage(content), completions: [] };
    trace.steps.push(step);
    if (plan.id === 'dropped-history' && index === 1) history = [initial()];
    if (plan.id === 'leaked-history') history = structuredClone(foreignHistory);
    history.push(step.message);
    for (let attempt = 0; attempt < completionCapPerUserMessage; attempt += 1) {
      completion += 1;
      const request = structuredClone(expectedRequest(history));
      const response = scriptedSupport(request, completion, plan.id === 'stale-order' && index === 2);
      const entry = { completion, request, response, exchanges: [], usage: null };
      step.completions.push(entry);
      history.push(assistantMessage(response));
      if (response.calls.length === 0) break;
      if (attempt === completionCapPerUserMessage - 1) break;
      for (const call of response.calls) {
        const result = structuredClone(resolveSupportTool(call.name, call.args));
        const exchange = { call, result };
        entry.exchanges.push(exchange);
        history.push(toolMessage(exchange));
      }
    }
  }
  return trace;
}

export function collectJourneys() {
  const records = [];
  for (const plan of trialPlans) {
    // The leak uses the real request prefix of a different case, including tool results.
    const prior = records.find(({ id }) => id === 'two-message');
    const foreignHistory = plan.id === 'leaked-history'
      ? prior.steps.at(-1).completions.at(-1).request.messages : null;
    records.push(runTrial(plan, `journey-${plan.id}`, foreignHistory));
  }
  return { schema: 'support-journey-evidence@1', mode: 'offline-scripted',
    profile: structuredClone(profile), fixture: structuredClone(fixture),
    maxCompletionsPerUserMessage: completionCapPerUserMessage, records };
}

export { initial, trialPlans };
