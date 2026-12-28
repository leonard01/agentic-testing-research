import {saveStudy as saveAmlStudy,validatePlan as amlPlan} from './aml-live.mjs';
import {replayDiscovery as replayAmlDiscovery,discoveryReport as amlDiscoveryReport} from './aml-discovery.mjs';
import {replayPair as replayAmlPair,pairReport as amlReport} from './aml-batch.mjs';
import {offlineStudy as amlStudy,sample as amlSample} from './aml-study.mjs';
import {fixture as amlFixture,reviewPack as amlReviewPack} from './aml-cases.mjs';
import { replayInventory } from './inventory-archive.mjs';
import { replayRevisions } from './inventory-tp5a.mjs';
import { replayStudies } from './inventory-tp5.mjs';
import { discoveryWithAudits, replayAudits, replayTransfers } from './inventory-tp5bc.mjs';
import { replayTargets, targetRuns, withTargets } from './inventory-tc6.mjs';
import { inventorySummary } from './inventory-report.mjs';
import { experiment, exercises, diagnosticControls } from './inventory-controls.mjs';
import { livePlan, saveInventoryRun } from './inventory-live.mjs';
import { proposeOracle } from './workshop-oracle.mjs';
import { recordedPilot } from './tp4-report.mjs';
import { tp4Page } from './tp4-view.mjs';
import { workshopGroups, workshopLevel } from './workshop-levels.mjs';
import { verificationBaseline } from './verification-baseline.mjs';
import { perCallLimit as profileLimit, profileOutputLimit } from './profile-policy.mjs';
import { classificationSchema, classificationCases, classificationOptions, classificationCaptures, runClassificationProfiles } from './classification-profile-run.mjs';
import { reviewProfileRun } from './profile-run.mjs';
import { execFile } from 'node:child_process';
import { localRuns } from './request-comparison.mjs';
import { withProfileHistory } from './profile-history.mjs';
import { workshopMenuCases, workshopFixture } from './workshop-cases.mjs';
import { replayWording, replacementAudit } from './workshop-study.mjs';
import { recordedExperiments } from './workshop-limits.mjs';
import { pairedProfiles, testingProfiles } from './paired-profiles.mjs';
import { workshopSchema, workshopControls, replayWorkshops, pilotCaptures, workshopCapturesWithReviews, replayCrewClarification, workshopOptions, workshopComplexity, runWorkshop, reviewWorkshop } from './workshop-run.mjs';
import { pf3Report, profileTokenEstimates } from './pf3-report.mjs';
import { profileTiming } from './profile-timing.mjs';
import { testerReviewerId } from './tester-reviewer.mjs';
import { replayDemoControls } from './at008-controls.mjs';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { complexityGroups } from './case-complexity.mjs';
import { resolve } from 'node:path';
import { loadLiveAdapter } from './pendra-pool.mjs';
import { pathToFileURL } from 'node:url';
import { collect, rescore } from './demo.mjs';
import { renderReport } from './viewer.mjs';
import { caseMenu, executeUiRun, perCallLimit, runDirectory, selectCases } from './ui-runner.mjs';
import { launchUi, UiLaunchError } from './ui-launcher.mjs';
import { replayDecisionBlindSpots } from './decision-blind-spots.mjs';
import { runBlindSpotCase } from './decision-blind-spot-runner.mjs';
import { replayTestingProfile } from './testing-profile-replay.mjs';
import { blindSpotMenu, completion, runBlindSpotWorkflow } from './blind-spot-workflow.mjs';
import { assessIndependentReview, resultReviewTarget, reviewResult } from './result-verification.mjs';
import { createVerificationIssueStore, issueTarget } from './verification-issues.mjs';
import { calibrationComparison, calibrationLink, calibrationRequestLink, calibrationResult, calibrationRun } from './review-calibration.mjs';
import { caseComplexityReport, compareCurrentRequest, compareRequest, currentRunView, executeComparisonProfile, executeFreshAttempt, livePairPatterns, liveVerificationObservations, replayRequestComparisons, requestResultArchive,
  requestComparisonMenu } from './request-comparison.mjs';
import { classificationMenu, compareClassification, compareLiveClassification, liveClassificationPlan,
  previewClassification, runSingleClassification } from './classification-comparison.mjs';

const amlPage=readFileSync(new URL('./aml.html',import.meta.url),'utf8');
const inventoryPage = readFileSync(new URL('./inventory.html', import.meta.url), 'utf8');
const workshopPage = readFileSync(new URL('./workshops.html', import.meta.url), 'utf8');
const page = readFileSync(new URL('./run.html', import.meta.url), 'utf8');
const classificationPage = readFileSync(new URL('./classification.html', import.meta.url), 'utf8');
const requestResultsPage = readFileSync(new URL('./request-results.html', import.meta.url), 'utf8');
const browserModules = new Map(['aml-view.mjs','case-complexity.mjs', 'profile-catalogue.mjs', 'profile-usage.mjs', 'workshop-view.mjs', 'inventory-view.mjs', 'classification-controls.mjs', 'result-details.mjs', 'request-preview.mjs',
  'testing-profile-view.mjs', 'blind-spot-verdict.mjs', 'request-results-view.mjs', 'case-options.mjs', 'result-verification-view.mjs',
  'verification-issues-view.mjs', 'profile-token-view.mjs'].map((name) =>
  ['/' + name, readFileSync(new URL('./' + name, import.meta.url), 'utf8')]));
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const identifier = new RegExp(`^${uuid}$`);
const resultPath = new RegExp(`^/runs/(${uuid})\\.json$`);
const currentResultPath = new RegExp(`^/api/blind-spots/current-run/(${uuid})$`);
const jsonType = 'application/json; charset=utf-8';
const contentPolicy = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', ...headers,
  });
  response.end(body);
}

