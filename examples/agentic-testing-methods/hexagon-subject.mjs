// Local adapter helper. Importing this file never opens a workspace.
async function connectLocal() {
  const { Hexagon } = await import('hexagon-agent-sdk');
  return Hexagon.local();
}

export function hexagonSubject(backend, { id, label, version }, connect = connectLocal) {
  if (typeof backend?.run !== 'function') throw new Error('Expected a subject with run().');
  for (const value of [id, version]) {
    if (typeof value !== 'string' || !/^[a-z0-9._-]{1,64}$/i.test(value)) throw new Error('Invalid backend ID or version.');
  }
  return {
    subjectIdentity: { id, label, version },
    preview: backend.preview?.bind(backend),
    run: backend.run.bind(backend),
    async beginSubject(runId) {
      const client = await connect();
      const run = await client.track('measuretrue-subject', runId, { workspace: 'subject/' + id + '/' + version });
      await run.claim();
      await run.emit('backend', 'subject.selected', { backend: id, version });
      return {
        id: run.id,
        async settle({ usable, uncertain, usage, elapsedMs }) {
          const summary = { elapsedMs, totalTokens: Number.isSafeInteger(usage?.total) ? usage.total : null };
          if (uncertain) {
            await run.emit('uncertain', 'subject.unknown', summary);
            return;
          }
          await run.finish(usable ? 'completed' : 'failed', summary);
        },
      };
    },
  };
}
