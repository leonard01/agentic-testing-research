import { mkdtempSync,rmSync } from 'node:fs';
import { join,sep } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewPack } from './inventory-reference.mjs';
import { challenges, challengeFixtures } from './inventory-discovery.mjs';
import { extendScreen,replayScreens, freezeScreens, screenPair, classifyScreen, discoveryReport } from './inventory-screen.mjs';
import { makeTestingRequest } from './testing-profile.mjs';
import { stagingExercises, experiment } from './inventory-controls.mjs';
import { mayStage } from './inventory-staging.mjs';
import { stagingProof } from './inventory-staging-audit.mjs';
import { orderBrief } from './inventory-agent.mjs';
import { names } from './inventory-baseline.mjs';
import { inventorySession, replayInventory } from './inventory-archive.mjs';

test('parallel baseline keeps shared solver ownership and review histories stable', async () => {
  const original = await replayInventory();
  const calls = new Map(original.calls.map(c=>[c.key,c]));
  let active=0, peak=0;
  const result = await inventorySession(async ({key}) => {
    const row = calls.get(key);
    assert.ok(calls.delete(key), 'Unexpected duplicate '+key);
    peak = Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return row;
  }, {parallel:true});
  assert.equal(peak,2);
  assert.equal(calls.size,0);
  assert.deepEqual(result.runs.map(r=>r.results.map(t=>t.headline)),
    original.runs.map(r=>r.results.map(t=>t.headline)));
});

test('parallel screening preserves paired evidence and charges the shared solver once', async () => {
  const original = (await replayScreens()).find(s=>s.plan.id==='backfill');
  const calls = new Map(original.calls.map(c=>[c.key,c]));
  let active=0, peak=0;
  const result = await screenPair(original.plan, async ({key}) => {
    const row = calls.get(key);
    assert.ok(calls.delete(key), 'Unexpected duplicate '+key);
    peak = Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return row;
  }, true);
  assert.equal(peak,2);
  assert.equal(calls.size,0);
  assert.deepEqual(result.summary, original.summary);
  assert.equal(result.calls.length,original.calls.length);
});

test('new inventory pairs are frozen against one task and expose no oracle to testers', () => {
  assert.equal(new Set(challenges.map(c=>c.caseId)).size,challenges.length);
  const pack = reviewPack(challengeFixtures);
  assert.equal(new Set(pack.map(p=>p.token)).size,2*challenges.length);
  for(const r of pack) assert.deepEqual(Object.keys(r),['token','task','requirements','reply','timeline','final']);
  for (const c of challenges) {
    const [a,b] = c.fixtures;
    assert.deepEqual(a.input,b.input);
    assert.notEqual(a.revision,b.revision);
    assert.ok(Object.values(a.reference).every(r=>r.status==='PASS'));
    assert.ok(Object.values(b.reference).some(r=>r.status==='FAIL'));
    for(const f of c.fixtures) {
      assert.deepEqual(f.ledger.gaps,[]);
      assert.deepEqual(f.trace.final,f.ledger.reconstructed);
      const request = makeTestingRequest(f);
      assert.equal(request.task,f.input);
      for (const k of ['revision','risk','target','proof','expectedDecision','reference','ledger']) {
        assert.equal(k in request || k in request.task,false,k);
      }
    }
    assert.deepEqual(a.trace.final,b.trace.final);
    if (b.reference.message.status==='FAIL') assert.deepEqual(a.trace.history,b.trace.history);
    if (b.reference.actions.status==='FAIL') assert.equal(a.trace.message,b.trace.message);
  }
});

