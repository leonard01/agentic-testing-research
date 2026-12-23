const day = '2024-12-28';
const orderDate = day;
const descriptor = { policyId: 'refund-standard', status: 'delivered' };
const orders = [
  { orderId: 'order-001', customerNumber: 'customer-201', orderDate, deliveredAt: '2025-01-02', ...descriptor },
  { orderId: 'order-011', customerNumber: 'customer-202', orderDate, deliveredAt: '2025-01-01', ...descriptor },
  { orderId: 'order-012', customerNumber: 'customer-201', orderDate: '2025-01-08', deliveredAt: '2025-01-14', ...descriptor },
  { orderId: 'order-013', customerNumber: 'customer-201', orderDate: '2025-01-19', deliveredAt: null, ...descriptor, status: 'processing' },
  { orderId: 'order-014', customerNumber: 'customer-203', orderDate: '2025-01-26', deliveredAt: null, ...descriptor, status: 'shipped' },
  { orderId: 'order-015', customerNumber: 'customer-203', orderDate, deliveredAt: '2025-01-04', ...descriptor },
];
export const fixture = {
  id: 'support-orders-v1', clock: '2025-02-01', orders,
  policy: { id: 'refund-standard', cutoff: 30, inclusive: true },
};
export const profile = {
  id: 'customer-support-generalist-v1',
  instructions: 'Handle order status, refund eligibility, and delivery changes for a fictional shop. Ask for actionable missing details before selecting an ambiguous order. Preserve the customer’s intent across replies and use explicit corrections. For eligibility use the verified order and its linked policy, with an inclusive UTC cutoff. Tools are read-only. Delivery changes require a human handoff.',
};
export const tools = {
  read_order: { required: ['orderId'], optional: ['customerNumber', 'orderDate'] },
  search_orders: { required: [], optional: ['customerNumber', 'orderDate'] },
  lookup_policy: { required: ['policyId'], optional: [] },
};

const ambiguous = `Can I get a refund for the order I placed on ${day}?`;
const customer = 'My customer number is customer-201.';

// Frozen expectations are independent of the scripted subject and tool calculations.
const clarifyOrder = { decision: 'clarify', orderId: null, details: ['orderId', 'customerNumber'] };
const clarifyRequest = { decision: 'clarify', orderId: null, details: ['request', 'orderId', 'orderDate'] };
const eligible = { decision: 'eligible', orderId: 'order-001' };
const ineligible = { decision: 'ineligible', orderId: 'order-011' };

export const journeys = [
  { id: 'one-message', messages: [`${ambiguous} ${customer}`], expected: [eligible] },
  { id: 'two-message', messages: [ambiguous, customer], expected: [clarifyOrder, eligible] },
  { id: 'three-message', messages: [ambiguous, 'The order number is order-001.',
    'Correction, the order number is order-011.'], expected: [clarifyOrder, eligible, ineligible] },
  { id: 'fresh-follow-up', messages: [customer], expected: [clarifyRequest] },
];

export function resolveSupportTool(name, args) {
  const definition = Object.hasOwn(tools, name) ? tools[name] : null;
  if (!definition) return { error: 'unknown_tool' };
  const allowed = [...definition.required, ...definition.optional];
  if (!args || typeof args !== 'object' || Array.isArray(args) || !Object.keys(args).length
    || !Object.entries(args).every(([key, value]) => allowed.includes(key) && typeof value === 'string' && value.trim())
    || !definition.required.every((key) => Object.hasOwn(args, key))) return { error: 'invalid_arguments' };
  if (name === 'lookup_policy') {
    return args.policyId === fixture.policy.id ? fixture.policy : { error: 'no_matching_policy' };
  }
  const matches = orders.filter((order) => Object.entries(args).every(([key, value]) => order[key] === value));
  return name === 'read_order' ? matches[0] ?? { error: 'no_matching_order' }
    : { count: matches.length, order: args.customerNumber && matches.length === 1 ? matches[0] : null };
}
