// Opt-in only. The adapter and checkpoints stay local. Run from the repository root.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve as absolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { completion } from './blind-spot-workflow.mjs';
import { compareWorkshop, fixtureVersion } from './workshop-run.mjs';
import { fingerprint } from './review-evidence.mjs';
import { verify, selection, resolve, proposalKeys } from './workshop-c5-proof.mjs';
import { pf3Profile } from './pf3.mjs';
import assert from 'node:assert/strict';

const [, , mode, path, count, ...requested] = process.argv;
assert(mode==='--live' && path && /^[1-5]$/.test(count),'Use --live <adapter> <rounds 1-5> [--proposals | reply keys]');
verify();
const {default:adapter} = await import(pathToFileURL(absolute(path)));
const dir = '.agentic-testing-local/c5';
mkdirSync(dir,{recursive:true});
const keys = requested[0]==='--proposals' ? proposalKeys : requested.length ? requested : selection;
for (let trial=1;trial<=Number(count);trial++) for (const key of keys) {
  assert(proposalKeys.includes(key) || selection.includes(key));
  const {item,saved} = resolve(key);
  const id = 'c5-'+key+'-'+trial;
  const file = dir+'/'+id+'.json';
  if (existsSync(file)) {
    const prior = JSON.parse(readFileSync(file));
    assert(prior.status!=='pending','Inspect interrupted trial before resuming');
    continue;
  }
  const row = {id, trial, caseId:item.caseId,replyId:saved.id,fixtureVersion,setup:pf3Profile.setup,
    profiles:[pf3Profile.id],taskKey:fingerprint(item),
    answerKey:fingerprint(saved.answer),referenceKey:fingerprint(saved.reference),status:'pending',stages:[]};
  const save = (flag='w') => writeFileSync(file,JSON.stringify(row,null,2)+'\n',{flag});
  save('wx');
  const run = await compareWorkshop(id,item,saved,'live',null,async(role,input)=>{
    if (row.stages.some(s=>!s.usable)) throw Error('Stopped after incomplete stage');
    assert(!('reference' in input || 'expected' in input));
    const stage = await completion(adapter,{id:randomUUID(),role,input});
    const {formatRevision,answer,usage,elapsedMs,usable,stop,dispatched,httpStatus}=stage;
    row.stages.push({role,formatRevision,inputKey:fingerprint(stage.input),answer,usage,elapsedMs,usable,stop,dispatched,httpStatus});
    if (!usable) row.status='incomplete';
    save();
    console.log(id,role,stop,httpStatus??'',elapsedMs,usage?.total);
    if(!usable) throw Error('Stopped after incomplete stage');
    return stage;
  },row.profiles);
  row.status=run.status;
  row.verdicts=run.results.map(r=>r.headline.verdict);
  save();
  console.log(id,row.status,row.verdicts);
}