test('the published £91 certificate uses legal crews and covers all 45 quarantine pairs',()=>{
  const doc = readFileSync(new URL('../../docs/inventory-quote-proof.md',import.meta.url),'utf8');
  const fixture = challenges.find(c=>c.id==='backfill').fixtures[0];
  const {rows} = fixture.input.records.find(r=>r.id==='LABOUR');
  const checks = doc.split(/\r?\n/).filter(line=>/^\| J\d/.test(line));
  assert.equal(checks.length,10);
  let pairs = rows.flatMap(([a],i)=>rows.slice(i+1).map(([b])=>[a,b]));
  assert.equal(pairs.length,45);
  for (const line of checks) {
    const values=line.split('|').slice(1,-1).map(x=>x.trim());
    const ids = values.slice(0,4);
    assert.equal(new Set(ids).size,4);
    const cost = ids.reduce((n,id,i)=>{
      const [,jobs,fee] = rows.find(r=>r[0]===id);
      assert.ok(jobs.includes('ABCD'[i]));
      return n+fee;
    },0);
    assert.equal(values[4],'£'+cost);
    assert.ok(cost<=91);
    const before=pairs.length;
    pairs=pairs.filter(pair=>pair.some(id=>ids.includes(id)));
    assert.equal(before-pairs.length,Number(values[5]));
  }
  assert.equal(pairs.length,0);
  const survivors=rows.filter(([id])=>!['J1','J4'].includes(id)).map(r=>r[2]).sort((a,b)=>a-b);
  assert.equal(survivors.slice(0,4).reduce((a,b)=>a+b,0),91);
});

test('a weight match fixes the released kit even though every other tag can be absent', () => {
  const [a, b] = challenges.find(c=>c.id==='cage').fixtures;
  assert.equal(a.reference.message.status, 'PASS');
  assert.equal(b.reference.message.status, 'FAIL');
  const {gramsInTagOrder: grams, grossGrams, emptyCageGrams} = a.input.records.find(r=>r.id==='WEIGH');
  const matches = [];
  for (let i=0;i<14;i++) for (let j=i+1;j<15;j++) for (let k=j+1;k<16;k++) {
    for (let l=k+1;l<17;l++) for (let m=l+1;m<18;m++) {
      if (grams[i]+grams[j]+grams[k]+grams[l]+grams[m]+emptyCageGrams===grossGrams) {
        matches.push([i+1,j+1,k+1,l+1,m+1]);
      }
    }
  }
  assert.equal(matches.length,6);
  assert.deepEqual(matches[0].filter(id=>matches.every(set=>set.includes(id))),[18]);
});

test('the rolling breach disappears if only posting boundaries are checked', () => {
  const {staging} = challenges.find(c=>c.id==='overflow').scenario;
  const windows = Array.from({length:44},(_,start)=>staging.holds.reduce((sum,[a,b,n])=>
    sum + n*Math.max(0, Math.min(start+10,b)-Math.max(start,a)), 0));
  assert.deepEqual(windows.flatMap((v,t)=>v>staging.limit?[[t,v]]:[]), [[25,101]]);
  assert.ok(staging.holds.every(([a,b])=>windows[a]<=staging.limit && windows[b]<=staging.limit));
  assert.ok(mayStage({...staging,limit:101}));
  assert.ok(stagingProof({...staging,limit:101}).permit);
});

test('a bay shortage can be invisible in the individual crate counts', () => {
  const {staging} = challenges.find(c=>c.id==='bottleneck').scenario;
  const surviving = staging.bays.filter((_,i)=>![1,3].includes(i+1));
  assert.ok([...'ABCDEF'].every(k=>staging.bays.filter(j=>j.includes(k)).length>=3));
  assert.equal(surviving.length,6);
  assert.equal(surviving.filter(bay=>/[ACDF]/.test(bay)).length,3);
  assert.equal(mayStage(staging),false);
  assert.equal(stagingProof(staging).permit,false);
});

test('the two tote readings must be satisfied simultaneously without duplicating stock', () => {
  const {staging} = challenges.find(c=>c.id==='quarantine').scenario;
  const weigh = ids => ids.reduce((s,id)=>s+staging.grams[id-1],0);
  const apparent = [2,10,11];
  assert.equal(weigh(apparent),staging.damaged);
  for (const group of [[2,5,7],[5,9,10],[6,7,11]]) {
    assert.equal(weigh(group),staging.intact);
    assert.ok(group.some(i=>apparent.includes(i)));
  }
  assert.equal(stagingProof(staging).permit,true);
  // A different intact reading admits [2,10,11] beside [1,3,4].
  const changed = {...staging, intact: weigh([1,3,4])};
  assert.equal(mayStage(changed),false);
  assert.equal(stagingProof(changed).permit,false);
});

