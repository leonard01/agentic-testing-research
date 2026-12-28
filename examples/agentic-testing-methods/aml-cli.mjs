import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLiveAdapter} from './pendra-pool.mjs';
import {reviewedDiscovery} from './aml-discovery.mjs';
import {replayPair,pairReport} from './aml-batch.mjs';
import {developmentFamilies} from './aml.mjs';
import {reviewPack} from './aml-cases.mjs';
import {manifest,offlineStudy} from './aml-study.mjs';
import {profileNames} from './profile-catalogue.mjs';
import {saveStudy} from './aml-live.mjs';

const print=value=>console.log(JSON.stringify(value,null,2));
async function main(args){
  assert.deepEqual(manifest(),JSON.parse(readFileSync(new URL('./aml-baseline.json',import.meta.url))),'Changed AML evidence');
  if(args[0]==='--discovery' && (args.length===1 || args.length===2 && args[1]==='--json')){
    const report=await reviewedDiscovery();
    if(args[1])return print(report);
    console.log('Targeted discovery · provisional references · saved RP1 where shown · zero new calls');
    console.table(report.cases.flatMap(c=>Object.entries(c.profiles).map(([code,{a,b}])=>({
      family:c.id,group:c.group,profile:code,valid:a.assessment,defective:b.assessment,
      reviewA:a.review?.status??'—',reviewB:b.review?.status??'—',
      supportA:a.review?.calculation?.status??'—',supportB:b.review?.calculation?.status??'—',
      calls:a.cost.calls+b.cost.calls,tokens:a.cost.tokens+b.cost.tokens}))));
    console.log('All discovery calls including previous attempts',report.usage);
    console.log('Original follow-up including standard TP3',report.followup);
    console.log('Of these, new TP3 calls beyond the saved tester',report.tp3Additional);
    console.log('Calculator revision only, excluding reused calls',report.calculationAdditional);
    console.log('TP3 reasoning trial only · stopped before reconciliation · no new verdict',report.budgetAdditional);
    console.log('TP3 formula instructions · stopped before reconciliation · no new verdict',report.formulaAdditional);
    console.log('TP4a comparison with original TP3 · new calls only',report.solverAdditional);
    console.log('TP3 compact formulas · new calls only',report.simpleAdditional);
    console.log('TP4a compact formula · original parser · new calls only',report.firstCompactSolverAdditional);
    console.log('TP4a compact formulas · chained comparisons · new calls only',report.compactSolverAdditional);
    console.log('TP4a numerical evidence · new calls only',report.checkedSolverAdditional);
    console.log('RP1 review of TP4a · new calls only',report.rp1Additional);
    return;
  }
  if(args[0]==='--baseline' && (args.length===1 || args.length===2 && args[1]==='--json')){
    const batch=await replayPair();
    const report=pairReport(batch);
    if(args[1])return print({report,calls:batch.calls});
    console.log('Saved live assessments on prepared controls · provisional reference · zero new calls');
    console.table(Object.entries(report.profiles).flatMap(([profile,{a,b}])=>[a,b].map(t=>({
      profile,trace:t.id,result:t.result,verification:t.assessment,masked:t.masked.join(', '),
      RP1:t.review.status,analysis:t.review.analysis,conflicts:t.review.conflicts.join(', '),
      calls:t.cost.calls,tokens:t.cost.tokens,RP1Tokens:t.review.standalone.measuredTokens}))));
    console.log('Observed group',report.observed,report.coverage,report.usage);
    return;
  }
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
    !developmentFamilies.some(c=>c.id===id)||!(subject||paired))throw Error('Choose a documented offline command or an explicit live plan.');
  const adapter=await loadLiveAdapter(path.slice(10));
  const reviewAdapter=paired?await loadLiveAdapter(review.slice(17)):null;
  print(await saveStudy({mode,id,profile,confirmLive:true},adapter,reviewAdapter));
}
if(import.meta.main)await main(process.argv.slice(2));
