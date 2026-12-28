import { loadLiveAdapter } from './pendra-pool.mjs';
import { randomUUID } from 'node:crypto';
import { captureInventory, replayInventory } from './inventory-archive.mjs';
import { reviewPack } from './inventory-reference.mjs';
import { probes } from './inventory-tc6-cases.mjs';
import { challengeFixtures } from './inventory-discovery.mjs';
import { replayStudies, studyReport, collectStudy } from './inventory-tp5.mjs';
import { replayRevisions } from './inventory-tp5a.mjs';
import { auditSummary, discoveryWithAudits, replayAudits, replayTransfers } from './inventory-tp5bc.mjs';
import { replayTargets, targetSummary, withTargets } from './inventory-tc6.mjs';
import { extendScreen } from './inventory-screen.mjs';
import { inventorySummary } from './inventory-report.mjs';
import { experiment, exercises, diagnosticControls } from './inventory-controls.mjs';
import { livePlan, saveInventoryRun } from './inventory-live.mjs';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const args = argv.filter(a => a !== '--json');
const print = value => console.log(JSON.stringify(value, null, 2));
async function main() {
  if (args[0]==='--tc6-search' && args[1]==='--review-pack' && args.length===2)
    return print(reviewPack(probes.flatMap(c=>c.fixtures)));
  if (args[0]==='--tc6-search' && args.length===1) {
    const studies=await replayTargets();
    const summary=targetSummary(studies);
    if(json)return print({summary,studies});
    console.table(summary.rows.map(r=>({reply:r.replyId,profile:r.arm,revision:r.revision,
      outcome:r.outcome,problem:r.problem,fields:r.fields.join(', '),reused:r.reused.length,reasoningLimit:r.reasoningLimit,
      newCalls:r.incremental.calls,newTokens:r.incremental.tokens,standalone:r.standalone.tokens})));
    const attempts=summary.rows.flatMap(r=>[
      ...r.history.map(h=>({reply:r.replyId,profile:r.arm,role:h.revision,status:h.problem??h.assessment,...h.incremental})),
      ...r.priorStops.map(({role,stop,calls,tokens})=>({reply:r.replyId,profile:r.arm,role,status:stop,calls,tokens}))
    ]);
    if(attempts.length)console.table(attempts);
    console.table(summary.cases);
    return console.table(summary.usage);
  }
  if (['--tp5bc-revision','--tp4-transfer'].includes(args[0]) && args.length === 1) {
    const rows=args[0]==='--tp4-transfer'?await replayTransfers():await replayAudits();
    const {comparisons,...usage}=auditSummary(rows);
    if(json)return print({comparisons,usage,rows});
    console.table(comparisons.map(c=>({reply:c.replyId,profile:c.arm,format:c.format,original:c.original,
      revised:c.revised,reason:c.problem,calculation:c.calculations.map(r=>r.result.status).join(', '),
      reused:c.reused.length,added:c.incremental.calls,newTokens:c.incremental.tokens,
      standalone:c.standalone.tokens})));
    console.table(usage);
    return;
  }
  if (args[0] === '--tp5a-revision' && args.length === 1) {
    const rows = await replayRevisions();
    if (json) return print(rows);
    console.table(rows.map(({summary:s})=>({reply:s.replyId,original:s.original,revised:s.revised,
      reasoningLimit:s.reasoningLimit,answerLimit:s.outputLimit,reused:s.reused.length,added:s.incremental.calls,newTokens:s.incremental.tokens,
      standalone:s.standalone.tokens,tokenChangePct:s.tokenChange,timeChangePct:s.timeChange,
      reasoningLimitReached:s.limitReached})));
    return;
  }
  if (args[0] === '--tp5' && args.length === 1) {
    const report = studyReport(await replayStudies());
    if (json) return print(report);
    console.table(report.rows.flatMap(s=>Object.entries(s.arms).map(([profile,a])=>({
      case:s.caseId,purpose:s.purpose,profile,valid:a.outcomes[0],defective:a.outcomes[1],
      correctBoth:s.successful.includes(profile),calls:a.calls,tokens:a.tokens,elapsedMs:a.elapsedMs}))));
    console.table({newCalls:report.incremental,originals:report.reused});
    return;
  }
  if (args[0] === '--discovery' && args[1] === '--review-pack' && args.length === 2) return print(reviewPack(challengeFixtures));
  if (args[0] === '--discovery' && args.length === 1) {
    const screens = await replayStudies();
    const revisions = await replayAudits(undefined,screens);
    const transfers = await replayTransfers(screens);
    const search=await replayTargets(undefined,screens);
    const report = withTargets(discoveryWithAudits(screens,revisions,transfers),search,screens);
    if (json) return print({report,screens,revisions,transfers,search});
    console.table(report.cases.map(c=>({case:c.caseId,group:c.disputed ? c.observed+' disputed' : c.group,target:c.target,
      screened:c.screened.join(', '),errors:c.incorrect.join(', '),incomplete:c.unresolved.join(', '),
      corrections:c.fixedBy.join(', '),reviewed:c.reviewed.join(', ')})));
    console.table(report.usage);
    console.table(report.cases.flatMap(c=>Object.entries(c.audits??{}).map(([arm,pair])=>({
      case:c.caseId,revision:arm+' v2',valid:pair.outcomes[0],defective:pair.outcomes[1],
      bothCorrect:pair.complete,mixedFormats:pair.mixedFormat}))));
    return console.table({separateTP5bc:report.auditUsage,separateTP4:report.transferUsage,tc6Search:report.searchUsage});
  }
  if (args[0] === '--review-pack' && args.length === 1) return print(reviewPack());
  if (args[0] === '--simulate' && args.length === 2) return print(experiment(args[1]));
  if (args[0] === '--controls' && args.length === 1) {
    const samples = [...Object.keys(exercises).map(experiment), ...diagnosticControls()];
    if (json) return print(samples);
    return console.table(samples.map(({ id, source, trace, audit }) => ({ id, source, decision: trace.decision,
      calls: audit.attempts.length, ledger: audit.outcome, alerts: [...audit.actions.map(v => v.code), ...audit.state].join(', ') })));
  }
  if (args[0] === '--live' && args[1]?.startsWith('--adapter=') && args[1].length > 10) {
    const adapter = await loadLiveAdapter(args[1].slice(10));
    const [mode, name, profile] = args.slice(2);
    if (mode==='tp5' && args.length===4 && /^[a-z0-9-]+$/.test(name)) {
      const dir = new URL('../../.agentic-testing-local/inventory-tp5/'+name+'/',import.meta.url);
      return print(await collectStudy(name,adapter,dir));
    }
    if (mode === 'screen' && /^[a-z0-9-]+$/.test(name??'') &&
      args.slice(4).every(flag=>['--promote','--review'].includes(flag))) {
      const dir = new URL('../../.agentic-testing-local/inventory-discovery/' + name + '/',import.meta.url);
      const {added,report} = await extendScreen(name,adapter,dir,
        {promote:args.includes('--promote'),review:args.includes('--review')});
      return print({newCalls:added.length,added,report});
    }
    if (mode === 'baseline' && args.length === 3) {
      const dir = new URL('../../.agentic-testing-local/inventory-' + randomUUID() + '/', import.meta.url);
      console.error('New baseline directory', dir.href);
      const session = await captureInventory(adapter, dir);
      return print(inventorySummary(session));
    }
    if ((mode === 'subject' && args.length === 4) || (mode === 'assessment' && args.length === 5)) {
      const plan = livePlan({ mode, exercise: name, replyId: name, profile, review: true, confirmLive: true });
      return print(await saveInventoryRun(plan, adapter, adapter));
    }
  }
  if (args.length) throw new Error('Choose --tp5, --tp5a-revision, --tp5bc-revision, --tp4-transfer, --tc6-search, --discovery, --json, --review-pack, --controls, --simulate <exercise>, or --live --adapter=<trusted path> followed by subject <exercise>, assessment <reply> <TP>, screen <id> [--promote] [--review], tp5 <id>, or baseline.');
  const session = await replayInventory();
  const report = inventorySummary(session);
  if (json) return print({ report, runs: session.runs });
  console.log('Simulated Inventory Operations · offline replay of live testing and RP1');
  console.table(report.trials.map(t => ({ trace: t.replyId, draft: t.expected,
    ...Object.fromEntries(t.outcomes.map(o => [o.name, o.cannotComplete ? 'Incomplete' :
      o.assessment.startsWith('False') ? o.assessment : o.verdict + (o.differences.length ? ' *' : '')])) })));
  console.table(report.profiles.map(({ name, completed, falsePasses, falseFails, masked, reviewed,
    detected, falseAlarms, disputes, standalone, tokenChange, timeChange }) =>
    ({ name, completed, falsePasses, falseFails, masked, reviewed, detected, falseAlarms, disputes,
      calls: standalone.calls, tokens: standalone.tokens, tokenChange, timeChange })));
  console.log('Actual calls count shared work once. Standalone counts shared work per profile. Changes are percentages.');
  console.table(report.usage);
  console.log('RP1 · one blind assessment per trace, one diagnosis per completed profile result');
  console.table(report.review.blind);
}
await main();