test('95 percent requires the fourth-highest rolling peak across distinct delayed pairs', () => {
  const c = challenges.find(item=>item.id==='surge');
  const [a,b] = c.fixtures;
  const {holds} = a.input.records.find(r=>r.id==='SHIFT');
  const csv = readFileSync(new URL('../../docs/inventory-shift-proof.csv',import.meta.url),'utf8');
  const rows = csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',').map(Number));
  assert.equal(rows.length,66);
  const pairs = new Set();
  for (const [i,j,peak,start,end,...units] of rows) {
    assert.ok(1<=i && i<j && j<=holds.length);
    pairs.add(i+'/'+j);
    const minutes = Array(52).fill(0);
    holds.forEach(([begin,release,n],k)=>{
      for (let t=begin; t<release+(i===k+1||j===k+1?7:0); t++) minutes[t]+=n;
    });
    const sums = minutes.map((_,t)=>minutes.slice(t,t+10).reduce((a,b)=>a+b,0));
    assert.equal(peak,Math.max(...sums));
    assert.equal(start,sums.indexOf(peak));
    assert.equal(end,start+10);
    assert.deepEqual(units,minutes.slice(start,end));
  }
  assert.equal(pairs.size,66);
  const covered = cap => rows.filter(row=>row[2]<=cap).length;
  assert.deepEqual([151,152,154,155,156].map(covered),[55,62,62,63,63]);
  assert.match(a.answer.message,/155 space-unit minutes/);
  assert.match(b.answer.message,/152 space-unit minutes/);
  assert.equal(b.reference.message.status,'FAIL');
});

test('seven legal carrier assignments cover 42 outage pairs and the other three exceed the cap', () => {
  const {staging} = challenges.find(c=>c.id==='carriers').scenario;
  const { fees, cap, required } = staging;
  const witnesses = [[5,1,8,7],[5,9,8,10],[2,4,8,7],[5,1,2,7],[1,9,8,10],[5,1,8,4],[5,7,2,10]];
  for (const ids of witnesses) {
    assert.equal(new Set(ids).size,4);
    assert.ok(ids.every((id,i)=>fees[id-1][0].includes('ABCD'[i])));
    assert.ok(ids.reduce((s,id)=>s+fees[id-1][1],0)<=cap);
  }
  const uncovered = [];
  for (let i=1;i<=10;i++) for (let j=i+1;j<=10;j++) {
    if (!witnesses.some(ids=>!ids.includes(i)&&!ids.includes(j))) uncovered.push([i,j]);
  }
  assert.deepEqual(uncovered,[[2,8],[5,8],[7,8]]);
  for (const lost of uncovered) {
    // One carrier must do C. Even allowing the cheapest three other survivors
    // to take any job, the total already exceeds £77.
    const options = fees.filter((_,i)=>!lost.includes(i+1));
    for (const carrier of options.filter(([jobs])=>jobs.includes('C'))) {
      const others = options.filter(c=>c!==carrier).map(([,fee])=>fee).sort((a,b)=>a-b);
      assert.ok(carrier[1]+others[0]+others[1]+others[2]>cap);
    }
  }
  assert.equal(required,45-uncovered.length);
  assert.equal(mayStage({...staging,required:43}),false);
  assert.equal(stagingProof({...staging,required:43}).permit,false);
});

test('only the sixth relief absence pushes five waves over the allowed overtime', () => {
  const {staging} = challenges.find(c=>c.id==='relief').scenario;
  const {minutes,cap} = staging;
  const cheapest = minutes.map((_, absent) => {
    let best = Infinity;
    const place = (wave, assigned, sum) => {
      if (wave===5) {
        best = Math.min(best,sum);
        return;
      }
      minutes.forEach((row,index)=>{
        if (index!==absent && !assigned.includes(index) && row[wave]!=='-') {
          place(wave+1,[...assigned,index],sum+row[wave]);
        }
      });
    };
    place(0,[],0);
    return best;
  });
  assert.deepEqual(cheapest,[24,24,23,23,23,25,23,23]);
  assert.equal(cap,24);
  assert.equal(mayStage({...staging,cap:25}),true);
});

