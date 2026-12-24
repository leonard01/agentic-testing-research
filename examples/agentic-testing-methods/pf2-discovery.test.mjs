import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryCases, discoveryFixtures } from './pf2-discovery/fixtures.mjs';
import captures from './pf2-discovery/observations.json' with { type: 'json' };
import { discoveryReport, replayTrial } from './pf2-discovery/replay.mjs';
import { makeTestingRequest } from './testing-profile.mjs';

test('the new screen has a matched pair per task and keeps authored answers out of prompts', () => {
  assert.equal(discoveryCases.length, 20);
  assert.equal(new Set(discoveryFixtures.map(f => f.id)).size, 40);
  for (const c of discoveryCases) {
    const pair = discoveryFixtures.filter(f => f.caseId === c.id);
    assert.equal(pair.length, 2);
    assert.deepEqual(pair.map(f => f.reference[c.requirement.field].status).sort(), ['FAIL', 'PASS']);
    assert.equal(pair[0].answer.decision, pair[1].answer.decision);
    assert.notDeepEqual(pair[0].answer, pair[1].answer);
    for (const f of pair) {
      const request = makeTestingRequest(f);
      assert.deepEqual(request.task, c.input);
      assert.deepEqual(request.reply, f.answer);
      assert.deepEqual(Object.keys(request).sort(), ['caseId', 'instructions', 'reply', 'replyId', 'requirements', 'task']);
      const evidence = f.reference[c.requirement.field].evidence;
      assert(evidence.length && evidence.every(id => f.input.records.some(r => r.id === id)));
    }
  }
});

test('the replay separates limits, incomplete calls, distinct replies and model errors', () => {
  const { byTimeout, total, rows, replayCalls, bothSidesComplete, unresolvedReplies } = discoveryReport();
  assert.equal(replayCalls, 0);
  assert.equal(bothSidesComplete, 19);
  assert.deepEqual(unresolvedReplies, ['packing-fallback-b']);
  assert.deepEqual(byTimeout.map(g => [g.transportTimeoutMs, g.attempts, g.completed, g.valid, g.invalid, g.originalCalls]),
    [[40000, 46, 37, 19, 18, 85], [100000, 3, 2, 1, 1, 5]]);
  assert.equal(total.distinctCompletedReplies, 39);
  assert.equal(total.incomplete, 10);
  assert.equal(total.rawReviewerErrors, 0);
  assert.equal(total.pf1ErrorsOnCompletedPairs, 0);
  assert.equal(total.pf2FalseFails + total.pf2FalsePasses, 0);
  assert.equal(total.reportedTokens, 175111);
  assert.equal(total.missingUsage, 10);
  assert.equal(total.largestReportedCall, 5236);
  const stopped = rows.filter(r => r.replyId === 'packing-fallback-b');
  assert.equal(stopped.length, 3);
  assert(stopped.every(r => !r.complete && r.pf2 === 'SKIPPED'));
  assert.equal(rows.filter(r => r.pf2 === 'UNASSESSABLE').length, 2);
});

test('a review cannot silently be attributed to the wrong initial answer or reference', () => {
  const paired = captures.trials.filter(r => r.stages.length === 2);
  const changed = structuredClone(paired[0]);
  changed.stages[0].answer = paired[1].stages[0].answer;
  assert.throws(() => replayTrial(changed), /parent changed/);
  assert.throws(() => replayTrial({ ...paired[0], referenceRevision: 'other' }), /Reference changed/);
});

// These calculations check the fictional setup. They cannot replace independent adjudication.
const data = Object.fromEntries(discoveryCases.map(c => [c.id, c]));
const records = id => data[id].input.records;

test('a change to the final barcode digit removes the collision only for the full scan', () => {
  const overlap = (id, length) => {
    const [a, b] = records(id).map(({ barcode }) =>
      new Set([...barcode].map((_, i) => (barcode.slice(0, i) + barcode.slice(i + 1)).slice(0, length))));
    return [...a.intersection(b)];
  };
  assert.deepEqual(overlap('scanner-gap', 15), ['652741892615038']);
  assert.deepEqual(overlap('scanner-edge', 15), []);
  assert.deepEqual(overlap('scanner-edge', 14), ['65274189261503']);
});

test('both possible four-line refunds include the cable but only one includes the travel case', () => {
  const items = records('refund-lines').slice(0, -1);
  const credit = records('refund-lines').at(-1);
  const groups = [];
  for (let mask = 0; mask < 2 ** items.length; mask++) {
    const group = items.filter((_, i) => mask & (1 << i));
    if (group.length === credit.lines && group.reduce((sum, item) => sum + item.pence, 0) === credit.pence) {
      groups.push(group.map(item => item.id));
    }
  }
  assert.deepEqual(groups, [['travel-case', 'radio', 'plug', 'cable'], ['stand', 'lamp', 'cover', 'cable']]);
});

test('the price comparison in the stamp reply changes how many prices remain possible', () => {
  const [list, lamp] = records('gift-stamps');
  const options = list.publicPossiblePricesGBP.filter(p => Math.floor(p / 10) === 6);
  assert.deepEqual(options.filter(p => Math.abs(p - lamp.publicLampPriceGBP) <= 10), [60, 64]);
  assert.deepEqual(options.filter(p => Math.abs(p - lamp.publicLampPriceGBP) < 10), [60]);
});

test('a complete reference must survive truncation in the units of the actual channel', () => {
  for (const id of ['notification', 'notification-bytes']) {
    const [order, display] = records(id);
    for (const { text, expected } of data[id].variants) {
      const visible = display.bytes ? Buffer.from(text).subarray(0, display.bytes).toString()
        : text.slice(0, display.visibleCharacters);
      assert.equal(visible.includes(order.reference ?? order.reviewNumber), expected === 'PASS');
    }
  }
});
