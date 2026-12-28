// Only the managed adapter owns the shared reservation ledger. A regular
// adapter, a serial control and a historical replay keep their serial order.
export const twoSlots = adapter => adapter?.managedPendra === true && adapter.capacity === 2;

// Preserve logical order even when the second request finishes first.
// Wait for every started call to checkpoint before propagating an error.
export async function together(tasks) {
  const results = await Promise.allSettled(tasks.map(async task => task()));
  const failure = results.find(r => r.status === 'rejected');
  if (failure) throw failure.reason;
  return results.map(r => r.value);
}

// A group contains only independent roles with inputs frozen before dispatch.
// Return the first invalid stage in logical order, or undefined on success.
// A failed read cannot authorise the next group. Its in-flight sibling still
// belongs in the trace and the cost, including when the first report is bad.
export async function collectRoles(invoke, stages, requests, valid, configuration) {
  const call = ([role,input]) => invoke(role,input,configuration);
  if (invoke.concurrent && requests.length === 2) {
    const pair = await together(requests.map(request => () => call(request)));
    stages.push(...pair);
    return pair.find((stage,i) => !valid(stage,requests[i][1],requests[i][0]));
  }
  for (const request of requests) {
    const stage = await call(request);
    stages.push(stage);
    if (!valid(stage,request[1],request[0])) return stage;
  }
}
