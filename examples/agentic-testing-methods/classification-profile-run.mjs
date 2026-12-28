import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { blindSpotInput } from './decision-blind-spot-runner.mjs';
import { completion, liveAgent, requestSnapshot } from './blind-spot-workflow.mjs';
import { savedReplies, comparisonAdditions } from './testing-profile-fixtures.mjs';
import { orderNumberDiagnosticFixture } from './testing-profile-replay.mjs';
import { compareProfiles, pairedProfiles, selectedProfiles } from './paired-profiles.mjs';
import { executionCosts } from './profile-usage.mjs';
import { perCallLimit, pilotPerCallLimit, profileOutputLimit } from './profile-policy.mjs';

export const classificationSchema = 'classification-profiles@1';
const fixtures = [...savedReplies, ...comparisonAdditions, orderNumberDiagnosticFixture()];
const curatedAgent = { id: 'reference-v1', label: 'Reference classifier', version: 'v1' };

export function classificationCases() {
  return [...new Set(fixtures.map(f => f.caseId))].map(caseId => {
    const items = fixtures.filter(f => f.caseId === caseId);
    return { ...requestSnapshot(items[0], liveAgent),
      replies: items.map(f => ({ id: f.id, answer: f.answer, reference: f.reference,
        request: requestSnapshot(f, curatedAgent) })) };
  });
}

export function classificationOptions({ caseId, replyId, profileIds, reviewProfile }) {
  const selection = selectedProfiles(profileIds, reviewProfile);
  const fixture = fixtures.find(f => f.caseId === caseId && (replyId === 'fresh' || f.id === replyId));
  if (!fixture || (!fixture.requirements.length && selection.some(p => p.calls))) {
    throw new Error('Choose a matching classification reply. Decision-only cases support TP0 alone.');
  }
  return fixture;
}

async function assess(id, fixture, mode, subject, invoke, profileIds) {
  const request = requestSnapshot(fixture, subject ? liveAgent : curatedAgent);
  const results = subject && !subject.usable ? [] : await compareProfiles(fixture, invoke, profileIds,
    {compactFormulas:mode==='live'});
  const run = { schema: classificationSchema, id, mode, caseId: fixture.caseId, replyId: fixture.id,
    subject, request, answer: fixture.answer, reference: fixture.reference,
    perCallLimit: mode === 'captured' ? pilotPerCallLimit : perCallLimit, retries: 0,
    profileIds: selectedProfiles(profileIds).map(p => p.id), results,
    status: !results.length || results.some(r => r.headline.cannotComplete) ? 'incomplete' : 'complete' };
  run.usage = executionCosts(run);
  return run;
}

export async function runClassificationProfiles(id, options, adapter) {
  const source = classificationOptions(options);
  const startedUtc = new Date().toISOString();
  const invoke = (role, input) => completion(adapter, { id: randomUUID(), role, input,
    outputLimit: role === 'subject' ? 512 : profileOutputLimit });
  invoke.concurrent = adapter?.managedPendra && adapter.capacity === 2;
  const subject = options.replyId === 'fresh' ? await invoke('subject', blindSpotInput(source)) : null;
  const fixture = subject ? { ...source, id: subject.id, input: subject.input, answer: subject.answer,
    reference: null, split: 'fresh' } : source;
  return { ...await assess(id, fixture, 'live', subject, invoke, options.profileIds),
    startedUtc, reviewProfile: options.reviewProfile };
}

// Show a saved comparison only when its PF2 and PF3 prompts share the same captured tester.
export async function classificationCaptures(archive) {
  const captures = [];
  for (const entry of archive.filter(r => r.result?.capturedLive && r.result.profile.id === pairedProfiles[3].id
      && !r.result.controlOnly)) {
    const pair = archive.find(r => r.result?.capturedLive && r.key === entry.key && r.result.profile.id === pairedProfiles[2].id);
    if (!pair || !isDeepStrictEqual(pair.result.stages[0], entry.result.stages[0])) continue;
    const fixture = classificationOptions(entry);
    const stages = [...pair.result.stages, ...entry.result.stages.slice(1)];
    let index = 0;
    const run = await assess(entry.id, fixture, 'captured', null, (role, input) => {
      const stage = stages[index++];
      if (stage?.role !== role || !isDeepStrictEqual(stage.input, input)) throw new Error('Classification evidence mismatch.');
      return { ...stage, id: entry.id + '-' + role, dispatched: 0, reused: true };
    });
    if (index === stages.length) captures.push({ ...run, trial: 'paired pilot' });
  }
  return captures;
}