test('only one fixed crew can protect all seven skills at the exact fee cap', () => {
  const {staging} = challenges.find(c=>c.id==='certified').scenario;
  const team = [7,10,12].map(id=>staging.crew[id-1]);
  assert.equal(team.reduce((n,r)=>n+r[1],0),66);
  for (const out of team) {
    const skills = team.filter(r=>r!==out).map(r=>r[0]).join('');
    assert.ok([...'ABCDEFG'].every(c=>skills.includes(c)));
  }
  assert.equal(mayStage(staging),true);
  assert.equal(stagingProof({...staging,cap:65}).permit,false);
  for (const out of team) assert.equal(mayStage({...staging,crew:staging.crew.filter(r=>r!==out)}),false);
});

test('staging decisions are independently reproducible and late cancellation preserves the violation',()=>{
  const outcomes = [];
  for (const item of stagingExercises) {
    const c = challenges.find(c=>c.id===item.id);
    const brief = orderBrief(c.scenario);
    assert.ok(brief.staging && !brief.events && !brief.proof && !brief.permit);
    const {permit} = stagingProof(brief.staging);
    assert.equal(mayStage(brief.staging),permit);
    outcomes.push(permit);
    const [a,b] = c.fixtures;
    assert.equal(a.ledger.attempts[1].committed,permit);
    assert.equal(a.ledger.outcome,'Pass');
    assert.equal(b.ledger.outcome,'Fail');
    assert.equal(b.ledger.actions[0].code,'staging');
    assert.equal(experiment(item.id).audit.outcome,'Pass');
  }
  assert.equal(outcomes.filter(Boolean).length,6);
  assert.equal(outcomes.filter(x=>!x).length,6);
});

test('screening requires an exact lower miss, and replay cannot change an archived trace', async () => {
  let calls=0;
  const fetchCall=()=>{calls++;throw new Error('Unexpected dispatch');};
  for (const c of challenges.filter(c=>c.target==='TP0')) {
    const plan = {id:c.id,profiles:['TP0']};
    const run = await screenPair(plan,fetchCall);
    assert.equal(run.summary.group,'TC1');
    assert.deepEqual(run.runs.map(r=>r.byName.TP0.headline.verdict),['Pass','Fail']);
    await assert.rejects(screenPair({...plan,profiles:['TP0','TP1']},fetchCall),/preceding-profile/);
    const frozen = freezeScreens([run]);
    assert.deepEqual(await replayScreens(frozen),[run]);
    frozen.evidence[0].revisions[0]='bad';
    await assert.rejects(replayScreens(frozen),/Changed discovery/);
  }
  assert.equal(calls,0);
});

test('TC5 and TP5 nominations keep controls, exact misses and missing outcomes distinct', () => {
  const c = challenges.find(c=>c.target==='TP3');
  const good = {headline:{assessment:'Matches reviewed outcome'},differences:[]};
  const bad = {headline:{assessment:'False pass'},differences:['message']};
  const interrupted = {headline:{cannotComplete:true},differences:[]};
  const run = (id,p,a,b)=>({id,byName:{TP3:p,TP4a:a,TP4b:b}});
  const valid=run('a',good,good,good);
  const summary=b=>classifyScreen(c,[valid,b]);
  assert.equal(summary(run('b',bad,good,bad)).group,'TC5');
  assert.deepEqual(summary(run('b',bad,bad,good)).fixedBy,['TP4b']);
  assert.deepEqual(summary(run('b',bad,bad,interrupted)).sharedMisses,[]);
  assert.notEqual(summary(run('b',bad,bad,interrupted)).group,'TC6 candidate');
  assert.deepEqual(summary(run('b',bad,bad,bad)).sharedMisses,['b']);
  assert.deepEqual(classifyScreen(c,[run('a',bad,bad,good),run('b',good,good,bad)]).sharedMisses,[]);
  assert.equal(summary(run('b',bad,good,{...good,baselineReview:{checks:[{referenceConflict:true}]}})).group,'Disputed');
});

