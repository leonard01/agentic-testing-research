// Each private adapter gets its own global fetch, process.env and SDK instance.
import { parentPort, workerData } from 'node:worker_threads';

const controller = new AbortController();
parentPort.on('message', () => controller.abort());
try {
  const { href, method, input, options } = workerData;
  const adapter = (await import(href)).default;
  controller.signal.throwIfAborted();
  parentPort.postMessage({ ready: true });
  const result = await adapter[method](input, { ...options, signal: controller.signal });
  parentPort.postMessage({ result });
} catch {
  // Do not send provider messages, headers or stack traces to the caller.
  parentPort.postMessage({ failed: true });
} finally {
  parentPort.close();
}
