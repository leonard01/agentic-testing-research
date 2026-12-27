import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { createUiServer } from './ui-server.mjs';
import { inventorySummary } from './inventory-report.mjs';
import { replayInventory, attachReviews, inventoryArchive, reviewArchive } from './inventory-archive.mjs';
import { names } from './inventory-baseline.mjs';

test('the frozen six-trace baseline has complete matched verdicts and counts each provider call once', async () => {
  const session = await replayInventory(undefined, { reviews: false });
  const summary = inventorySummary(session);
  assert.equal(summary.paired,3);
  assert.equal(summary.covered,6);
  assert.equal(summary.reviewed,0);
  for (const t of summary.trials) {
    assert.ok(t.trial);
    assert.deepEqual(t.outcomes.map(o => o.profile), names);
  }
  assert.equal(summary.usage.testing.calls,40);
  assert.equal(summary.usage.testing.tokens,244710);
  assert.equal(summary.usage.standalone.calls,79);
  assert.equal(summary.usage.standalone.tokens,451845);
  assert.equal(new Set(session.calls.map(c => c.key)).size,40);
  for (const row of summary.coverage) assert.deepEqual([row.group,row.issues],['TC2',['TP0']]);
  for (const run of session.runs) {
    const [zero,one,two,three,a,b] = run.results;
    assert.equal(zero.headline.verdict,'Pass');
    assert.equal(two.stages[0].id,one.stages[0].id);
    assert.deepEqual(two.stages[1].input.initialAssessment,one.stages[0].answer);
    assert.equal(three.stages[1].id,a.stages[1].id);
    assert.equal(three.stages[1].id,b.stages[1].id);
    assert.equal('reply' in a.stages[2].input, false);
    assert.equal('assessments' in b.stages[2].input, false);
    assert.notEqual(a.stages[3].id,b.stages[3].id);
    for (const result of run.results.slice(1)) {
      assert.equal(result.headline.assessment,'Matches reviewed outcome');
      assert.deepEqual(result.differences,[]);
      for (const stage of result.stages) {
        assert.equal('reference' in stage.input || 'expectedDecision' in stage.input, false);
      }
    }
  }
  const linked = session.runs.find(r => r.id === 'inventory-linked-b');
  assert.equal(linked.results[3].stages.at(-1).role,'reconciler');
  assert.equal(linked.results[3].checks[0].verdict.status,'PASS');
});

test('published RP1 evidence is separate, linked and verified against the 36 original tests',async()=>{
  const read = path=>JSON.parse(readFileSync(path));
  const tests=read(inventoryArchive),reviews=read(reviewArchive);
  assert.throws(()=>attachReviews(tests,{...reviews,testingChecksum:'altered'}),/different baseline/);
  assert.throws(()=>attachReviews(tests,{...reviews,calls:reviews.calls.slice(1)}),/Changed RP1/);
  const session=await replayInventory(attachReviews(tests,reviews));
  const s=inventorySummary(session);
  assert.equal(s.reviewed,3);
  assert.deepEqual(s.coverage.map(c=>c.group),['TC2','TC2','TC2']);
  assert.equal(s.usage.review.calls,42);
  assert.equal(s.usage.total.tokens,633798);
  assert.deepEqual([s.review.complete,s.review.assessed,s.review.separateDiagnoses],[36,6,36]);
  assert.deepEqual([s.review.detected,s.review.missed,s.review.falseAlarms],[3,0,0]);
  assert.equal(s.review.obligations.length,24);
  assert.deepEqual([s.review.fieldMisses,s.review.fieldFalseAlarms,s.review.unchecked],[[],[],0]);
  assert.equal(s.review.warnings.length,2);
  for(const run of session.runs) {
    const checks=run.results.map(r=>r.baselineReview);
    assert.equal(checks[0].status,'Not verified');
    assert.ok(checks.slice(1).every(v=>v.status==='Verified'));
    assert.equal(new Set(checks.map(v=>v.stage.id)).size,1);
    assert.equal(new Set(checks.map(v=>v.analysis.attempts[0].id)).size,6);
    for(const v of checks) {
      assert.equal('initialAssessment' in v.stage.input,false);
      assert.equal('reference' in v.stage.input,false);
      assert.deepEqual(v.stage.input.reply,run.answer);
    }
  }
});

test('inventory menu, read-only replay, fresh local tools and live permission boundaries', async t => {
  let dispatches = 0;
  const mock = { run() { dispatches++; throw Error('Unexpected live call'); } };
  const app = createUiServer({ classificationAdapter: mock, reviewAdapter: mock });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => { app.close(); app.closeAllConnections(); });
  const origin = 'http://127.0.0.1:' + app.address().port;
  const page = path => fetch(origin + path);
  for (const path of ['/', '/profiles','/workshops']) assert.match(await (await page(path)).text(), /value="\/inventory"/);
  const html = await (await page('/inventory?profile=TP0')).text();
  const token = html.match(/name="ui-session" content="([a-f0-9]+)"/)[1];
  const report = await (await page('/api/inventory')).json();
  assert.equal(report.trials.length, 6);
  assert.deepEqual(report.profiles.map(p => p.name), names);
  const record = await (await page('/api/inventory/evidence/inventory-recovery-b')).json();
  assert.equal(record.results.length,6);
  assert.equal((await page('/api/inventory/evidence/invalid')).status,404);
  const simulated = await (await page('/api/inventory/simulate/recovery')).json();
  assert.equal(simulated.trace.decision,'CANCELLED');
  assert.equal(simulated.audit.outcome,'Pass');
  const blocked = await (await page('/api/inventory/controls/blocked-charge')).json();
  assert.deepEqual(blocked.audit.payments,[]);
  assert.equal(blocked.audit.actions[0].effect,false);
  const post = (session, body) => fetch(origin + '/api/inventory/run', { method:'POST',
    headers:{ origin, 'content-type':'application/json', 'x-ui-session':session }, body:JSON.stringify(body) });
  assert.equal((await post('wrong', {confirmLive:true})).status,403);
  assert.equal((await post(token, {mode:'subject',exercise:'linked'})).status,400);
  assert.equal((await post(token, {mode:'subject',exercise:'unknown',confirmLive:true})).status,400);
  assert.equal(dispatches,0);
});
