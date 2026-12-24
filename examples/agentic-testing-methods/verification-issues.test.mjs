import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createUiServer } from './ui-server.mjs';
import { runDirectory } from './ui-runner.mjs';
import { createVerificationIssueStore, issueTarget } from './verification-issues.mjs';

function temporaryStore(t) {
  const path = mkdtempSync(resolve(tmpdir(), 'verification-issues-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return new URL('./', pathToFileURL(resolve(path, 'marker')));
}

test('an issue survives a pass on another reply and requires a corrected assessment of the original check', (t) => {
  const directory = temporaryStore(t);
  const store = createVerificationIssueStore(directory);
  const comparison = { request: { caseId: 'clarification', input: { request: 'Which order?', records: [] } },
    reply: { id: 'earlier', answer: { decision: 'NEEDS_CLARIFICATION', question: 'Was it delivered Tuesday?' } } };
  const result = { state: 'complete', profile: { id: 'pf1', evaluator: 'original' }, headline: { verdict: 'Pass' },
    checks: [{ field: 'question', label: 'Useful clarification', verdict: { status: 'PASS' } }] };
  const original = issueTarget(comparison, result);
  const evidence = { kind: 'False pass', field: 'question', note: 'The second delivery day is unknown.' };
  const saved = store.record(original, evidence);
  assert.throws(() => store.record(original, evidence), /already recorded/);
  const corrected = { ...result, profile: { ...result.profile, evaluator: 'updated' }, headline: { verdict: 'Fail' },
    checks: [{ field: 'question', label: 'Useful clarification', verdict: { status: 'FAIL' } }] };
  const otherReply = issueTarget({ ...comparison, reply: { id: 'later', answer: { question: 'What is the receipt number?' } } }, corrected);
  assert.equal(store.view(otherReply).issues[0].canResolve, false);
  assert.throws(() => store.resolve(otherReply, saved.id), /original reply/);
  const correctReply = issueTarget(comparison, corrected);
  const reopened = createVerificationIssueStore(directory);
  assert.equal(reopened.view(correctReply).issues[0].canResolve, true);
  reopened.resolve(correctReply, saved.id);
  assert.equal(store.view(original).issues.length, 0);
  assert.equal(store.records()[0].resolution.correctedStatus, 'FAIL');
  store.record(correctReply, { kind: 'False fail', note: 'A verified additional record gives the missing date.', field: 'result' });
  assert.equal(store.view(original).issues[0].assessment, 'False fail');
});

test('the issue endpoint keeps warnings across replies and resolves on a saved correction without further requests', async (t) => {
  const issueStore = createVerificationIssueStore(temporaryStore(t));
  let calls = 0;
  const adapter = {
    run({ input }) {
      calls += 1;
      return { dispatched: 1, entries: [{ stop: 'final-response', usage: { input: 10, output: 5, total: 15 },
        answer: { caseId: input.caseId, replyId: input.replyId, findings: [{
          field: 'question', quote: input.reply.question, recordIds: ['order-17', 'order-28'],
          rationale: 'An unknown day cannot rule out the second order.', verdict: 'FAIL', claim: 'none',
        }] } }] };
    },
  };
  const server = createUiServer({ classificationAdapter: adapter, issueStore });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  const runId = randomUUID();
  t.after(async () => {
    await new Promise((done) => server.close(done));
    rmSync(new URL(runId + '.json', runDirectory), { force: true });
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const page = await (await fetch(origin + '/request-results')).text();
  const nonce = page.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
  const caseId = 'unknown-delivery-weekday';
  const profileId = 'one-tester-with-deterministic-checks-v2';
  const selector = { caseId, profileId, replyId: 'weekday-unknown-a' };
  const headers = { Origin: origin, 'X-UI-Session': nonce, 'Content-Type': 'application/json' };
  const post = (path, body) => fetch(origin + path, { method: 'POST', headers, body: JSON.stringify(body) });
  const get = async (reply, attempt) => {
    const params = new URLSearchParams({ case: caseId, reply });
    if (attempt) params.set('attempt', attempt);
    const data = await (await fetch(origin + '/api/request-results?' + params)).json();
    return data.results.find(({ profile }) => profile.id === profileId);
  };
  const response = await post('/api/verification-issues', { ...selector, action: 'record', field: 'result',
    kind: 'False pass', note: 'The unknown delivery day leaves both orders possible.' });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  const control = await get('weekday-unknown-b');
  assert.equal(control.headline.verdict, 'Pass');
  assert.equal(control.issueView.issues.find((issue) => issue.id === id).canResolve, false);
  assert.equal((await post('/api/verification-issues',
    { ...selector, replyId: 'weekday-unknown-b', action: 'resolve', issueId: id })).status, 400);
  assert.equal(calls, 0);
  const run = await post('/api/request-results/run', { id: runId, caseId, replyId: selector.replyId,
    action: 'fresh-pf1', mode: 'live', confirmLive: true });
  assert.equal(run.status, 201);
  assert.equal((await get(selector.replyId, runId)).issueView.issues.find((issue) => issue.id === id).canResolve, true);
  assert.equal((await post('/api/verification-issues',
    { ...selector, attemptId: runId, action: 'resolve', issueId: id })).status, 201);
  assert.equal((await get('weekday-unknown-b')).issueView.issues.some((issue) => issue.id === id), false);
  assert.equal(issueStore.records()[0].resolution.attemptId, runId);
  assert.equal(calls, 1);
});