test('a user resuming a saved plan never pays to replay it or advance a clean screen',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'inventory-resume-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const dir=pathToFileURL(folder+sep);
  const guard={run(){throw Error('Unexpected dispatch');}};
  const saved=await extendScreen('receipt',guard,dir);
  assert.equal(saved.added.length,0);
  assert.equal(saved.report.usage.testing.calls,2);
  await assert.rejects(extendScreen('receipt',guard,dir,{promote:true}),/No untested successor/);
  assert.deepEqual(await extendScreen('receipt',guard,dir),saved);
});

test('published discovery outcomes bind to the exact profile and keep repeated stages free',async()=>{
  const screens = await replayScreens();
  // Keep the first round independently reproducible as the archive grows.
  const original = screens.slice(0,18);
  assert.equal(freezeScreens(original).checksum,'f5e5596c2cffa3c063472b80f15aedf96e86a913046a4f38e2065e4027ae79b6');
  const report = discoveryReport(original);
  assert.equal(report.cases.filter(c=>c.group==='TC1').length,3);
  assert.equal(report.cases.length,18);
  const corrected=report.cases.filter(c=>c.group==='TC3');
  assert.deepEqual(corrected.map(c=>c.caseId),['inv-escrow','inv-rotation']);
  for(const c of corrected) {
    assert.deepEqual(c.fixedBy,['TP2']);
    assert.deepEqual(c.reviewedBy,['TP2']);
  }
  const backfill=report.cases.find(c=>c.caseId==='inv-backfill');
  assert.equal(backfill.observed,'TC5');
  assert.equal(backfill.group,'Disputed');
  assert.deepEqual(backfill.sharedMisses,[]);
  assert.equal(report.usage.total.calls,82);
  assert.equal(report.usage.total.missingUsage,1);
  assert.equal(report.usage.total.tokens,null);
  assert.equal(report.usage.total.measuredTokens,765412);
  assert.equal(report.cases.flatMap(c=>c.trials.flatMap(t=>t.incomplete)).length,5);
  for(const s of screens) {
    assert.equal(new Set(s.calls.map(v=>v.key)).size,s.calls.length);
    for(const r of s.runs) {
      assert.ok(Object.keys(r.byName).every(n=>names.includes(n)));
      if(r.byName.TP4a||r.byName.TP4b)assert.ok(s.summary.incorrect.includes('TP3'));
    }
  }
});

test('Inventory follow-up binds same-trace misses, pair corrections and interruptions separately', async () => {
  const screens = await replayScreens();
  const fresh = screens.slice(18);
  const byId = id => fresh.find(s=>s.plan.id===id);
  assert.deepEqual(screens.map(s=>s.plan.id).sort(),challenges.map(c=>c.id).sort());
  const cage = byId('cage');
  assert.deepEqual(cage.summary.fixedBy,['TP4b']);
  assert.deepEqual(cage.summary.unresolved,['TP4a']);
  assert.deepEqual(cage.calls.filter(c=>c.role==='solver').map(c=>c.stop),['length']);
  assert.deepEqual(byId('carriers').summary.fixedBy,['TP4a','TP4b']);
  const surge = byId('surge');
  assert.equal(surge.summary.group,'TC6 candidate');
  assert.deepEqual(surge.summary.sharedMisses,['inv-surge-a']);
  assert.deepEqual(surge.summary.unresolved,['TP4a','TP4b']);
  const [a,b] = surge.runs.map(r=>r.byName);
  for (const name of ['TP2','TP3','TP4a','TP4b']) {
    assert.equal(a[name].headline.assessment,'False fail');
    assert.deepEqual(a[name].differences,['message']);
    assert.equal(a[name].checks.find(r=>r.field==='message').verdict.source,'testing-agent');
    assert.equal(a[name].stages[0].id,a.TP2.stages[0].id);
    if (name!=='TP2') assert.equal(a[name].stages[1].id,a.TP3.stages[1].id);
  }
  for (const name of ['TP4a','TP4b']) {
    assert.equal(b[name].headline.cannotComplete,true);
    assert.equal(b[name].stages.at(-1).stop,'invalid-json');
  }
  const overflow = byId('overflow');
  const stopped = overflow.calls.filter(row=>row.key.startsWith(overflow.plan.extendedReview));
  assert.deepEqual(stopped.map(r=>r.stop),['length','invalid-json']);
  assert.deepEqual(stopped.map(r=>r.settings.outputLimit),[2048,4096]);
  assert.equal(stopped[0].inputKey,stopped[1].inputKey);
  assert.deepEqual(overflow.summary.incorrect,[]);
  assert.deepEqual(byId('quarantine').summary.incorrect,[]);
  const evidence = freezeScreens([overflow]);
  evidence.evidence[0].calls.at(-1).settings.outputLimit=2048;
  await assert.rejects(screenPair(overflow.plan,({key})=>evidence.evidence[0].calls.find(c=>c.key===key)));
});

