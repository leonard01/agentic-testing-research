import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fingerprint } from './review-evidence.mjs';
import { challenges } from './inventory-discovery.mjs';
import { completion } from './blind-spot-workflow.mjs';
import { captureCall } from './tp4-pilot.mjs';
import { profileOutputLimit } from './profile-policy.mjs';
import { batchIntervals, validateInventoryCall } from './inventory-archive.mjs';
import { replayStudies } from './inventory-tp5.mjs';
import { reviseTP5a, calculationReasoningLimit, highReasoningLimit, calculationRevision } from './tp5.mjs';
import { percentChange } from './profile-timing.mjs';

export const revisionArchive = new URL('./inventory-tp5a.json',import.meta.url);
const schema = 'inventory-tp5a@1';
const label = r=>r.headline.cannotComplete ? 'Incomplete' :
  r.headline.assessment==='Matches reviewed outcome' ? r.errors.length ? 'Field issue' : 'Correct' :
  r.headline.assessment;

const budgets = [
  [calculationReasoningLimit,profileOutputLimit],
  [highReasoningLimit,profileOutputLimit],
  [highReasoningLimit,4096],
];
function keyFor(id,limit,output) {
  const settings = limit===calculationReasoningLimit ? [] : output===profileOutputLimit ? [limit] : [limit,output];
  return [id,'TP5a',calculationRevision,...settings].join('-');
}
const sourceKey = original=>fingerprint(original.stages.map(s=>[s.id,s.inputKey,s.settings,s.answer]));

// The trusted adapter must explicitly set the selected reasoning budget. A
// different provider configuration must not be reported as a matched trial.
export async function captureRevision(fixture,original,adapter,limit=calculationReasoningLimit,outputLimit=profileOutputLimit) {
  assert.ok(budgets.some(([r,o])=>r===limit && o===outputLimit),'Invalid revision budget');
  const stamp=batchIntervals();
  let call;
  const result = await reviseTP5a(fixture,original,async(role,input)=>{
    const prior=original.stages.at(-1).settings;
    const preview=adapter.preview(input,outputLimit);
    assert.equal(preview.model,prior.model);
    assert.equal(preview.temperature,prior.temperature);
    assert.equal(preview.max_tokens,outputLimit);
    assert.equal(preview.reasoning?.max_tokens,limit,'Adapter reasoning budget mismatch');
    const stage=await completion(adapter,{id:randomUUID(),role,input,outputLimit,timeoutMs:300000});
    call={key:keyFor(fixture.id,limit,outputLimit),basis:sourceKey(original),revision:fixture.revision,
      ...captureCall(stage),...stamp(stage),settings:{...stage.settings,reasoningLimit:limit}};
    return {...stage,id:call.key,settings:call.settings};
  });
  return {result,call};
}

export function freezeRevisions(calls) {
  return {schema,calls,checksum:fingerprint(calls)};
}

// Rebuild the exact five old requests and compare their outputs with one new
// judgment. Never replace a historical score or mix revisions across a pair.
export async function replayRevisions(archive=JSON.parse(readFileSync(revisionArchive,'utf8')),sources) {
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.calls),'Changed TP5a revision');
  const screens = sources ?? await replayStudies();
  const pending = new Map(archive.calls.map(row=>[row.key,row]));
  assert.equal(pending.size,archive.calls.length,'Duplicate revised judgment');
  const records=[];
  for (const source of screens.filter(s=>s.summary.tp5)) {
    const {fixtures} = challenges.find(c=>c.id===source.plan.id);
    for (const [index,run] of source.runs.entries()) {
      for (const [limit,outputLimit] of budgets) {
        const key = keyFor(run.id,limit,outputLimit);
        const row = pending.get(key);
        if (!row) continue;
        pending.delete(key);
        const original = run.byName.TP5a;
        assert.equal(row.basis,sourceKey(original),
          'Original TP5a evidence changed');
        assert.deepEqual(row.settings,{...original.stages.at(-1).settings,reasoningLimit:limit,outputLimit});
        const result = await reviseTP5a(fixtures[index],original,(role,input)=>{
          validateInventoryCall(row,role,input,run.revision,outputLimit);
          return {...row,id:key,input};
        });
        const standalone = result.cost.standalone;
        const before = original.cost.standalone;
        const summary = {replyId:run.id, purpose:source.summary.tp5.purpose,
          original:label(original), revised:label(result), verdict:result.headline.verdict,
          problem:result.problem, differences:result.errors,
          reused:result.stages.filter(s=>s.reused).map(s=>s.id),
          incremental:result.cost.incremental,standalone,
          tokenChange:result.headline.cannotComplete ? null : percentChange(standalone.tokens,before.tokens),
          timeChange:result.headline.cannotComplete ? null : percentChange(standalone.elapsedMs,before.elapsedMs),
          reasoningLimit:limit,outputLimit,limitReached:!!row.reasoningLimitReached,
          findings:row.answer?.findings};
        records.push({summary,result});
      }
    }
  }
  assert.equal(pending.size,0,'Unknown revised trace');
  return records;
}
