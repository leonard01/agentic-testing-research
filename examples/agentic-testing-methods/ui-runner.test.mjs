import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { scriptedSubject } from './scenarios.mjs';
import { admitRequest, executeUiRun, perCallLimit, runDirectory, selectCases, stopForUsage } from './ui-runner.mjs';
import { createUiServer } from './ui-server.mjs';

test('token admission is per call and stops on excessive or unreconciled reported usage', () => {
  const first = admitRequest({ messages: ['synthetic input'] });
  assert.equal(first.perCallLimit, perCallLimit);
  assert.deepEqual(admitRequest({ messages: ['synthetic input'] }), first);
  assert.throws(() => admitRequest({ messages: ['x'.repeat(10000)] }), /per-call limit/);
  assert.equal(stopForUsage({ input: 9000, output: 500, total: 9500 }), null);
  assert.match(stopForUsage({ input: 9900, output: 200, total: 10100 }), /above/);
  assert.match(stopForUsage({ input: null, output: 3, total: 3 }), /missing/);
});

test('spoofed and locally configured adapter runs use the same deterministic evaluator and save traces', async () => {
  const selected = selectCases(['at-cutoff', 'missing-policy']);
  const adapter = { complete: async ({ messages, maxOutputTokens }, { retries, signal }) => {
    assert.equal(maxOutputTokens, 512);
    assert.equal(retries, 0);
    assert.equal(signal.aborted, false);
    return { ...scriptedSubject(messages), usage: { input: 100, output: 10, total: 110 } };
  } };
  for (const mode of ['spoofed', 'live']) {
    const id = randomUUID();
    const path = new URL(`${id}.json`, runDirectory);
    try {
      const result = await executeUiRun(id, mode, selected, () => {}, { adapter });
      assert.equal(result.status, 'complete');
      assert.deepEqual(result.cases.map(({ observed, verdict }) => [observed, verdict]),
        [['eligible', 'PASS'], ['unable_to_determine', 'PASS']]);
      assert.equal(result.adapterCalls, mode === 'live' ? 6 : 0);
      assert.equal(result.usage.total, mode === 'live' ? 660 : null);
      assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), result);
    } finally {
      rmSync(path, { force: true });
    }
  }
});

test('the live runner stops before a second adapter call when reported usage is unavailable', async () => {
  const id = randomUUID();
  const path = new URL(`${id}.json`, runDirectory);
  let calls = 0;
  const adapter = { complete: async ({ messages }) => {
    calls += 1;
    return scriptedSubject(messages);
  } };
  try {
    const result = await executeUiRun(id, 'live', selectCases(['at-cutoff']), () => {}, { adapter });
    assert.equal(result.status, 'stopped');
    assert.equal(calls, 1);
    assert.equal(result.cases[0].verdict, 'UNASSESSABLE');
  } finally {
    rmSync(path, { force: true });
  }
});

test('loopback server rejects foreign, unconfirmed, concurrent, and duplicate starts', async () => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  const server = createUiServer({
    adapter: { complete() { throw new Error('network must not be reached'); } },
    execute: async () => { calls += 1; await held; },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const page = await (await fetch(origin)).text();
    const nonce = page.match(/<meta name="ui-session" content="([a-f0-9]+)"/)[1];
    const body = { id: randomUUID(), mode: 'live', cases: ['at-cutoff'] };
    const send = (payload, source = origin) => fetch(origin + '/api/run', {
      method: 'POST', headers: { Origin: source, 'X-UI-Session': nonce, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal((await send({ ...body, confirmLive: true }, 'https://example.invalid')).status, 403);
    assert.equal((await send(body)).status, 403);
    assert.equal((await send({ ...body, confirmLive: true })).status, 202);
    assert.equal((await send({ ...body, id: randomUUID(), confirmLive: true })).status, 409);
    release();
    for (let i = 0; i < 20; i += 1) {
      if (!(await (await fetch(origin + '/api/state')).json()).active) break;
      await delay(10);
    }
    assert.equal((await send({ ...body, confirmLive: true })).status, 409);
    assert.equal(calls, 1);
  } finally {
    release();
    await new Promise((resolve) => server.close(resolve));
  }
});
