import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

export class UiLaunchError extends Error {}

function readToken(path) {
  try {
    return readFileSync(path, 'utf8').trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return '';
  }
}

async function contactRunner(url, token, shutdown = false) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  return new Promise((resolve) => {
    const pending = request(url + '/api/ui-instance', {
      method: shutdown ? 'POST' : 'GET', headers: { 'X-UI-Instance': token },
      signal: AbortSignal.timeout(2500),
    }, (response) => {
      response.resume();
      response.once('error', () => resolve(null));
      response.once('end', () => resolve({
        status: response.statusCode, confirmed: response.headers['x-ui-instance-confirmed'],
      }));
    });
    pending.once('error', () => resolve(null));
    pending.end();
  });
}

async function ownsRunner(url, token) {
  const response = await contactRunner(url, token);
  return response?.status === 204 && response.confirmed === token;
}

function bind(server, port) {
  return new Promise((resolve, reject) => {
    function failed(error) {
      server.off('listening', listening);
      reject(error);
    }
    function listening() {
      server.off('error', failed);
      resolve();
    }
    server.once('error', failed).once('listening', listening);
    server.listen(port, '127.0.0.1');
  });
}

export async function launchUi({ port, restart, create, instanceDirectory }) {
  const url = `http://127.0.0.1:${port}`;
  const marker = new URL(`ui-${port}.local-token`, instanceDirectory);
  const oldToken = readToken(marker);
  let replacing = false;
  if (await ownsRunner(url, oldToken)) {
    if (!restart) return { url, reused: true };
    const response = await contactRunner(url, oldToken, true);
    if (response?.status === 409) throw new UiLaunchError('A run is active. Wait for it to finish before restarting.');
    if (response?.status !== 202) throw new UiLaunchError('Could not confirm shutdown of the running UI.');
    replacing = true;
  }

  const token = randomBytes(32).toString('hex');
  const server = await create(token);
  for (let attempt = 0; ; attempt += 1) {
    try {
      await bind(server, port);
      break;
    } catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
      if (replacing && attempt < 20) {
        await delay(150);
        continue;
      }
      if (!restart && await ownsRunner(url, readToken(marker))) return { url, reused: true };
      throw new UiLaunchError(`Port ${port} is in use. This checkout could not verify the listener. Use --port to start elsewhere.`);
    }
  }
  try {
    mkdirSync(instanceDirectory, { recursive: true });
    writeFileSync(marker, token, { mode: 0o600 });
  } catch (error) {
    server.close();
    throw error;
  }
  return { url, reused: false, server };
}
