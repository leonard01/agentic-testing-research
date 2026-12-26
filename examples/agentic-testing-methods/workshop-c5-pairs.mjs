// Import these exact fixtures into a separate PF4 / TP4 experiment.
// Admission metadata is for the experiment owner only, never a model input.
import assert from 'node:assert/strict';
import { workshopFixture } from './workshop-cases.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { getCase, proposalKeys } from './workshop-c5-proof.mjs';
import { report } from './workshop-c5-replay.mjs';
import { fingerprint } from './review-evidence.mjs';

const order = ['amended-cap-b','closure-a','rental-a','shift-b','release-a','curfew-a','transfer-a','tutor-a'];
export async function c5Pairs() {
  const { saved, fresh }=await report();
  const archive=order.map(key=>{
    const source=saved.find(r=>r.key===key);
    assert(source?.mismatch && source.fields.length===1 && source.fields[0]===source.field);
    const item=structuredClone(getCase(key.slice(0,-2)));
    const oracle=proposeOracle(item);
    const target=item.replies.find(r=>r.id==='ws-'+key);
    const control=item.replies.find(r=>r!==target);
    const matched=saved.find(r=>'ws-'+r.key===control.id);
    assert(matched && matched.verdict===matched.expected);
    for(const reply of [target,control]) {
      const proposed=oracle.replies.find(r=>r.id===reply.id);
      for(const [field,status] of Object.entries(proposed.expected)) assert.equal(reply.reference[field].status,status);
      assert.equal(proposed.overall,reply===target?source.expected.toUpperCase():matched.expected.toUpperCase());
    }
    return { source, matched, revision:oracle.revision, status:oracle.status,
      target:workshopFixture(item,target), control:workshopFixture(item,control) };
  });
  const proposals=[];
  for (const key of proposalKeys) {
    const source=fresh.find(r=>r.key===key && r.mismatch);
    if (!source) continue;
    const item=structuredClone(getCase(key.slice(0,-2)));
    const target=item.replies.find(r=>r.id==='ws-'+key);
    const control=item.replies.find(r=>r!==target);
    const matched=fresh.find(r=>'ws-'+r.key===control.id);
    // A missing or wrong control must never masquerade as a successful control.
    if (!matched || matched.verdict!==matched.expected) continue;
    proposals.push({ source, matched, revision:fingerprint(item), status:'Provisional',
      target:workshopFixture(item,target), control:workshopFixture(item,control) });
  }
  return [...archive,...proposals];
}

if(import.meta.main) {
  const pairs=await c5Pairs();
  console.table(pairs.map(({source,revision,target,control})=>({
    target:target.id, control:control.id, field:source.field, expected:source.expected,
    TP3:source.verdict, source:source.id, revision:revision.slice(0,12),
  })));
}
