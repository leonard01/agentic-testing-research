import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { launchUi } from './ui-launcher.mjs';
import { createUiServer } from './ui-server.mjs';

async function bindRandomPort(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

test('reuses its own runner, protects active runs, and restarts when idle', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'at-ui-launcher-'));
  const instanceDirectory = pathToFileURL(directory + sep);
  const token = randomBytes(32).toString('hex');
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const original = await bindRandomPort(createUiServer({ instanceToken: token, execute: () => held }));
  const port = original.address().port;
  const marker = new URL(`ui-${port}.local-token`, instanceDirectory);
  let replacement;
  try {
    writeFileSync(marker, token);
    const url = `http://127.0.0.1:${port}`;
    const create = (instanceToken) => createUiServer({ instanceToken });
    const reused = await launchUi({ port, instanceDirectory, create: () => assert.fail('Started a second runner') });
    assert.deepEqual(reused, { url, reused: true });
    assert.equal((await fetch(url + '/api/ui-instance', { method: 'POST' })).status, 404);

    const page = await (await fetch(url)).text();
    const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
    const response = await fetch(url + '/api/run', {
      method: 'POST', headers: { Origin: url, 'Content-Type': 'application/json', 'X-UI-Session': nonce },
      body: JSON.stringify({ id: randomUUID(), mode: 'spoofed', cases: ['at-cutoff'] }),
    });
    assert.equal(response.status, 202);
    await assert.rejects(launchUi({ port, instanceDirectory, create, restart: true }), /run is active/);
    assert((await (await fetch(url + '/api/state')).json()).active);
    release();
    await setImmediate();

    replacement = await launchUi({ port, instanceDirectory, create, restart: true });
    assert.equal(replacement.reused, false);
    assert.equal(replacement.url, url);
    assert.equal(original.listening, false);
    assert.equal((await fetch(url)).status, 200);
    assert.deepEqual(await launchUi({ port, instanceDirectory, create }), { url, reused: true });
  } finally {
    release();
    for (const server of [replacement?.server, original]) {
      if (server?.listening) await new Promise((resolve) => server.close(resolve));
    }
    rmSync(marker, { force: true });
    rmdirSync(directory);
  }
});

test('never stops an unverified listener', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'at-ui-launcher-'));
  const instanceDirectory = pathToFileURL(directory + sep);
  const server = await bindRandomPort(createServer((_request, response) => response.writeHead(204).end()));
  const port = server.address().port;
  const marker = new URL(`ui-${port}.local-token`, instanceDirectory);
  try {
    writeFileSync(marker, randomBytes(32).toString('hex'));
    await assert.rejects(launchUi({ port, instanceDirectory, restart: true, create: (instanceToken) => createUiServer({ instanceToken }) }),
      /could not verify the listener/);
    assert(server.listening);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(marker, { force: true });
    rmdirSync(directory);
  }
});