function json(response, status, value) {
  send(response, status, jsonType, JSON.stringify(value));
}

async function parseBody(request) {
  if (request.headers['content-type'] !== 'application/json') throw new Error('JSON content is required');
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2048) throw new Error('Request is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createUiServer({ adapter, classificationAdapter, reviewAdapter, execute = executeUiRun, instanceToken,
  issueStore = createVerificationIssueStore(new URL('../verification-issues/', runDirectory)) } = {}) {
  const { tokenEstimates } = pf3Report();
  const allowLive = typeof adapter?.complete === 'function';
  const allowLiveClassification = typeof classificationAdapter?.compare === 'function';
  const resultReviewEnabled = typeof reviewAdapter?.run === 'function';
  const nonce = randomBytes(24).toString('hex');
  const accepted = new Set();
  let active = null;
  const liveProfiles = new Map();
  function startProfile(id, mode) {
    active = { id, mode };
    liveProfiles.set(id, active);
  }
  function finishProfile(id) {
    liveProfiles.delete(id);
    active = liveProfiles.values().next().value ?? null;
  }
  function profileBusy(live) {
    return active && !(live && classificationAdapter?.managedPendra && classificationAdapter.capacity === 2
      && liveProfiles.size === 1 && active.mode === 'live');
  }
  let latest = null;
  let stopping = false;
  function caseDecision(caseId, archive = requestResultArchive(), observed, issueRecords = issueStore.records()) {
    return caseComplexityReport(caseId, archive, { observed, issueRecords });
  }
  async function saveResultReview(run, file, target) {
    const record = run.schema === 'at-008-attempt@1' || run.schema === 'at-006-profile-result@1' ? run.result : run;
    const history = requestResultArchive().filter(({ caseId, id }) => caseId === run.caseId && id !== run.id)
      .map((entry) => resultReviewTarget(entry)).filter(Boolean);
    const issues = issueStore.records().filter(({ caseId, profileId }) => caseId === run.caseId && profileId === target.profile.id);
    const checkpoint = (review) => {
      record.verification = review;
      const temporary = new URL(run.id + '.' + randomBytes(8).toString('hex') + '.review.tmp', runDirectory);
      writeFileSync(temporary, JSON.stringify(run, null, 2), { flag: 'wx' });
      renameSync(temporary, file);
    };
    return reviewResult(target, (stage) => completion(reviewAdapter, stage),
      { history, issues, complexity: caseDecision(run.caseId), saved: record.verification, checkpoint });
  }
  function withIssueViews(comparison) {
    const records = issueStore.records();
    return { ...comparison, caseComplexity: caseDecision(comparison.request.caseId), results: comparison.results.map((result) => ({ ...result,
      issueView: issueStore.view(issueTarget(comparison, result), result.observedIssues, records) })) };
  }
  function withRunIssues(run) {
    const comparison = compareCurrentRequest(run.caseId, run.replyId ?? run.id, classificationAdapter);
    const result = comparison.results.find(({ profile }) => profile.id === run.profile.id);
    const pairedPF2 = comparison.results.find(({ profile }) => profile.id === testerReviewerId);
    return { ...run, timing: profileTiming(run, pairedPF2), caseComplexity: caseDecision(run.caseId),
      issueView: issueStore.view(issueTarget(comparison, result), result.observedIssues) };
  }
  const server = createServer(async (request, response) => {
    const host = `127.0.0.1:${server.address()?.port}`;
    if (request.headers.host !== host || request.socket.remoteAddress !== '127.0.0.1') {
      json(response, 403, { error: 'Only the local UI may connect' });
      return;
    }
    const path = request.url;
    if (path === '/api/ui-instance') {
      if (!instanceToken || request.headers['x-ui-instance'] !== instanceToken) {
        json(response, 404, { error: 'Not found' });
      } else if (request.method === 'GET') {
        send(response, 204, jsonType, '', { 'X-UI-Instance-Confirmed': instanceToken });
      } else if (request.method === 'POST') {
        if (active || stopping) {
          json(response, 409, { error: 'A run is active or the server is already stopping' });
        } else {
          stopping = true;
          response.once('finish', () => server.close());
          json(response, 202, { stopping: true });
        }
      } else {
        json(response, 405, { error: 'Method not allowed' });
      }
      return;
    }
    if (request.method === 'GET' && (path === '/' || path.startsWith('/?'))) {
      send(response, 200, 'text/html; charset=utf-8', page.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if(request.method==='GET' && (path==='/aml' || path.startsWith('/aml?'))){
      send(response,200,'text/html; charset=utf-8',amlPage.replace('%%SESSION%%',nonce),{'Content-Security-Policy':contentPolicy});
      return;
    }
    if(request.method==='GET' && (path==='/api/aml' || path==='/api/aml/review' || path.startsWith('/api/aml/local/'))){
      try{
        const data=path==='/api/aml'?await amlStudy():path==='/api/aml/review'?amlReviewPack():
          await amlSample(amlFixture(path.slice('/api/aml/local/'.length),'local'));
        if(path==='/api/aml'){
          const batch=await replayAmlPair();
          data.discovery=amlDiscoveryReport(await replayAmlDiscovery());
          data.saved={...amlReport(batch),calls:Object.fromEntries(batch.calls.map(c=>[c.key,c]))};
        }
        if(path==='/api/aml')data.available={subject:typeof classificationAdapter?.run==='function',
          pair:typeof classificationAdapter?.run==='function' && resultReviewEnabled};
        json(response,200,data);
      }catch{json(response,400,{error:'Unable to verify this investigation.'});}
      return;
    }
    if (request.method === 'GET' && (path === '/inventory' || path.startsWith('/inventory?'))) {
      send(response, 200, 'text/html; charset=utf-8', inventoryPage.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && path === '/api/inventory') {
      try {
        const session = await replayInventory();
        const screens = await replayStudies();
        const revisions = await replayRevisions(undefined,screens);
        const audits = await replayAudits(undefined,screens);
        const discovery=discoveryWithAudits(screens,audits,await replayTransfers(screens));
        json(response, 200, { ...inventorySummary(session), discovery:withTargets(discovery,await replayTargets(undefined,screens),screens),
          tp5aRevisions:revisions.map(r=>r.summary),
          controls: diagnosticControls().map(({ id }) => id),
          exercises: Object.entries(exercises).map(([id, s]) => ({ id, title: s.title })),
          liveEnabled: typeof classificationAdapter?.run === 'function', resultReviewEnabled });
      } catch {
        json(response, 500, { error: 'Could not validate the Inventory baseline.' });
      }
      return;
    }
    if (request.method === 'GET' && path.startsWith('/api/inventory/evidence/')) {
      try {
        const id = path.slice('/api/inventory/evidence/'.length);
        const screens=id.startsWith('inv-') ? await replayStudies() : null;
        const runs=screens ? screens.flatMap(s=>s.runs) : (await replayInventory()).runs;
        const search=screens && (await replayTargets(undefined,screens)).find(s=>s.steps.some(t=>t.replyId===id));
        const run=(search?targetRuns(search,screens):runs).find(r=>r.id===id);
        if (screens && !search && (run?.byName?.TP5b || run?.byName?.TP5c)) {
          const rows=[...await replayAudits(undefined,screens),...await replayTransfers(screens)].filter(r=>r.replyId===id);
          run.audits=rows.map(({arm,format,result})=>({arm,format,result}));
        }
        json(response, run ? 200 : 404, run ?? { error: 'Unknown trace.' });
      } catch { json(response, 500, { error: 'Invalid Inventory evidence.' }); }
      return;
    }
    if (request.method === 'GET' && path.startsWith('/api/inventory/controls/')) {
      const item = diagnosticControls().find(c => c.id === path.slice('/api/inventory/controls/'.length));
      json(response, item ? 200 : 404, item ?? { error: 'Unknown control.' });
      return;
    }
    if (request.method === 'GET' && path.startsWith('/api/inventory/simulate/')) {
      const exercise = path.slice('/api/inventory/simulate/'.length);
      if (!Object.hasOwn(exercises, exercise)) json(response, 404, { error: 'Unknown exercise.' });
      else json(response, 200, experiment(exercise));
      return;
    }
    if(request.method==='POST' && path==='/api/aml/run'){
      if(request.headers.origin!=='http://'+host || request.headers['x-ui-session']!==nonce || typeof classificationAdapter?.run!=='function'){
        json(response,403,{error:'Use the local UI with a configured adapter.'});
        return;
      }
      let plan;
      try{
        plan=amlPlan(await parseBody(request));
        if(plan.mode==='pair' && !resultReviewEnabled)throw Error();
      }catch{json(response,400,{error:'Select a valid investigation, configure adapters and confirm provider use.'});return;}
      if(profileBusy(true)||stopping){json(response,409,{error:'Wait for a free profile run.'});return;}
      const runId=randomBytes(16).toString('hex');
      startProfile(runId,'live');
      try{json(response,201,await saveAmlStudy(plan,classificationAdapter,reviewAdapter));}
      catch{json(response,500,{error:'Investigation stopped. Check local AML checkpoints before restarting.'});}
      finally{finishProfile(runId);}
      return;
    }
    if (request.method === 'POST' && path === '/api/inventory/run') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce
          || typeof classificationAdapter?.run !== 'function') {
        json(response, 403, { error: 'Use the local UI with a configured adapter.' });
        return;
      }
      let plan;
      try {
        plan = livePlan(await parseBody(request));
        if (plan.review && !resultReviewEnabled) throw new Error('Review adapter required.');
      } catch {
        json(response, 400, { error: 'Choose a valid Inventory run and confirm provider use.' });
        return;
      }
      if (profileBusy(true) || stopping) {
        json(response, 409, { error: 'Wait for a free profile run.' });
        return;
      }
      const inventoryId = randomBytes(16).toString('hex');
      startProfile(inventoryId, 'live');
      try {
        json(response, 201, await saveInventoryRun(plan, classificationAdapter, reviewAdapter));
      } catch {
        json(response, 500, { error: 'Inventory run stopped. Check local checkpoints before restarting.' });
      } finally { finishProfile(inventoryId); }
      return;
    }
    if (request.method === 'GET' && path === '/workshops/tp4') {
      try {
        send(response, 200, 'text/html; charset=utf-8', tp4Page(await recordedPilot()),
          { 'Content-Security-Policy': contentPolicy });
      } catch {
        json(response, 500, { error: 'Could not replay the TP4 development evidence.' });
      }
      return;
    }
    if (request.method === 'GET' && (path === '/workshops' || path.startsWith('/workshops?') || path === '/profiles' || path.startsWith('/profiles?'))) {
      send(response, 200, 'text/html; charset=utf-8', workshopPage.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && path === '/api/profiles') {
      try {
        const archive = requestResultArchive();
        const { cases } = blindSpotMenu(classificationAdapter, liveVerificationObservations(archive), livePairPatterns(archive));
        const issues = issueStore.records();
        const history = archive.filter(r => r.schema === classificationSchema);
        const captures = await classificationCaptures(archive);
        json(response, 200, {
          cases: await Promise.all(classificationCases().map(async item => {
            const base = caseDecision(item.caseId, archive, cases.find(c => c.id === item.caseId), issues);
            const lookup = id => item.replies.some(r => r.id === id) && classificationOptions({ caseId: item.caseId, replyId: id });
            return { ...item, complexity: await withProfileHistory(base, history, lookup) };
          })),
          estimates: tokenEstimates, captures, baseline: verificationBaseline(classificationCases(), captures),
          history: history.map(({ id, caseId, replyId, status, startedUtc, profileIds }) =>
            ({ id, caseId, replyId, status, startedUtc, profileIds })).sort((a, b) => b.startedUtc.localeCompare(a.startedUtc)),
          profiles: testingProfiles, complexityGroups: complexityGroups(pairedProfiles.length),
          perCallLimit: profileLimit, profileOutputLimit, resultReviewEnabled, liveEnabled: typeof classificationAdapter?.run === 'function',
        });
      } catch {
        json(response, 500, { error: 'Could not load classification profile evidence.' });
      }
      return;
    }
    if (request.method === 'GET' && path === '/api/workshops') {
      try {
        const history = localRuns([workshopSchema]);
        const captures = [...await workshopCapturesWithReviews(), ...await pilotCaptures()];
        const pilot = await recordedPilot();
        const totals = i => captures.reduce((sum, run) => {
          const { calls, tokens, elapsedMs } = run.results[i].cost.standalone;
          return { calls: sum.calls + calls, reportedTokens: sum.reportedTokens + tokens,
            elapsedMs: sum.elapsedMs + elapsedMs, unknownUsage: 0 };
        }, { calls: 0, reportedTokens: 0, elapsedMs: 0 });
        json(response, 200, {
          estimates: profileTokenEstimates({ replies: captures.length, pf1: totals(1), pf2: totals(2), pf3: totals(3) }),
          captures, baseline: verificationBaseline(workshopMenuCases, captures), wording: [...await replayWording(), await replayCrewClarification()].filter(Boolean), replacements: replacementAudit(),
          experiments: await recordedExperiments(captures),
          cases: await Promise.all(workshopMenuCases.map(async item => {
            const oracle = proposeOracle(item);
            const baseline = workshopComplexity(item, [...captures, ...history]);
            const level = workshopLevel(baseline, oracle, [...pilot.runs, ...pilot.comparisons]);
            const lookup = id => {
              const reply = item.replies.find(r => r.id === id);
              return reply && workshopFixture(item, reply);
            };
            return { ...item, oracle, complexity: await withProfileHistory(level, history, lookup) };
          })),
          history: history.map(({ id, caseId, replyId, status, startedUtc, profileIds }) => ({ id, caseId, replyId, status, startedUtc, profileIds }))
            .sort((a, b) => b.startedUtc.localeCompare(a.startedUtc)),
          controls: await workshopControls(workshopMenuCases), profiles: testingProfiles, complexityGroups: workshopGroups(),
          perCallLimit: profileLimit, profileOutputLimit, resultReviewEnabled,
          liveEnabled: typeof classificationAdapter?.run === 'function',
        });
      } catch {
        json(response, 500, { error: 'Could not load workshop evidence.' });
      }
      return;
    }
    if (request.method === 'GET' && path === '/classification') {
      send(response, 200, 'text/html; charset=utf-8', classificationPage.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && (path === '/blind-spots' || path.startsWith('/blind-spots?'))) {
      const query = new URLSearchParams(path.slice('/blind-spots'.length)).toString();
      send(response, 302, 'text/plain; charset=utf-8', '', { Location: query ? '/?' + query : '/' });
      return;
    }
    if (request.method === 'GET' && (path === '/request-results' || path.startsWith('/request-results?'))) {
      send(response, 200, 'text/html; charset=utf-8', requestResultsPage.replace('%%SESSION%%', nonce),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && browserModules.has(path)) {
      send(response, 200, 'text/javascript; charset=utf-8', browserModules.get(path));
      return;
    }
    if (request.method === 'GET' && path === '/example') {
      send(response, 200, 'text/html; charset=utf-8', renderReport(rescore(collect())),
        { 'Content-Security-Policy': contentPolicy });
      return;
    }
    if (request.method === 'GET' && path === '/api/state') {
      json(response, 200, { cases: caseMenu, perCallLimit, allowLive, active, latest });
      return;
    }
    if (request.method === 'GET' && path === '/api/classification') {
      json(response, 200, { ...classificationMenu, live: {
        ...liveClassificationPlan, enabled: allowLiveClassification,
        singleEnabled: typeof classificationAdapter?.run === 'function',
        agentLabel: 'Live requests',
      } });
      return;
    }
    if (request.method === 'GET' && path === '/api/classification/decision-blind-spots') {
      json(response, 200, replayDecisionBlindSpots());
      return;
    }
    if (request.method === 'GET' && path === '/api/testing-profile/replay') {
      json(response, 200, replayTestingProfile());
      return;
    }
    if (request.method === 'GET' && path === '/api/blind-spots') {
      try {
        const history = requestResultArchive();
        const menu = blindSpotMenu(classificationAdapter, liveVerificationObservations(history), livePairPatterns(history));
        const issues = issueStore.records();
        json(response, 200, { ...menu, tokenEstimates, complexityGroups: complexityGroups(menu.profiles.length), cases: menu.cases.map((item) => ({
          ...item, caseComplexity: caseDecision(item.id, history, item, issues),
        })), resultReviewEnabled, calibrationLink });
      } catch (error) {
        json(response, 400, { error: error.message });
      }
      return;
    }
    if (request.method === 'GET' && path.startsWith('/api/case-complexity?')) {
      try {
        const params = new URLSearchParams(path.slice(path.indexOf('?') + 1));
        json(response, 200, caseDecision(params.get('case')));
      } catch (error) {
        json(response, 400, { error: error.message });
      }
      return;
    }
    const currentResult = request.method === 'GET' && currentResultPath.exec(path ?? '');
    if (currentResult) {
      try {
        const calibration = calibrationResult(currentResult[1]);
        if (calibration) {
          json(response, 200, calibrationRun(calibration));
          return;
        }
        const file = new URL(currentResult[1] + '.json', runDirectory);
        const savedRun = JSON.parse(readFileSync(file, 'utf8'));
        if (savedRun.schema !== 'at-005-case-run@1') throw new Error('This link does not contain a saved case run.');
        json(response, 200, withRunIssues(currentRunView(savedRun, classificationAdapter)));
      } catch (error) {
        json(response, 404, { error: error.code === 'ENOENT' ? 'This run is unavailable on this machine.' : error.message });
      }
      return;
    }
    if (request.method === 'GET' && path === '/api/request-results') {
      json(response, 200, { ...requestComparisonMenu(), tokenEstimates, resultReviewEnabled, calibrationLink: calibrationRequestLink });
      return;
    }
    if (request.method === 'GET' && path === '/api/request-results/controls') {
      json(response, 200, replayDemoControls());
      return;
    }
    if (request.method === 'GET' && path === '/api/request-results/summary') {
      const { summary, cases } = replayRequestComparisons();
      const examples = cases.flatMap(({ request, reply, results }) => results
        .filter(({ headline }) => headline?.assessment === 'False pass' || headline?.cannotComplete)
        .map(({ profile, headline }) => ({ profileId: profile.id, caseId: request.caseId, replyId: reply.id,
          label: reply.id.replaceAll('-', ' '), assessment: headline.cannotComplete ? 'Required check unresolved' : headline.assessment })));
      const current = new Set(requestComparisonMenu().profiles.map(({ id }) => id));
        const archive = requestResultArchive();
        const caseComplexity = [...new Set(cases.map(({ request }) => request.caseId))]
          .map((id) => caseDecision(id, archive));
        json(response, 200, { summary: Object.fromEntries(Object.entries(summary).filter(([id]) => current.has(id))),
          examples: examples.filter(({ profileId }) => current.has(profileId)), caseComplexity });
      return;
    }
    if (request.method === 'GET' && path.startsWith('/api/request-results?')) {
      try {
        const params = new URLSearchParams(path.slice(path.indexOf('?') + 1));
        if (params.has('calibration')) {
          const comparison = calibrationComparison(params.get('calibration'));
          if (!comparison) throw new Error('Choose a saved scripted calibration run.');
          json(response, 200, comparison);
          return;
        }
        json(response, 200, withIssueViews(compareCurrentRequest(params.get('case'), params.get('reply') || undefined,
          classificationAdapter, undefined, params.get('attempt') || undefined)));
      } catch (error) {
        json(response, 400, { error: error.message });
      }
      return;
    }
    if (request.method === 'POST' && path === '/api/result-review/retry') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce || !resultReviewEnabled) {
        json(response, 403, { error: 'A configured review adapter and the local UI are required.' });
        return;
      }
      let id;
      try {
        const body = await parseBody(request);
        if (typeof body?.id !== 'string' || !identifier.test(body.id) || body.confirmLive !== true) {
          throw new Error('Choose a saved run and confirm one live review call.');
        }
        id = body.id;
      } catch (error) {
        json(response, 400, { error: error.message });
        return;
      }
      if (active || stopping) {
        json(response, 409, { error: 'Wait for the current run to finish.' });
        return;
      }
      active = { id, mode: 'live' };
      try {
        const file = new URL(id + '.json', runDirectory);
        const run = JSON.parse(readFileSync(file, 'utf8'));
        const target = resultReviewTarget(run);
        const saved = (run.result ?? run).verification;
        if (!target || saved?.key !== target.key || !saved.stage?.usable || saved.analysis?.status !== 'Incomplete') {
          json(response, 409, { error: 'This run has no matching blind review with incomplete reliability or adequacy.' });
          return;
        }
        const verification = await saveResultReview(run, file, target);
        json(response, 200, { verification });
      } catch {
        json(response, 500, { error: 'The saved review could not be opened or updated.' });
      } finally {
        active = null;
      }
      return;
    }
    if (request.method === 'POST' && path === '/api/verification-issues') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Verification issue changes must come from the local UI' });
        return;
      }
      if (active || stopping) {
        json(response, 409, { error: 'Wait for the current run to finish before changing verification issues.' });
        return;
      }
      try {
        const body = await parseBody(request);
        if (!body || !['record', 'resolve'].includes(body.action) || typeof body.caseId !== 'string'
          || typeof body.replyId !== 'string' || typeof body.profileId !== 'string'
          || (body.attemptId !== undefined && !identifier.test(body.attemptId))) {
          throw new Error('Choose a saved reply and profile result.');
        }
        const comparison = compareCurrentRequest(body.caseId, body.replyId, classificationAdapter, undefined, body.attemptId);
        const result = comparison.results.find(({ profile }) => profile.id === body.profileId);
        if (!result || (body.attemptId && comparison.selectedAttempt !== body.attemptId)) {
          throw new Error('The selected profile result is unavailable.');
        }
        const target = issueTarget(comparison, result);
        const change = body.action === 'record' ? issueStore.record(target, body) : issueStore.resolve(target, body.issueId);
        json(response, 201, { id: change.id ?? change.issueId });
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
      }
      return;
    }
    if (request.method === 'POST' && path === '/api/classification/preview') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Preview requests must come from the local UI' });
        return;
      }
      try {
        const body = await parseBody(request);
        if (!body || Object.keys(body).length !== 2 || !['offline', 'live'].includes(body.mode)) {
          throw new Error('Invalid request preview');
        }
        const preview = await previewClassification(body.config, { live: body.mode === 'live', adapter: classificationAdapter });
        json(response, 200, preview);
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
      }
      return;
    }
    if (request.method === 'POST' && ['/api/workshops/run', '/api/profiles/run', '/api/classification', '/api/classification/run',
      '/api/classification/decision-blind-spots/run', '/api/blind-spots/run', '/api/request-results/run'].includes(path)) {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Run requests must come from the local UI' });
        return;
      }
      const workshop = path === '/api/workshops/run';
      const batch = workshop || path === '/api/profiles/run';
      const fresh = path === '/api/classification/decision-blind-spots/run';
      const workflow = path === '/api/blind-spots/run';
      const profileRun = path === '/api/request-results/run';
      const single = path === '/api/classification/run';
      const configKeys = batch ? ['caseId', 'replyId', 'reviewProfile', 'profileIds'] : profileRun ? ['caseId', 'profileId', 'replyId', 'action', 'parentId']
        : workflow ? ['caseId', 'profileId', 'replyId', 'includeReview'] : fresh ? ['caseId'] : single ? ['config'] : ['baseline', 'comparison'];
      let body;
      try {
        body = await parseBody(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)
          || Object.keys(body).some((key) => !['id', ...configKeys, 'mode', 'confirmLive'].includes(key))
          || ((profileRun || batch) && body.mode !== 'live')
          || (workflow ? !['saved', 'live'].includes(body.mode) : body.mode !== undefined && !['offline', 'live'].includes(body.mode))
          || typeof body.id !== 'string' || !identifier.test(body.id)) throw new Error('Invalid comparison request');
        if (workshop) workshopOptions(body);
        else if (batch) {
          if (!body.profileIds) throw new Error('Choose testing profiles.');
          classificationOptions(body);
        }
        if (workflow && body.includeReview !== undefined && (body.mode !== 'live' || typeof body.includeReview !== 'boolean')) {
          throw new Error('Invalid review selection.');
        }
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
        return;
      }
      const live = body.mode === 'live';
      const hasAdapter = batch || single || fresh || workflow || profileRun ? typeof classificationAdapter?.run === 'function' : allowLiveClassification;
      const localDecision = batch && body.replyId !== 'fresh' && body.profileIds?.length === 1
        && body.profileIds[0] === pairedProfiles[0].id && !body.reviewProfile;
      const wantsReview = (batch && body.reviewProfile) || (workflow && body.includeReview);
      if (live && !localDecision && (!hasAdapter || body.confirmLive !== true || (wantsReview && !resultReviewEnabled))) {
        json(response, 403, { error: 'A configured classification adapter and explicit live confirmation are required' });
        return;
      }
      const file = new URL(`${body.id}.json`, runDirectory);
      if (stopping || profileBusy(live) || liveProfiles.has(body.id) || accepted.has(body.id) || existsSync(file)) {
        json(response, 409, { error: stopping ? 'The UI is restarting' : active ? 'A run is already active' : 'This run request was already used' });
        return;
      }
      startProfile(body.id, body.mode ?? 'offline');
      if (live) accepted.add(body.id);
      try {
        let result;
        try {
          if (workshop) result = await runWorkshop(body.id, body, classificationAdapter);
          else if (batch) result = await runClassificationProfiles(body.id, body, classificationAdapter);
          else if (profileRun && body.action !== undefined) result = await executeFreshAttempt(body.id, body, classificationAdapter);
          else if (profileRun) result = await executeComparisonProfile(body.id, body, classificationAdapter);
          else if (workflow) {
            const savedComparison = body.mode === 'saved' && body.profileId !== 'decision-only' && body.replyId
              ? compareRequest(body.caseId, body.replyId, classificationAdapter).results.find(
                ({ profile }) => profile.id === body.profileId) : undefined;
            result = await runBlindSpotWorkflow(body.id, body, classificationAdapter, savedComparison);
            result.timing = savedComparison?.timing ?? profileTiming(result);
          }
          else if (fresh) result = await runBlindSpotCase(body.id, body.caseId, { live, adapter: classificationAdapter });
          else if (single) result = await runSingleClassification(body.id, body.config, { live, adapter: classificationAdapter });
          else result = live ? await compareLiveClassification(body.id, body.baseline, body.comparison, classificationAdapter)
            : await compareClassification(body.id, body.baseline, body.comparison);
        } catch (error) {
          json(response, 400, { error: error.message });
          return;
        }
        mkdirSync(runDirectory, { recursive: true });
        const reviewable = workflow || profileRun;
        const target = reviewable ? resultReviewTarget(result) : null;
        const resultRecord = profileRun ? result.result : result;
        if (reviewable) {
          if (profileRun) resultRecord.timing ??= profileTiming(resultRecord);
          resultRecord.verification = assessIndependentReview(target);
          const { scope, state, level, minimumProfile, profiles, gaps } = caseDecision(result.caseId, [result, ...requestResultArchive()]);
          result.complexityAtAssessment = { scopeRevision: scope.caseRevision,
            state, level, minimumProfile, profiles, gaps };
        }
        writeFileSync(file, JSON.stringify(result, null, 2), { flag: 'wx' });
        if (batch && body.reviewProfile) {
          try {
            const checkpoint = updated => {
              const temp = new URL(body.id + '.' + randomBytes(8).toString('hex') + '.review.tmp', runDirectory);
              writeFileSync(temp, JSON.stringify(updated, null, 2), { flag: 'wx' });
              renameSync(temp, file);
            };
            if (workshop) await reviewWorkshop(result, body.reviewProfile, reviewAdapter,
              [...await replayWorkshops(), ...await pilotCaptures(), ...localRuns([workshopSchema])], checkpoint);
            else await reviewProfileRun(result, body.reviewProfile, reviewAdapter, localRuns([classificationSchema]),
              checkpoint, { complexity: caseDecision(body.caseId), issues: issueStore.records().filter(
                r => r.caseId === body.caseId && r.profileId === body.reviewProfile) });
          } catch {
            result.saveWarning = 'Comparison saved. Separate result review could not be completed.';
          }
        }
        if (reviewable && live && resultReviewEnabled && target && body.includeReview !== false) {
          try {
            await saveResultReview(result, file, target);
          } catch {
            const savedRun = JSON.parse(readFileSync(file, 'utf8'));
            resultRecord.verification = (savedRun.result ?? savedRun).verification;
            result.saveWarning = 'The original result was saved. Review evidence could not be fully saved.';
          }
        }
        if ((workflow || profileRun) && live && typeof classificationAdapter.saveBlindSpotRun === 'function') {
          try {
            await classificationAdapter.saveBlindSpotRun(result);
          } catch {
            result.saveWarning ??= 'The local run was saved but the private verdict copy could not be written.';
          }
        }
        json(response, 201, workflow ? withRunIssues(result) : result);
      } catch (error) {
        if (error.code === 'EEXIST') json(response, 409, { error: 'This run request was already used' });
        else json(response, 500, { error: 'Could not save the comparison' });
      } finally {
        finishProfile(body.id);
      }
      return;
    }
    if (request.method === 'POST' && path === '/api/run') {
      if (request.headers.origin !== `http://${host}` || request.headers['x-ui-session'] !== nonce) {
        json(response, 403, { error: 'Run requests must come from the local UI' });
        return;
      }
      try {
        const body = await parseBody(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)
          || Object.keys(body).some((key) => !['id', 'mode', 'cases', 'confirmLive'].includes(key))
          || typeof body.id !== 'string' || !identifier.test(body.id)
          || !['spoofed', 'live'].includes(body.mode)) throw new Error('Invalid run request');
        if (body.mode === 'live' && (!allowLive || body.confirmLive !== true)) {
          json(response, 403, { error: 'A configured adapter and explicit live confirmation are required' });
          return;
        }
        const selected = selectCases(body.cases);
        if (stopping || active || accepted.has(body.id) || existsSync(new URL(`${body.id}.json`, runDirectory))) {
          json(response, 409, { error: stopping ? 'The UI is restarting' : active ? 'A run is already active' : 'This run request was already used' });
          return;
        }
        active = { id: body.id, mode: body.mode };
        accepted.add(body.id);
        latest = null;
        json(response, 202, active);
        Promise.resolve().then(() => execute(body.id, body.mode, selected, (record) => { latest = record; }, { adapter }))
          .catch(() => {
            latest = { ...latest, id: body.id, mode: body.mode, status: 'stopped', error: 'Could not save or complete the local run' };
          }).finally(() => { active = null; });
      } catch (error) {
        json(response, 400, { error: error instanceof SyntaxError ? 'Invalid JSON' : error.message });
      }
      return;
    }
    const saved = request.method === 'GET' && resultPath.exec(path ?? '');
    if (saved) {
      try {
        const calibration = calibrationResult(saved[1]);
        send(response, 200, jsonType, calibration ? JSON.stringify(calibration, null, 2) : readFileSync(new URL(`${saved[1]}.json`, runDirectory)),
          { 'Content-Disposition': `attachment; filename="${saved[1]}.json"` });
      } catch { json(response, 404, { error: 'Saved run is unavailable' }); }
      return;
    }
    json(response, 404, { error: 'Not found' });
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 5000;
  return server;
}

