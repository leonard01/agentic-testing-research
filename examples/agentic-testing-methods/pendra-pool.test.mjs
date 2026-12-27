import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { loadLiveAdapter, openLedger } from './pendra-pool.mjs';
import { metrics, reconcile } from './pendra-metrics.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { retryableTransport } from './pf3-evidence-transport.mjs';

function setup(t) {
  const directory = mkdtempSync(join(tmpdir(), 'at-pool-'));
  const path = join(directory, 'adapter.mjs');
  writeFileSync(path, `import { setTimeout as wait } from 'node:timers/promises';
    export default {
      preview() { return { model: 'stub' }; },
      async run({input}, {signal}) {
        if (globalThis.busy) throw Error('adapter globals overlapped');
        globalThis.busy = true;
        if (input.fail) throw Error('private input');
        await wait(input.ms ?? 100, undefined, {signal});
        if (input.timeout) return { dispatched:1, entries:[{stop:'timeout'}] };
        return {dispatched:1, entries:[{stop:input.invalid?'invalid-json':'final-response',
          noticeCode:'reasoning_budget_reached', httpStatus:200, answer: { id:input.id },
          usage:{input:10,output:7,reasoning:5,total:17}}]};
      },
      async complete() { return {answer:'secret',usage:{input:10,output:5,total:15}}; },
      async compare() {return {dispatched:2, entries:[{stop:'final-response'}, {stop:'invalid-json'}]};}
    };`);
  const db = openLedger(directory);
  t.after(()=>{db.close();rmSync(directory,{recursive:true,force:true});});
  return {directory,path,db,adapter: capacity => loadLiveAdapter(path,{directory,capacity})};
}

test('independent UI and CLI processes share two slots, contexts and a sanitised ledger', async t => {
  const { directory,path,db,adapter } = setup(t);
  const a = await adapter(2);
  const script = `import { loadLiveAdapter } from '${new URL('./pendra-pool.mjs',import.meta.url)}';
    const a = await loadLiveAdapter(process.argv[1], {directory:process.argv[2],capacity:2});
    await Promise.all([1,2].map(id=>a.run({input:{id,ms:280}},{role:'subject'})));`;
  const child = spawn(process.execPath,['--input-type=module','-e',script,path,directory],{stdio:'inherit'});
  const exited = once(child,'exit');
  const results = await Promise.all(['private input','secret','third'].map(id =>
    completion(a,{id: randomUUID(), role:'tester', input:{id,ms:250,invalid:id==='third'}})));
  assert.equal((await exited)[0],0);
  assert.deepEqual(results.map(s=>s.answer.id),['private input','secret','third']);
  assert.equal(results[2].usable,false);
  const saved = metrics(db);
  assert.equal(saved.totals.peak,2);
  assert.ok(saved.totals.overlapMs>0);
  assert.ok(saved.rows.some(r=>r.started-r.queued>=200));
  assert.equal(saved.totals.dispatched,5);
  assert.equal(saved.totals.invalidJson,1);
  assert.equal(saved.totals.measuredTokens,85);
  assert.equal(saved.totals.budgetNotices,5);
  assert.equal(saved.totals.measuredReasoning,25);
  assert.equal(saved.totals.measuredResponse,10);
  assert.equal(saved.totals.missingUsage,0);
  assert.equal(metrics(db,a.cohort).rows.length,3);
  assert.doesNotMatch(JSON.stringify(saved),/secret|private input/);
});

test('serial control is exclusive, queued abort never dispatches and comparison usage stays unknown', async t=>{
  const {db,adapter}=setup(t);
  const serial=await adapter(1), other=await adapter(2);
  const held=serial.run({input:{ms:200}},{});
  const controller=new AbortController();
  const cancelled=other.run({input:{}},{signal:controller.signal});
  controller.abort();
  await assert.rejects(cancelled);
  await Promise.all([held,other.complete({},{})]);
  await other.compare([],{});
  const {totals}=metrics(db);
  assert.equal(totals.peak,1);
  assert.equal(totals.cancelledBeforeStart,1);
  assert.equal(totals.dispatched,4);
  assert.equal(totals.tokensPerAcceptedResponse,null);
  assert.equal(totals.usageRecords,2);
  await assert.rejects(adapter(3));
});

test('unknown outcomes survive restart, prevent retry and need explicit reconciliation', async t=>{
  const {db,adapter}=setup(t);
  const a=await adapter(2);
  const trial=await completion(a,{id:randomUUID(),role:'tester',input:{timeout:true}});
  assert.equal(trial.outcomeUnknown,true);
  assert.equal(retryableTransport(trial),false);
  await assert.rejects(a.run({input:{fail:true}},{}), /Isolated/);
  const b=await adapter(2);
  const next=b.run({input:{}},{});
  await wait(70);
  const {rows,totals}=metrics(db);
  assert.equal(totals.unconfirmed,2);
  assert.equal(rows.at(-1).state,'queued');
  reconcile(db,trial.attemptId);
  assert.throws(()=>reconcile(db,trial.attemptId));
  await next;
  assert.equal(metrics(db).totals.unconfirmed,1);
});
