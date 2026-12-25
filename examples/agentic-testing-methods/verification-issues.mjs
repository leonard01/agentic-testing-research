import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const issueId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const wrong = { 'False pass': 'PASS', 'False fail': 'FAIL' };
const opposite = { PASS: 'FAIL', FAIL: 'PASS' };

// Object key order does not change the identity of a saved request.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  return value;
}

export function issueTarget(comparison, result) {
  const { request, reply, selectedAttempt } = comparison;
  const complete = result.state === 'complete';
  const fields = complete ? [
    { field: 'result', label: 'Overall result', status: result.headline?.cannotComplete ? null : result.headline?.verdict.toUpperCase() },
    { field: 'decision', label: 'Decision label', status: result.baseline?.decision.status },
    ...result.checks.map(({ field, label, verdict }) => ({ field, label, status: verdict?.status })),
  ].filter(({ status }) => Object.hasOwn(opposite, status ?? '')) : [];
  const snapshot = createHash('sha256').update(JSON.stringify(canonical([request.caseId, request.input, reply.answer]))).digest('hex');
  return { caseId: request.caseId, replyId: reply.id, attemptId: selectedAttempt ?? null, profileId: result.profile.id,
    evaluator: result.profile.evaluator, source: result.source, input: request.input, answer: reply.answer, snapshot, fields };
}

export function activeVerificationIssues(target, observed, records, canResolve = () => false) {
  const relevant = records.filter((record) => record.caseId === target.caseId && record.profileId === target.profileId);
  const manual = relevant.filter(({ resolution }) => !resolution).map((record) => ({
    id: record.id, replyId: record.replyId, attemptId: record.attemptId, assessment: record.kind,
    field: record.label, note: record.note, source: 'Confirmed issue', canResolve: canResolve(record),
  }));
  const active = observed.filter((issue) => Object.hasOwn(wrong, issue.assessment ?? '')
    && !relevant.some((record) => (!record.resolution || record.resolution.evaluator === target.evaluator)
      && (record.field === 'result' || record.field === issue.field) && record.replyId === issue.replyId
      && record.kind === issue.assessment && (record.attemptId ?? null) === (issue.attemptId ?? null)));
  return [...manual, ...active.map(({ replyId, attemptId, runId, assessment, field, source }) =>
    ({ replyId, attemptId, runId, assessment, field, source, canResolve: false }))];
}

export function createVerificationIssueStore(directory) {
  function records() {
    if (!existsSync(directory)) return [];
    return readdirSync(directory).filter((leaf) => issueId.test(leaf.slice(0, -5)) && leaf.endsWith('.json')).map((leaf) => {
      const record = JSON.parse(readFileSync(new URL(leaf, directory), 'utf8'));
      const resolution = new URL(leaf.slice(0, -5) + '.resolution.json', directory);
      return { ...record, resolution: existsSync(resolution) ? JSON.parse(readFileSync(resolution, 'utf8')) : null };
    });
  }

  function write(leaf, data) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(new URL(leaf, directory), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  }

  function matching(target, record) {
    return record.caseId === target.caseId && record.profileId === target.profileId;
  }

  function canResolve(target, record) {
    return !record.resolution && matching(target, record) && target.snapshot === record.snapshot
      && target.fields.some(({ field, status }) => field === record.field && status === record.expected);
  }

  return {
    records,
    view(target, observed = [], all = records()) {
      return { issues: activeVerificationIssues(target, observed, all, (record) => canResolve(target, record)), fields: target.fields };
    },
    record(target, { field, kind, note }) {
      if (!Object.hasOwn(wrong, kind) || typeof note !== 'string' || !note.trim() || note.length > 600) {
        throw new Error('Choose a false pass or false fail and explain the issue in 600 characters or fewer.');
      }
      const finding = target.fields.find((item) => item.field === field && item.status === wrong[kind]);
      if (!finding) throw new Error('This assessment has no matching completed verdict for that check.');
      if (records().some((record) => matching(target, record) && !record.resolution
        && record.snapshot === target.snapshot && record.field === field && record.kind === kind)) {
        throw new Error('That issue is already recorded for the same reply and check.');
      }
      const id = randomUUID();
      const issue = { ...target, schema: 'verification-issue@1', id, field, kind, note: note.trim(),
        label: finding.label, expected: opposite[finding.status], recordedUtc: new Date().toISOString() };
      write(id + '.json', issue);
      return issue;
    },
    resolve(target, id) {
      const issue = records().find((record) => record.id === id);
      if (!issue || !canResolve(target, issue)) {
        throw new Error('Choose a saved assessment with the corrected verdict on the original reply and check.');
      }
      const resolution = { schema: 'verification-issue-resolution@1', issueId: id, replyId: target.replyId,
        attemptId: target.attemptId, evaluator: target.evaluator, source: target.source,
        correctedStatus: issue.expected, resolvedUtc: new Date().toISOString() };
      write(id + '.resolution.json', resolution);
      return resolution;
    },
  };
}