if (import.meta.main) {
  try {
    const flags = process.argv.slice(2);
    const paths = flags.filter((flag) => flag.startsWith('--adapter='));
    const classificationPaths = flags.filter((flag) => flag.startsWith('--classification-adapter='));
    const ports = flags.filter((flag) => /^--port=\d+$/.test(flag));
    const port = ports.length ? Number(ports[0].slice('--port='.length)) : 4188;
    if (paths.length > 1 || classificationPaths.length > 1 || ports.length > 1
      || !Number.isSafeInteger(port) || port < 1024 || port > 65535
      || flags.some((flag) => !['--no-open', '--restart'].includes(flag) && !paths.includes(flag)
        && !classificationPaths.includes(flag) && !ports.includes(flag))) {
      throw new UiLaunchError('Use --no-open, --restart, --port=<1024–65535>, --adapter=<trusted local module>, or --classification-adapter=<trusted local module>');
    }
    const { url, reused } = await launchUi({
      port, restart: flags.includes('--restart'), instanceDirectory: new URL('../', runDirectory),
      async create(instanceToken) {
        const adapter = paths[0] ? await loadLiveAdapter(paths[0].slice(10), { interactive: true }) : undefined;
        const localClassificationPath = new URL('../../classification-adapter.local.mjs', import.meta.url);
        const classificationPath = classificationPaths[0]
          ? pathToFileURL(resolve(classificationPaths[0].slice('--classification-adapter='.length)))
          : existsSync(localClassificationPath) ? localClassificationPath : null;
        const classificationAdapter = classificationPath ? await loadLiveAdapter(classificationPath, { interactive: true }) : undefined;
        if (paths.length && typeof adapter?.complete !== 'function') {
          throw new UiLaunchError('The local adapter must export a default object with a complete method');
        }
        if (classificationPath && typeof classificationAdapter?.compare !== 'function'
          && typeof classificationAdapter?.run !== 'function') {
          throw new UiLaunchError('The classification adapter must export a default object with a run or compare method');
        }
        return createUiServer({ adapter, classificationAdapter, reviewAdapter: classificationAdapter, instanceToken });
      },
    });
    console.log(reused ? `Agentic Testing Research is already running at ${url}/`
      : `Agentic Testing Research: ${url}/ — Ctrl+C to stop`);
    if (!flags.includes('--no-open') && process.platform === 'win32') {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Start-Process -FilePath '${url}/'`],
        { windowsHide: true }, (error) => { if (error) console.log(`Open ${url}/ in your browser.`); });
    }
  } catch (error) {
    console.error(error instanceof UiLaunchError ? error.message
      : 'Could not initialize the UI. Check the command and any trusted local adapter.');
    process.exitCode = 1;
  }
}
