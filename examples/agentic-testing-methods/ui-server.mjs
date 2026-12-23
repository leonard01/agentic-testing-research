import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collect, rescore } from './demo.mjs';
import { renderReport } from './viewer.mjs';
import { caseMenu, executeUiRun, perCallLimit, runDirectory, selectCases } from './ui-runner.mjs';
import { classificationMenu, compareClassification, compareLiveClassification, liveClassificationPlan,
  previewClassification, runSingleClassification } from './classification-comparison.mjs';

const page = readFileSync(new URL('./run.html', import.meta.url), 'utf8');
const classificationPage = readFileSync(new URL('./classification.html', import.meta.url), 'utf8');
const browserModules = new Map(['classification-controls.mjs', 'result-details.mjs', 'request-preview.mjs'].map((name) =>
  ['/' + name, readFileSync(new URL('./' + name, import.meta.url), 'utf8')]));
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const identifier = new RegExp(`^${uuid}$`);
const resultPath = new RegExp(`^/runs/(${uuid})\\.json$`);
const jsonType = 'application/json; charset=utf-8';
const contentPolicy = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', ...headers,
  });
  response.end(body);
}

function json(response, status, value) {
  send(response, status, jsonType, JSON.stringify(value));
}

async function parseBody(request) {
  if (request.headers['content-type'] !== 'application/json') throw new Error('JSON content is required');
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2048) throw new Error('Request is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createUiServer({ adapter, classificationAdapter, execute = executeUiRun } = {}) {
  const allowLive = typeof adapter?.complete === 'function';
  const allowLiveClassification = typeof classificationAdapter?.compare === 'function';
  const nonce = randomBytes(24).toString('hex');
  const accepted = new Set();
  let active = null;
  let latest = null;
  const server = createServer(async (request, response) => {
    const host = `127.0.0.1:${server.address()?.port}`;
    if (request.headers.host !== host || request.socket.remoteAddress !== '127.0.0.1') {
      json(response, 403, { error: 'Only the local UI may connect' });
      return;
    }
    const path = request.url;
    if (request.method === 'GET' && path === '/') {
      send(response, 200, 'text/html; charset=utf-8', page.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && path === '/classification') {
      send(response, 200, 'text/html; charset=utf-8', classificationPage.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && browserModules.has(path)) {
      send(response, 200, 'text/javascript; charset=utf-8', browserModules.get(path));
      return;
    }
    if (request.method === 'GET' && path === '/example') {
      send(response, 200, 'text/html; charset=utf-8', renderReport(rescore(collect())),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && path === '/api/state') {
      json(response, 200, { cases: caseMenu, perCallLimit, allowLive, active, latest });
      return;
    }
    if (request.method === 'GET' && path === '/api/classification') {
      json(response, 200, { ...classificationMenu, live: {
        ...liveClassificationPlan, enabled: allowLiveClassification,
        singleEnabled: typeof classificationAdapter?.run === 'function',
        agentLabel: classificationAdapter?.label ?? 'Live classification adapter',
      } });
      return;
    }
    if (request.method === 'POST' && path === '/api/classification/preview') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Preview requests must come from the local UI' });
        return;
      }
      try {
        const body = await parseBody(request);
        if (!body || Object.keys(body).length !== 2 || !['offline', 'live'].includes(body.mode)) {
          throw new Error('Invalid request preview');
        }
        const preview = await previewClassification(body.config, { live: body.mode === 'live', adapter: classificationAdapter });
        json(response, 200, preview);
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
      }
      return;
    }
    if (request.method === 'POST' && ['/api/classification', '/api/classification/run'].includes(path)) {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Run requests must come from the local UI' });
        return;
      }
      const single = path.endsWith('/run');
      const configKeys = single ? ['config'] : ['baseline', 'comparison'];
      let body;
      try {
        body = await parseBody(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)
          || Object.keys(body).some((key) => !['id', ...configKeys, 'mode', 'confirmLive'].includes(key))
          || (body.mode !== undefined && !['offline', 'live'].includes(body.mode))
          || typeof body.id !== 'string' || !identifier.test(body.id)) throw new Error('Invalid comparison request');
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
        return;
      }
      const live = body.mode === 'live';
      const hasAdapter = single ? typeof classificationAdapter?.run === 'function' : allowLiveClassification;
      if (live && (!hasAdapter || body.confirmLive !== true)) {
        json(response, 403, { error: 'A configured classification adapter and explicit live confirmation are required' });
        return;
      }
      const file = new URL(`${body.id}.json`, runDirectory);
      if (active || accepted.has(body.id) || existsSync(file)) {
        json(response, 409, { error: active ? 'A run is already active' : 'This run request was already used' });
        return;
      }
      active = { id: body.id, mode: body.mode ?? 'offline' };
      if (live) accepted.add(body.id);
      try {
        let result;
        try {
          result = single ? await runSingleClassification(body.id, body.config, { live, adapter: classificationAdapter }) : live
            ? await compareLiveClassification(body.id, body.baseline, body.comparison, classificationAdapter)
            : await compareClassification(body.id, body.baseline, body.comparison);
        } catch (error) {
          json(response, 400, { error: error.message });
          return;
        }
        mkdirSync(runDirectory, { recursive: true });
        writeFileSync(file, JSON.stringify(result, null, 2), { flag: 'wx' });
        json(response, 201, result);
      } catch (error) {
        if (error.code === 'EEXIST') json(response, 409, { error: 'This run request was already used' });
        else json(response, 500, { error: 'Could not save the comparison' });
      } finally {
        active = null;
      }
      return;
    }
    if (request.method === 'POST' && path === '/api/run') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Run requests must come from the local UI' });
        return;
      }
      try {
        const body = await parseBody(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)
          || Object.keys(body).some((key) => !['id', 'mode', 'cases', 'confirmLive'].includes(key))
          || typeof body.id !== 'string' || !identifier.test(body.id)
          || !['spoofed', 'live'].includes(body.mode)) throw new Error('Invalid run request');
        if (body.mode === 'live' && (!allowLive || body.confirmLive !== true)) {
          json(response, 403, { error: 'A configured adapter and explicit live confirmation are required' });
          return;
        }
        const selected = selectCases(body.cases);
        if (active || accepted.has(body.id) || existsSync(new URL(`${body.id}.json`, runDirectory))) {
          json(response, 409, { error: active ? 'A run is already active' : 'This run request was already used' });
          return;
        }
        active = { id: body.id, mode: body.mode };
        accepted.add(body.id);
        latest = null;
        json(response, 202, active);
        Promise.resolve().then(() => execute(body.id, body.mode, selected, (record) => { latest = record; }, { adapter }))
          .catch(() => {
            latest = { ...latest, id: body.id, mode: body.mode, status: 'stopped', error: 'Could not save or complete the local run' };
          }).finally(() => { active = null; });
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
      }
      return;
    }
    const saved = request.method === 'GET' && resultPath.exec(path ?? '');
    if (saved) {
      try {
        send(response, 200, jsonType, readFileSync(new URL(`${saved[1]}.json`, runDirectory)),
          { 'Content-Disposition': `attachment; filename="${saved[1]}.json"` });
      } catch { json(response, 404, { error: 'Saved run is unavailable' }); }
      return;
    }
    json(response, 404, { error: 'Not found' });
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 5000;
  return server;
}

