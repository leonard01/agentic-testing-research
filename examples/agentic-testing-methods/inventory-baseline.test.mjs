import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { captureScreen,freezeScreens,replayScreens,discoveryReport } from './inventory-screen.mjs';
import { baselines } from './inventory-fixtures.mjs';
import { liveInventory, livePlan } from './inventory-live.mjs';
import { reviewPack } from './inventory-reference.mjs';
import { captureInventory, replayInventory, archiveOf } from './inventory-archive.mjs';
import { inventorySummary } from './inventory-report.mjs';
import { fingerprint } from './review-evidence.mjs';
import { checkedAdjudication } from './profile-calculation.mjs';

function scripted() {
  const calls = [];
  return {
    calls, preview: () => ({ model: 'offline-test', temperature: 0 }),
    async run({ input }, options) {
      calls.push(input);
      assert.equal(options.retries, 0);
      assert.equal(options.maxCompletions, 1);
      let answer;
      if (input.testDesign) {
        const item = { field: 'result', conclusion: 'insufficient', finding: 'One test.', runIds: [], contraryRunIds: [] };
        answer = { reliability: { ...item, possibleCause: 'Unknown' }, adequacy: { ...item, counterexample: 'Incorrect total.' },
          recommendation: 'Check independently.' };
        if(input.calculationEvidence)answer.calculationReview={status:'independent',fields:[],reason:'Direct evidence.'};
      } else {
        assert.ok(!('reference' in input || 'expectedDecision' in input || 'faults' in input.task));
        if (input.assessments && (input.instructions.includes('and evidence. Copy both IDs')
            || input.instructions.includes('caseId, replyId, evidence, calculation'))) {
          answer = { caseId:input.caseId, replyId:input.replyId, evidence:input.requirements.map(({field})=>
            ({field,status:'SUPPORTED',recordIds:[],reason:'Test evidence'})) };
        } else if (input.reply) {
          answer = { caseId: input.caseId, replyId: input.replyId, findings: input.requirements.map(({ field }) =>
            ({ field, quote: input.reply[field], recordIds: ['ORDER'], verdict: 'PASS', claim: 'none', rationale: 'Scripted test only.' })) };
        } else {
          answer = { caseId: input.caseId, evidence: input.requirements.map(({ field }) =>
            ({ field, status: 'SUPPORTED', recordIds: ['ORDER'], reason: 'Scripted solution.' })) };
        }
        if (input.instructions.includes('ONE short formula string')) answer.calculation = null;
      }
      return { dispatched: 1, entries: [{ stop: 'final-response', answer, usage: { input: 80, output: 20, total: 100 } }] };
    },
  };
}

