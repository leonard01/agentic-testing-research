import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLiveAdapter} from './pendra-pool.mjs';
import {families} from './aml.mjs';
import {reviewPack} from './aml-cases.mjs';
import {manifest,offlineStudy} from './aml-study.mjs';
import {profileNames} from './profile-catalogue.mjs';
import {saveStudy} from './aml-live.mjs';

const print=value=>console.log(JSON.stringify(value,null,2));
async function main(args){
  assert.deepEqual(manifest(),JSON.parse(readFileSync(new URL('./aml-baseline.json',import.meta.url))),'Changed AML evidence');
  if(args.length===1 && args[0]==='--review-pack')return print(reviewPack());
  if(!args.length || args.length===1 && args[0]==='--json'){
    const study=await offlineStudy();
    if(args.length)return print(study);
    console.log(study.mode+' '+study.review+'. Zero live calls.');
    console.table(study.cases.map(({title,traces:{a,b,local}})=>({
      title,valid:a.profiles.TP0.expected,defective:b.profiles.TP0.expected,
      decisionOnly:b.profiles.TP0.assessment,local:local.audit.expectedDecision,
      missing:b.audit.duties.filter(d=>d.result==='missing').map(d=>d.name).join(', ')
    })));
    return;
  }
  const [live,path,mode,id,profile,review]=args;
  const subject=mode==='subject' && args.length===4;
  const paired=mode==='pair' && args.length===6 && profileNames.includes(profile) &&
    review?.startsWith('--review-adapter=') && review.length>17;
  if(live!=='--live'||!path?.startsWith('--adapter=')||path.length<=10 ||
    !families.some(c=>c.id===id)||!(subject||paired))throw Error('Choose a documented offline command or an explicit live plan.');
  const adapter=await loadLiveAdapter(path.slice(10));
  const reviewAdapter=paired?await loadLiveAdapter(review.slice(17)):null;
  print(await saveStudy({mode,id,profile,confirmLive:true},adapter,reviewAdapter));
}
if(import.meta.main)await main(process.argv.slice(2));