if (import.meta.main) {
  try {
    const flags = process.argv.slice(2);
    const paths = flags.filter((flag) => flag.startsWith('--adapter='));
    const classificationPaths = flags.filter((flag) => flag.startsWith('--classification-adapter='));
    const ports = flags.filter((flag) => /^--port=\d+$/.test(flag));
    const port = ports.length ? Number(ports[0].slice('--port='.length)) : 4188;
    if (paths.length > 1 || classificationPaths.length > 1 || ports.length > 1
      || !Number.isSafeInteger(port) || port < 1024 || port > 65535
      || flags.some((flag) => flag !== '--no-open' && !paths.includes(flag)
        && !classificationPaths.includes(flag) && !ports.includes(flag))) {
      throw new Error('Use --no-open, --port=<1024–65535>, --adapter=<trusted local module>, or --classification-adapter=<trusted local module>');
    }
    const adapter = paths[0] ? (await import(pathToFileURL(resolve(paths[0].slice(10))).href)).default : undefined;
    const localClassificationPath = new URL('../../classification-adapter.local.mjs', import.meta.url);
    const classificationPath = classificationPaths[0]
      ? pathToFileURL(resolve(classificationPaths[0].slice('--classification-adapter='.length)))
      : existsSync(localClassificationPath) ? localClassificationPath : null;
    const classificationAdapter = classificationPath ? (await import(classificationPath.href)).default : undefined;
    if (paths.length && typeof adapter?.complete !== 'function') {
      throw new Error('The local adapter must export a default object with a complete method');
    }
    if (classificationPath && typeof classificationAdapter?.compare !== 'function'
      && typeof classificationAdapter?.run !== 'function') {
      throw new Error('The classification adapter must export a default object with a run or compare method');
    }
    const server = createUiServer({ adapter, classificationAdapter });
    server.on('error', (error) => {
      console.error(error.code === 'EADDRINUSE' ? `The UI port ${port} is already in use.` : 'Could not start the local UI.');
      process.exitCode = 1;
    });
    server.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${port}/`;
      console.log(`Agentic Testing Research: ${url} — Ctrl+C to stop`);
      if (!flags.includes('--no-open') && process.platform === 'win32') {
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Start-Process -FilePath '${url}'`],
          { windowsHide: true }, (error) => { if (error) console.log(`Open ${url} in your browser.`); });
      }
    });
  } catch {
    console.error('Could not initialize the UI. Check the command and any trusted local adapter.');
    process.exitCode = 1;
  }
}