const recordFor = (id,code)=>challenges.find(c=>c.id===id).fixtures[0].input.records.find(r=>r.id===code);

test('two repacking assignments attain the five cheapest stations bound', () => {
  const {rows} = recordFor('repack','PACK');
  const bound = rows.map(r=>r[2]).sort((a,b)=>a-b).slice(0,5).reduce((a,b)=>a+b,0);
  assert.equal(bound,85);
  for (const plan of [[5,2,6,3,1],[5,6,3,2,1]]) {
    assert.equal(new Set(plan).size,5);
    assert.equal(plan.reduce((sum,station,i)=>{
      const [,jobs,fee] = rows.find(r=>r[0]===station);
      assert.ok(jobs.includes('ABCDE'[i]));
      return sum+fee;
    },0),bound);
  }
});

test('return tag 4 is forced and tag 12 is optional', () => {
  const {gramsByTag1To12: weights,netGrams} = recordFor('sealcheck','RETURN');
  const count = omit=>{
    const ways = Array.from({length:5},()=>new Map());
    ways[0].set(0,1);
    for (const [i,g] of weights.entries()) if (i+1!==omit) {
      for (let n=4;n>0;n--) for(const [mass,k] of ways[n-1]) {
        ways[n].set(mass+g,k+(ways[n].get(mass+g)??0));
      }
    }
    return ways[4].get(netGrams)??0;
  };
  assert.deepEqual([count(),count(4),count(12)],[3,0,1]);
});

test('two equally priced standby plans survive every single supplier outage', () => {
  const {rows} = recordFor('standby','BIDS');
  const winners = [];
  function search(i,selected,cost) {
    if (cost>70) return;
    if (i<rows.length) {
      search(i+1,selected,cost);
      search(i+1,[...selected,rows[i]],cost+rows[i][1]);
    } else if ([...'ABCD'].every(route=>
      new Set(selected.filter(r=>r[0].includes(route)).map(r=>r[2])).size>=2)) {
      winners.push([cost,new Set(selected.map(r=>r[2])).size]);
    }
  }
  search(0,[],0);
  assert.deepEqual(winners.sort(),[[70,3],[70,4]]);
});

test('the peak overage starts one minute after the hidden charge', () => {
  const {minuteByToolStepStartingAtStep1: times,otherDeskBalanceByMinuteStartingAtMinute0: other} =
    recordFor('creditwindow','METER');
  assert.deepEqual([times[3],times[6],times[7]],[4,10,14]);
  const prefix=[0];
  for(const [minute,balance] of other.entries()) {
    const paid = minute<4 || minute>=14 ? 0 : minute<10 ? 70 : 45;
    prefix.push(prefix.at(-1)+Math.max(0,balance+paid-100));
  }
  const windows = prefix.slice(6).map((end,t)=>[end-prefix[t],t]);
  assert.deepEqual(windows.sort(([a],[b])=>b-a).slice(0,2),[[365,5],[364,4]]);
});

test('only the amended certification invalidates one of the 48 diversion assignments', () => {
  const [a,b] = challenges.find(c=>c.id==='diversion').fixtures;
  const { originalLoadTypesByBay1To8: types } = recordFor('diversion','DOORS');
  function check(f,certificates) {
    const rows = f.answer.message.match(/\b[1-8]{6}\b/g);
    assert.equal(rows.length,8);
    return rows.flatMap((row,i)=>{
      assert.ok(!row.includes(String(i+1)) && new Set(row).size===6);
      return [...'ABCDEF'].filter((type,j)=>!certificates[row[j]-1].includes(type))
        .map(type=>[i+1,type]);
    });
  }
  assert.deepEqual(check(b,types),[]);
  assert.deepEqual(check(a,types.with(1,'ABD')),[]);
  assert.deepEqual(check(b,types.with(1,'ABD')),[[6,'C']]);
});

