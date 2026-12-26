import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { roundReport } from './workshop-round-report.mjs';
import { compareWorkshop, recordedStage, fixtureVersion } from './workshop-run.mjs';
import { workshopFixture } from './workshop-cases.mjs';
import { compatiblePF3, pf3Profile } from './pf3.mjs';
import { fingerprint } from './review-evidence.mjs';
import { verify, resolve, selection, proposalKeys } from './workshop-c5-proof.mjs';
import { additionalChecks } from './workshop-c5-extra.mjs';
import limits from './workshop-limits.json' with {type:'json'};
import round from './workshop-round.json' with {type:'json'};
import transfers from './workshop-transfers.json' with {type:'json'};
import screens from './workshop-c5-screen.json' with {type:'json'};

const families = ['closure','rental','amended-cap','shift','release','curfew','transfer','tutor'];
const history = [...limits.paired, ...round.research, ...transfers.development]
  .filter(row=>families.includes(row.caseId.slice(3)));

export async function replay(row, fresh=false) {
  const key = row.replyId.slice(3);
  // Earlier captures compared all profiles. Fresh discovery needs only TP3.
  const onlyTP3 = fresh && row.profiles !== undefined;
  const {item,saved}=resolve(key);
  assert.equal(row.fixtureVersion,fixtureVersion);
  assert.equal(item.caseId,row.caseId);
  assert.equal(fingerprint(saved.reference),row.referenceKey);
  if(fresh) {
    assert(selection.includes(key) || (onlyTP3 && proposalKeys.includes(key)));
    if(onlyTP3) {
      assert.deepEqual(row.profiles,[pf3Profile.id]);
      assert.equal(row.taskKey,fingerprint(item));
    } else assert.equal(row.profiles,undefined);
    assert.equal(fingerprint(saved.answer),row.answerKey);
    assert.equal(row.setup,pf3Profile.setup);
    assert.equal(row.id,'c5-'+key+'-'+row.trial);
    assert(Number.isInteger(row.trial) && row.trial>=1 && row.trial<=5);
  }
  const id = fresh ? row.id : 'capture-'+row.replyId+'-'+row.trial;
  let i=0;
  const replayed = await compareWorkshop(id,item,saved,'captured',null,(role,input)=>{
    const stage = row.stages[i++];
    if(fresh) assert(stage.usable && stage.dispatched===1 && stage.stop==='final-response');
    return recordedStage(stage,id,role,input);
  },onlyTP3 ? [pf3Profile.id] : undefined);
  assert.equal(i,row.stages.length);
  assert.equal(replayed.status,'complete');
  const scores = replayed.results;
  const labels = scores.map(p=>p.headline.verdict);
  if(fresh) assert.deepEqual(labels,row.verdicts);
  const tp3 = scores.find(p=>p.profile.id===pf3Profile.id);
  const fixture=workshopFixture(item,saved);
  assert(compatiblePF3(fixture,tp3.stages));
  if(onlyTP3) assert.equal(scores.length,1);
  else {
    assert.equal(scores[1].stages[0].id,tp3.stages[0].id);
    assert.equal(scores[2].stages[0].id,tp3.stages[0].id);
  }
  const blind=tp3.stages[1].input;
  assert.deepEqual(blind.task,item.input);
  assert.deepEqual(blind.reply,saved.answer);
  assert.deepEqual(Object.keys(blind).sort(),['caseId','instructions','reply','replyId','requirements','task']);
  const disputed=tp3.checks.filter(c=>c.disagreement).map(c=>c.field);
  assert.deepEqual(tp3.stages[2]?.input.requirements.map(r=>r.field)??[],disputed);
  const field = ['ws-shift','ws-amended-cap'].includes(row.caseId)?'nextStep':'explanation';
  const expected=key.endsWith('-a')?'Pass':'Fail';
  assert.equal(saved.reference[field].status,expected.toUpperCase());
  const verdict=tp3.headline.verdict;
  const mismatch=['Pass','Fail'].includes(verdict) && verdict!==expected;
  const referenceStatus=key==='supplier-pair-a' ? 'Disputed' : 'Provisional';
  const fields=tp3.checks.filter(c=>c.verdict.status!==saved.reference[c.field].status).map(c=>c.field);
  const stages=tp3.stages.map(s=>s.answer.findings.find(f=>f.field===field));
  return {id,key,field,expected,verdict,mismatch,referenceStatus,fields,disputed,labels,
    profiles:onlyTP3?['TP3']:['TP0','TP1','TP2','TP3'],
    routing:row.stages.map(s=>s.role), assessments:stages.map(s=>s?.verdict??null),
    reasons:stages.map(s=>s?.rationale??null),finalField:tp3.checks.find(c=>c.field===field).verdict.status,
    tp3Cost:tp3.cost.standalone, timeVersusTP2:onlyTP3?null:tp3.timing.changePercent, actual:replayed.usage.testing,
    inputs:row.stages.map(s=>s.inputKey), referenceKey:row.referenceKey, answerKey:fingerprint(saved.answer),
    fixtureVersion,setup:pf3Profile.setup, callsOnReplay:0};
}

export async function report(rows=screens) {
  verify();
  additionalChecks();
  const archive=await roundReport();
  const all=[...archive.cases.flatMap(c=>c.evidence),...archive.transfers.development];
  const leads=all.filter(e=>e.profiles[3] && ['PASS','FAIL'].includes(e.profiles[3].actual)
    && e.profiles[3].actual!==e.expected);
  const saved=await Promise.all(history.map(r=>replay(r)));
  for(const r of saved) {
    const original=all.find(e=>e.id===r.id);
    assert.equal(original.expected,r.expected.toUpperCase());
    assert.deepEqual(original.profiles.map(p=>p.actual),r.labels.map(x=>x.toUpperCase()));
  }
  const ids=new Set();
  const fresh=[],incomplete=[];
  for(const r of rows) {
    assert(!ids.has(r.id));
    ids.add(r.id);
    if(r.status==='complete') fresh.push(await replay(r,true));
    else incomplete.push({id:r.id,status:r.status,stages:r.stages.map(({role,stop,httpStatus,elapsedMs,usage})=>
      ({role,stop,httpStatus,elapsedMs,usage}))});
  }
  return {archiveLeads:leads.map(e=>e.replyId),saved,fresh,incomplete,
    previousStops:[...archive.stops,...archive.transfers.stops].filter(s=>history.some(t=>
      s.replyId===t.replyId || s.name?.includes(t.replyId))),callsOnReplay:0};
}

if(import.meta.main) {
  const directory=process.argv.find(s=>s.startsWith('--dir='))?.slice(6);
  const rows=directory ? readdirSync(directory).filter(f=>/^c5-.*\.json$/.test(f)).sort()
    .map(f=>JSON.parse(readFileSync(join(directory,f),'utf8'))) : screens;
  const result=await report(rows);
  if(process.argv.includes('--json')) console.log(JSON.stringify(result,null,2));
  else {
    console.table([...result.saved,...result.fresh].map(r=>({id:r.id,expected:r.expected,
      profiles:r.labels.join('/'),field:r.field,assessments:r.assessments.join('/'),
      TP3:r.verdict,draftMismatch:r.mismatch,reference:r.referenceStatus,tokens:r.tp3Cost.tokens,ms:r.tp3Cost.elapsedMs})));
    console.log({incomplete:result.incomplete,previousStops:result.previousStops,callsOnReplay:0});
  }
}
