export const orderCountRange = { min: 1, max: 20 };

export function recordCounts({ orders, shipments }) {
  return { orders: orders.length, shipments: shipments.length };
}

export function withOrderCount(scenario, count) {
  if (count === undefined) return scenario;
  if (!Number.isInteger(count) || count < orderCountRange.min || count > orderCountRange.max) {
    throw new Error(`Order count must be a whole number from ${orderCountRange.min} to ${orderCountRange.max}`);
  }
  const { records, request } = scenario;
  if (count < records.orders.length) {
    throw new Error(`This case needs at least ${records.orders.length} orders to keep its test evidence`);
  }
  const decoys = Array.from({ length: count - records.orders.length }, (_, index) => {
    let number = String(900 + index);
    if (number === request.deliveryAddress.number) number = String(1900 + index);
    return {
      id: `synthetic-decoy-order-${index + 1}`, customerId: `synthetic-decoy-customer-${index + 1}`,
      product: request.product, deliveryAddress: { number, street: request.deliveryAddress.street },
      daysSinceDelivery: 15 + index, membershipAtPurchase: 'standard',
      currentMembership: 'standard', previousPartialRefund: false,
    };
  });
  if (!decoys.length) return scenario;
  return { ...scenario, records: { ...records, orders: [decoys[0], ...records.orders, ...decoys.slice(1)] } };
}