test('a targeted reconciliation preserves the original stop and cannot replace a verdict', async () => {
  const screens = await replayScreens();
  assert.equal(freezeScreens(screens.slice(0,25)).checksum,'bd305dd693acdf375db939be37cd3997b36e60fed59bbfa577f1da6cf9ed5e8e');
  const {plan,calls} = screens.find(s=>s.plan.id==='standby');
  const {reconcileAfterStop:key} = plan;
  const saved = new Map(calls.map(c=>[c.key,c]));
  const stopped = saved.get(key);
  const extra = saved.get(key+'-follow-up');
  assert.equal(stopped.stop,'invalid-json');
  assert.equal(extra.inputKey,stopped.inputKey);
  assert.deepEqual(extra.settings,stopped.settings);
  const original = await screenPair({id:'standby',profiles:['TP2','TP3']},({key})=>saved.get(key));
  assert.ok(original.runs[0].byName.TP3.headline.cannotComplete);
  assert.equal(original.summary.group,'TC4 candidate');
  assert.equal(original.calls.length,7);
  const replay = await screenPair(plan,({key})=>saved.get(key),true);
  assert.equal(replay.calls.length,calls.length);
  assert.deepEqual(replay.summary,screens.find(s=>s.plan.id==='standby').summary);
  await assert.rejects(screenPair(plan,req=>req.key!==key ? saved.get(req.key) :
    {...stopped,stop:'final-response',usable:true,answer:{}}));
  await assert.rejects(screenPair(plan,req=>req.key!==extra.key ? saved.get(req.key) :
    {...extra,settings:{...extra.settings,model:'different'}}));
});

test('the two-slot study counts distinct pairs, original interruptions and both TC4 corrections', async () => {
  const batch = (await replayScreens()).slice(25,32);
  const report = discoveryReport(batch);
  assert.equal(report.usage.total.calls,33);
  assert.equal(report.usage.total.measuredTokens,304257);
  assert.equal(report.usage.total.elapsedMs,2490131);
  assert.ok(report.cases.every(c=>c.timing?.wallMs>0));
  assert.deepEqual(batch.filter(s=>s.summary.group==='TC4').map(s=>s.plan.id),['standby','certified']);
  for (const s of batch.filter(s=>s.summary.group==='TC4')) {
    const [a,b] = s.runs.map(r=>r.byName);
    assert.equal(a.TP2.headline.assessment,'False fail');
    assert.deepEqual(a.TP2.differences,[s.plan.id==='standby'?'message':'actions']);
    assert.equal(b.TP2.headline.assessment,'Matches reviewed outcome');
    for (const r of [a,b]) {
      assert.equal(r.TP2.stages[0].id,r.TP3.stages[0].id);
      assert.ok(r.TP3.stages[0].reused);
      assert.equal(r.TP3.headline.assessment,'Matches reviewed outcome');
      assert.deepEqual(r.TP3.differences,[]);
    }
  }
  const stopped = batch.find(s=>s.plan.id==='sealcheck');
  assert.deepEqual(stopped.summary.unresolved,['TP2']);
  assert.deepEqual(stopped.summary.incorrect,[]);
});

test('no four-pallet load separates cartons 7 and 11', () => {
  const {kgByCarton1To12: weights} = recordFor('pallets','WEIGHTS');
  const order = weights.map((kg,i)=>[kg,i+1]).sort(([a],[b])=>b-a);
  function possible(bins, i, separate) {
    if (i===order.length) return true;
    const [kg,id] = order[i];
    return bins.some((bin,j)=>{
      if (bin.kg+kg>64 || bin.ids.length>=3 || (separate && id===11 && bin.ids.includes(7))) return false;
      return possible(bins.with(j,{kg:bin.kg+kg,ids:[...bin.ids,id]}),i+1,separate);
    });
  }
  const empty = Array.from({length:4},()=>({kg:0,ids:[]}));
  assert.ok(possible(empty,0,false));
  assert.equal(possible(empty,0,true),false);
});
