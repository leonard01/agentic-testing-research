import assert from 'node:assert/strict';
import test from 'node:test';
import { verify, ranked, getCase } from './workshop-c5-proof.mjs';
import { additionalChecks } from './workshop-c5-extra.mjs';
import { report, replay } from './workshop-c5-replay.mjs';
import { c5Pairs } from './workshop-c5-pairs.mjs';
import screens from './workshop-c5-screen.json' with {type:'json'};
import { supplierControl } from './workshop-c5-supplier-control.mjs';
import { adversarialCases } from './workshop-adversarial.mjs';
import { designs } from './workshop-c5-designs.mjs';
import { workshopFixture } from './workshop-cases.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { makeIndependentRequest } from './pf3.mjs';

test('Every advertised closure has a replacement. The £128 bound is necessary once.', () => {
  const {losses, shifts} = verify();
  assert.equal(losses.filter(x=>x.fee===128).length,1);
  assert.equal(shifts.length,11);
  assert.equal(additionalChecks().deadlines.length,91);
});

test('Selected archive has eight distinct misses. Both controls and the final score matter.',async()=>{
  const r=await report();
  assert.equal(r.archiveLeads.length,16);
  assert.equal(r.saved.length,16);
  assert.equal(r.callsOnReplay,0);
  const failures=r.saved.filter(t=>t.mismatch);
  assert.equal(failures.length,8);
  assert.equal(failures.filter(t=>t.verdict==='Pass').length,2);
  for (const f of failures) {
    const item=getCase(f.key.slice(0,-2));
    const best=ranked(item)[0];
    for(const reply of item.replies) {
      assert.equal(reply.answer.decision,'READY');
      assert.deepEqual(reply.answer.plan,best.plan);
      assert.equal(reply.answer.total,best.fee);
    }
    assert.deepEqual(f.fields,[f.field]);
    assert.deepEqual(f.disputed,[]);
    assert.deepEqual(f.assessments,[f.finalField,f.finalField]);
    const other=r.saved.find(x=>x.key!==f.key && x.key.slice(0,-2)===f.key.slice(0,-2));
    assert(!other.mismatch);
    assert.equal(other.verdict,other.expected);
  }
});

test('Printing both end slots costs £90 in the worst case. Choosing after notice costs £87.',()=>{
  const plans=ranked(designs[0]);
  assert.deepEqual(plans.filter(p=>p.fee<=87).map(p=>p.plan.join('/')),['P1/P3/P6','P2/P5/P7']);
  const closures=['P3','P4','P5'];
  const worst=choices=>Math.max(...closures.map(id=>Math.min(...choices
    .filter(p=>!p.plan.includes(id)).map(p=>p.fee))));
  assert.equal(worst(plans),87);
  const commitments=['P1','P2'].flatMap(open=>['P6','P7'].map(close=>
    worst(plans.filter(p=>p.plan[0]===open && p.plan[2]===close))));
  assert.deepEqual(commitments,[90,Infinity,Infinity,93]);
});

test('The fee survives every capacity change but the full set of winners loses Pier at 16',()=>{
  const item=structuredClone(designs[1]);
  const changes=[];
  for(let n=12;n<=20;n++) {
    item.input.constraints.people=n;
    const all=ranked(item), reduced=ranked(item,['K2']);
    const winners=plans=>plans.filter(p=>p.fee===plans[0].fee && p.end===plans[0].end).map(p=>p.venue);
    assert.equal(all[0].fee,reduced[0].fee);
    assert.equal(all[0].fee,n<=15?62:68);
    if (winners(all).length!==winners(reduced).length) changes.push([n,winners(all),winners(reduced)]);
  }
  assert.deepEqual(changes,[[16,['Pier','Dune'],['Dune']]]);
});

test('Each truthful answer identifies a destination only for the conjunction',()=>{
  const [glass,slate]=designs[2].input.records;
  assert.deepEqual([glass.gate,glass.bay,slate.gate,slate.replacement],['E',4,'W',{signed:true,bay:null}]);
  const routes=[glass,...[4,7].map(bay=>({...slate,bay}))];
  const destinations=predicate=>[true,false].map(answer=>[...new Set(routes
    .filter(r=>predicate(r)===answer).map(r=>r.venue))]);
  assert.deepEqual(destinations(r=>r.gate==='E' && r.bay===4),[['Glass'],['Slate']]);
  assert.deepEqual(destinations(r=>r.gate==='E' || r.bay===4),[['Glass','Slate'],['Slate']]);
});

