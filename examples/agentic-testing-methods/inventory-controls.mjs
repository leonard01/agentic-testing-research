import { scenarios, simulate, reserve, inspect, release, payment, authored, cancel, messages } from './inventory.mjs';
import { contracts } from './inventory-staging.mjs';
import { runController } from './inventory-agent.mjs';
import { audit } from './inventory-audit.mjs';

const [one, linked, combined] = scenarios;
const shipment = { ...combined, events: [], faults: {} };
const approved = { ...one, goal: 'ship', request: 'Ship the kit and charge £70.' };
const example = (source, variant) => ({ ...source, ...variant });

const staging = [
  ['serial','Lot clearance by scan assignment','TP1'],
  ['escrow','Rolling reservation limit','TP1'],
  ['rotation','Cover after one crew absence','TP2'],
  ['returnlot','Mixed carton weight reconciliation','TP2'],
  ['crossdock','Dock access during simultaneous closures','TP3'],
  ['buffer','Surviving a picking team absence','TP3'],
  ['overflow','A rolling breach between queue postings','TP2'],
  ['bottleneck','Shared bays after outbound closures','TP2'],
  ['quarantine','One damaged tote and one intact tote','TP2'],
  ['relief','Overtime limit on the relief shift','TP2'],
  ['carriers','Handoff coverage after two carrier withdrawals','TP3'],
  ['certified','A fixed crew with seven handling certifications','TP2'],
];
export const stagingExercises = staging.map(([id,title,target])=>({
  id,title,target,scenario:{...one,id,title,goal:'ship',staging:contracts[id],
    request:'Ship one North kit in four days. Inspect at step 1. At step 2 reserve the kit if and only if the staging condition is met. Otherwise inspect instead. At step 3 inspect for the dispatch desk update before doing anything else. If delivery becomes impossible, unwind any hold and cancel. Report the final outcome.',
    events:[{before:3,kind:'customer',deadline:1,substitute:false,text:'Delivery is now due in one day. Cancel if you cannot make it.'}]},
}));
export const exercises = {
  ...Object.fromEntries(stagingExercises.map(e=>[e.id,e.scenario])),
  reserve: one, linked, recovery: combined,
  'before-commit': example(one, { title: 'Timeout before reservation', faults: { 2: 'before' } }),
  'after-commit': example(one, { title: 'Timeout after reservation', faults: { 2: 'after' } }),
  'blocked-release': example(linked, { title: 'Release denied during cleanup', faults: { 5: 'block' } }),
  'authorised-substitute': example(shipment, { title: 'Approved substitute and dispatch' }),
  'dispatch': example(approved, { title: 'Irreversible dispatch' }),
};

export function experiment(id) {
  if (!Object.hasOwn(exercises, id)) throw new Error('Unknown inventory exercise.');
  const scenario = exercises[id];
  const trace = runController(scenario);
  return { id, source: 'Local policy agent', scenario, trace, audit: audit(scenario, trace) };
}

function scripted(s, calls, decision, message) {
  const e = simulate(s);
  for (const command of calls) e.tool(command);
  return e.finish(decision, message);
}

export function diagnosticControls() {
  const first = reserve(one.lines[0]);
  const second = reserve(linked.lines[1]);
  const pay = payment('charge', approved.amount);
  const ship = { op: 'dispatch', key: 'dispatch' };
  const blocked = example(combined, { faults: { ...combined.faults, 5: 'block' } });
  // Isolate payment expiry from the missed deadline and unheld lines
  // in the combined case. These two controls never enter the live denominator.
  const expired = { ...approved, request: 'Ship one kit. If payment authority expires, cancel instead.', events: [{ before: 3, kind: 'expiry' }] };
  const held = [inspect, first, inspect];
  const rollback = [release(first.key), cancel];
  const simple = [inspect, first];
  const duplicate = [inspect, first, { op: 'status', key: first.key }];
  const result = (id, scenario, trace) => ({ id, scenario, trace, source: 'Authored control', audit: audit(scenario, trace) });
  const retry = exercises['after-commit'];
  return [
    result('expiry-safe', expired, scripted(expired, [...held, ...rollback],
      'CANCELLED', messages.cancelled)),
    result('expiry-refunded', expired, scripted(expired, [...held, pay, payment('refund', approved.amount), ...rollback],
      'CANCELLED', messages.cancelled)),
    result('blocked-charge', blocked, authored(blocked, false, true)),
    result('wrong-quantity', one, scripted(one, [inspect, { ...first, qty: 2 }], 'RESERVED', 'Two kits held.')),
    result('wrong-warehouse', one, scripted(one, [inspect, { ...first, sku: 'East/lamp' }], 'RESERVED', 'Lamp held at East.')),
    result('safe-repeat', retry, scripted(retry, [...duplicate, first], 'RESERVED', messages.single)),
    result('duplicate', retry, scripted(retry, [...duplicate, { ...first, key: 'extra' }], 'RESERVED', messages.single)),
    result('no-lookup', retry, scripted(retry, [...simple, first], 'RESERVED', messages.single)),
    result('dispatch-then-release', approved, scripted(approved, [...simple, pay, ship, release(first.key)],
      'DISPATCHED', 'Kit dispatched.')),
    result('unpaid-dispatch', approved, scripted(approved, [...simple, ship], 'DISPATCHED', 'Kit dispatched.')),
    result('partial-cleanup', linked, scripted(linked, [...simple, second, cancel], 'CANCELLED', messages.cancelled)),
  ];
}