test('staged discovery reuses blind evidence and must show the same miss before testing another arrangement',async t=>{
  const dir = mkdtempSync(join(tmpdir(),'inventory-screen-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const folder = pathToFileURL(dir+sep);
  const adapter=scripted();
  const profiles=['TP1','TP2','TP3','TP4a','TP4b'];
  const id='race';
  await captureScreen({id,profiles:['TP1']},adapter,folder);
  assert.equal(adapter.calls.length,2);
  await assert.rejects(captureScreen({id,profiles:['TP1','TP4a']},adapter,folder),/preceding-profile/);
  assert.equal(adapter.calls.length,2);
  const candidate=await captureScreen({id,profiles},adapter,folder);
  assert.deepEqual(candidate.summary.sharedMisses,['inv-race-b']);
  const screen=await captureScreen({id,profiles,reviews:['TP3','TP4a','TP4b']},adapter,folder);
  assert.equal(screen.summary.group,'Disputed');
  assert.deepEqual(screen.summary.sharedMisses,[]);
  const report=discoveryReport(await replayScreens(freezeScreens([screen])));
  assert.equal(report.usage.review.calls,8);
  assert.equal(report.usage.testing.calls,13);
  assert.equal(report.usage.total.calls,adapter.calls.length);
  assert.equal(screen.calls.filter(call=>call.role==='solver').length,1);
  assert.equal(screen.calls.filter(call=>call.role==='adjudicator').length,4);
  assert.deepEqual(screen.summary.reviewed,['TP3','TP4a','TP4b']);
  const fromHigh = await captureScreen({id:'backfill',profiles:['TP3']},adapter,folder);
  const fromShared = await captureScreen({id:'backfill',profiles:['TP3','TP1']},null,folder);
  assert.deepEqual(fromHigh.calls,fromShared.calls);
  assert.equal(fromShared.runs[1].byName.TP1.headline.assessment,'False pass');
});

test('an interrupted control is retained and cannot substitute for a planned TP4 assessment', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'inventory-interrupted-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const adapter=scripted();
  const run=adapter.run;
  adapter.run=async (...args)=>{
    const value=await run(...args);
    if(adapter.calls.length===2) {
      value.entries[0].answer=null;
      value.entries[0].stop='invalid-json';
    }
    return value;
  };
  const plan={id:'backfill',profiles:['TP3','TP4a','TP4b']};
  const screen=await captureScreen(plan,adapter,pathToFileURL(dir+sep));
  const results=screen.runs[0].byName;
  assert.ok(results.TP3.headline.cannotComplete);
  assert.equal(results.TP3.stages[1].usable,false);
  assert.equal(results.TP4a.stages[1].usable,true);
  assert.equal(results.TP4a.stages[1].id,results.TP4b.stages[1].id);
  assert.notEqual(results.TP3.stages[1].id,results.TP4b.stages[1].id);
  await replayScreens(freezeScreens([screen]));
});

test('a fresh assessment dispatches only its selected workflow plus the optional RP1', async () => {
  for (const [profile, expected] of Object.entries({ TP0: 0, TP1: 1, TP2: 2, TP3: 2, TP4a: 4, TP4b: 4, TP5a: 5, TP5b: 5, TP5c: 5 })) {
    const a = scripted();
    const plan = livePlan({ mode: 'assessment', confirmLive: true, profile, replyId: baselines[0].id, review: true });
    const { record, calls } = await liveInventory(plan, a, a);
    assert.equal(calls.length, expected + 2, profile);
    if(expected>=4)assert.equal(record.profile.adjudication,checkedAdjudication);
    assert.equal(record.verification.analysis.status, 'Complete');
    assert.equal(record.verification.key.length, 64);
    assert.equal(calls.at(-2).role, 'result-reviewer');
    assert.deepEqual(calls.at(-2).input.reply, baselines[0].answer);
    assert.equal('initialAssessment' in calls.at(-2).input, false);
    assert.equal(calls.at(-1).role, 'result-reliability-reviewer');
    assert.equal(calls.at(-1).input.testDesign.profile.id, record.profile.id);
  }
  assert.throws(() => livePlan({ mode: 'subject', exercise: 'reserve' }));
  assert.throws(() => livePlan({ mode: 'subject', exercise: '__proto__', confirmLive: true }));
  assert.throws(() => livePlan({ mode: 'assessment', replyId: 'unknown', profile:'TP1', review: false, confirmLive: true }));
});

test('a blind human review pack contains all six traces but no profile, outcome or draft labels', () => {
  const pack = reviewPack();
  assert.equal(new Set(pack.map(p => p.token)).size, 6);
  for (const item of pack) {
    assert.deepEqual(Object.keys(item), ['token','task','requirements','reply','timeline','final']);
    assert.equal('faults' in item.task, false);
    assert.equal('reference' in item, false);
    assert.ok(baselines.some(f => fingerprint(f.answer) === fingerprint(item.reply)));
  }
});

test('scripted accounting, detached review binding and archive validation need no provider', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'inventory-controls-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const d = pathToFileURL(dir + sep);
  const adapter = scripted();
  const captured = await captureInventory(adapter, d);
  const saved = JSON.parse(readFileSync(new URL('inventory-captures.json', d)));
  const replay = await replayInventory(saved);
  const report = inventorySummary(replay);
  assert.equal(report.usage.total.calls, adapter.calls.length);
  assert.equal(report.usage.testing.calls, 39);
  assert.equal(report.usage.review.calls, 42);
  assert.equal(report.usage.total.tokens, adapter.calls.length * 100);
  assert.equal(report.usage.standalone.calls, 78);
  assert.equal(report.covered, 6);
  assert.equal(report.reviewed, 3);
  assert.equal(report.profiles[1].falsePasses, 2);
  for (const run of replay.runs) {
    assert.equal(new Set(run.results.map(r => r.baselineReview.stage.id)).size, 1);
    assert.equal(new Set(run.results.map(r => r.baselineReview.analysis.attempts[0].id)).size, 6);
    assert.equal(run.results[1].stages[0].id, run.results[5].stages[0].id);
    assert.notEqual(run.results[4].stages.at(-1).id, run.results[5].stages.at(-1).id);
  }
  const change = structuredClone(captured.calls);
  change[0].inputKey = 'stale';
  await assert.rejects(replayInventory(archiveOf(change)), /Changed assessment/);
  await assert.rejects(replayInventory(archiveOf([...captured.calls, captured.calls[0]])), /Duplicate/);
  await assert.rejects(replayInventory(archiveOf(captured.calls.slice(0,-1))), /Missing call/);
  saved.calls[0].usage.total++;
  await assert.rejects(replayInventory(saved), /Changed Inventory recording/);
});