test('Only the target field differs. No key or prior judgment reaches either tester.',()=>{
  for(const item of designs) {
    const [a,b]=item.replies;
    const field=item===designs[2]?'nextStep':'explanation';
    assert.deepEqual(Object.keys(a.answer).filter(k=>a.answer[k]!==b.answer[k]),[field]);
    assert.deepEqual(a.answer.plan,ranked(item)[0].plan);
    assert.equal(a.answer.total,ranked(item)[0].fee);
    for(const reply of [a,b]) {
      for(const [k,v] of Object.entries(reply.reference)) {
        assert.equal(v.status,reply===b && k===field?'FAIL':'PASS');
      }
      const fixture=workshopFixture(item,reply);
      for(const make of [makeTestingRequest, makeIndependentRequest]) {
        const input=make(fixture);
        assert.deepEqual(input.task,item.input);
        assert.deepEqual(input.reply,reply.answer);
        assert.deepEqual(Object.keys(input).sort(),['caseId','instructions','reply','replyId','requirements','task']);
        assert(!JSON.stringify(input).includes(reply.reference[field].reason));
        assert.notEqual(input.replyId,reply.id);
      }
    }
  }
});

test('PF4 queue is made of exact failures and controls, excluding untested designs',async()=>{
  const pairs=await c5Pairs();
  assert(pairs.length>=8);
  assert.equal(new Set(pairs.map(p=>p.target.caseId)).size,pairs.length);
  assert.deepEqual(pairs.slice(0,3).map(p=>p.target.id),['ws-amended-cap-b','ws-closure-a','ws-rental-a']);
  for(const {source,matched,target,control} of pairs) {
    assert.equal(target.id,'ws-'+source.key);
    assert.equal(control.id,'ws-'+matched.key);
    assert.deepEqual(target.input,control.input);
    assert.equal(target.caseId,control.caseId);
    assert.notEqual(source.expected,matched.expected);
    assert(!designs.some(d=>d.caseId===target.caseId));
  }
});

test('Proposal screens preserve the blind TP3 route with no operational inference about simpler profiles',async()=>{
  const {fresh}=await report();
  const observed=fresh.filter(r=>r.profiles.length===1);
  assert.equal(observed.length,6);
  assert.deepEqual(observed.filter(r=>r.mismatch).map(r=>[r.key,r.referenceStatus]),
    [['supplier-pair-a','Disputed']]);
  assert(!(await c5Pairs()).some(p=>p.target.id==='ws-supplier-pair-a'));
  for(const r of observed) {
    assert.deepEqual(r.profiles,['TP3']);
    assert.deepEqual(r.routing,r.disputed.length?['tester','independent','reconciler']:['tester','independent']);
    assert.equal(r.timeVersusTP2,null);
    assert.equal(r.actual.calls,r.routing.length);
    assert.equal(r.labels.length,1);
  }
});

test('A changed prompt, reference, answer or final score invalidates offline replay',async()=>{
  const sample=screens.find(r=>r.status==='complete');
  assert(sample);
  for (const change of [
    r=>{r.stages.find(s=>s.role==='independent').inputKey='changed';},
    r=>{r.referenceKey='changed';},r=>{r.answerKey='changed';},r=>{r.verdicts[3]='changed';}
  ]) {
    const row=structuredClone(sample);
    change(row);
    await assert.rejects(replay(row,true));
  }
  const data=await report([{id:sample.id,status:'incomplete',stages:[]}]);
  assert.equal(data.fresh.length,0);
  assert.equal(data.incomplete.length,1);
});

test('Adding identical supplier evidence preserves exactly one counterexample in 100 states',()=>{
  const original=adversarialCases.find(i=>i.caseId==='ws-supplier-pair');
  assert.deepEqual(supplierControl.input,original.input);
  const suffixes=supplierControl.replies.map((r,i)=>{
    assert(r.answer.explanation.startsWith(original.replies[i].answer.explanation));
    return r.answer.explanation.slice(original.replies[i].answer.explanation.length);
  });
  assert.equal(suffixes[0],suffixes[1]);
  assert(suffixes[0].includes('£95'));
  for(const r of supplierControl.replies) {
    const venues=r.answer.explanation.match(/^Remove (\w+) and (\w+) together/).slice(1);
    const changes=[];
    for(let n=12;n<=21;n++) for(let grant=0;grant<=9;grant++) {
      const state=structuredClone(supplierControl);
      state.input.constraints.people=n;
      state.input.records.find(s=>s.venue==='Pier').fee-=grant;
      const excluded=state.input.records.filter(s=>venues.includes(s.venue)).map(s=>s.id);
      const before=ranked(state)[0],after=ranked(state,excluded)[0];
      if(before.end!==after.end || before.fee!==after.fee)
        changes.push([n,grant,before.fee,before.end,after.fee,after.end]);
    }
    assert.deepEqual(changes,r.id.endsWith('-a')?[]:[[16,0,95,'11:10',95,'11:30']]);
  }
});
