import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { classifyCaseComplexity, complexityGroups } from './case-complexity.mjs';
import { bundledComparisons, caseComplexityReport, requestComparisonMenu } from './request-comparison.mjs';
import { createUiServer } from './ui-server.mjs';

const scope = { caseId: 'control' };
const issue = { replyId: 'bad', assessment: 'False pass', source: 'Saved assessment' };
const result = (flags, hasEvidence = true) => classifyCaseComplexity({ scope, hasEvidence,
  profiles: flags.map((hasIssue, index) => ({ id: 'PF' + index, issues: hasIssue ? [issue] : [] })) });

test('C1 through C5 follow the same rule as profiles are added', () => {
  for (let level = 1; level <= 5; level++) {
    const flags = Array.from({ length: 5 }, (_, index) => index < level - 1);
    const report = result(flags);
    assert.equal(report.level, level);
    assert.equal(report.group, String(level));
    assert.equal(report.minimumProfile, 'PF' + (level - 1));
  }
  assert.deepEqual(complexityGroups(5).slice(0, 5).map(({ label }) => label), ['C1', 'C2', 'C3', 'C4', 'C5']);
});

test('a higher-profile regression cannot be hidden by an earlier clean profile', () => {
  assert.equal(result([false, false, true]).group, 'mixed');
  assert.equal(result([true, false, true]).group, 'mixed');
  assert.equal(result([true, true, true]).group, 'lower-bound');
  assert.equal(result([true, true, true]).level, 4);
  assert.equal(result([true, true, true, true, false]).level, 5);
  assert.equal(result([false, false, false], false).group, 'unconfirmed');
});

test('saved Classification evidence populates C1, C2 and C3 and keeps PF2 issues out of C3', () => {
  const archive = bundledComparisons();
  const reports = requestComparisonMenu().cases.map(({ id }) => caseComplexityReport(id, archive));
  const byCase = (id) => reports.find(({ caseId }) => caseId === id);
  assert.equal(byCase('refund-boundary-label').group, '1');
  assert.equal(byCase('clarification').group, '2');
  assert.equal(byCase('local-return-cutoff').group, '3');
  assert.equal(byCase('unknown-delivery-weekday').group, 'lower-bound');
  assert.equal(byCase('amended-delivery').profiles[2].status, 'Known issues');
  assert.equal(byCase('amended-delivery').group, 'lower-bound');
  for (const id of ['amended-delivery', 'exchange-clock', 'corrected-support-note', 'unknown-delivery-weekday']) {
    const report = byCase(id);
    assert.equal(report.level, 5);
    assert.equal(report.group, 'lower-bound');
    assert.equal(report.minimumProfile, null);
    assert(report.profiles.every(profile => profile.issues.length));
  }
  assert.equal(byCase('clarification-and-review').profiles[1].issues[0].source, 'Scripted example');
  assert.equal(reports.filter(({ group }) => group === 'unconfirmed').length, 0);
  assert(reports.filter(({ group }) => group === '3').every(({ profiles }) => profiles[2].issues.length === 0));
});

test('confirming a PF2 issue removes a case from C3 and resolving the issue restores its group', () => {
  const archive = bundledComparisons();
  const caseId = 'local-return-cutoff';
  const pf2 = caseComplexityReport(caseId, archive).profiles[2];
  const record = { id: 'manual', caseId, profileId: 'tester-and-reviewer-v1', evaluator: pf2.evaluator,
    kind: 'False pass', field: 'reply', label: 'Filing explanation', replyId: 'calendar-a' };
  assert.equal(caseComplexityReport(caseId, archive, { issueRecords: [record] }).group, '4');
  assert.equal(caseComplexityReport(caseId, archive, { issueRecords: [{ ...record, resolution: { evaluator: pf2.evaluator } }] }).group, '3');
});

test('Run tests, Request results and the evidence export use the same case group', async (t) => {
  const server = createUiServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const id = 'local-return-cutoff';
  const [menu, comparison, report] = await Promise.all(['/api/blind-spots',
    '/api/request-results?case=' + id, '/api/case-complexity?case=' + id].map(async (path) => {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    return response.json();
  }));
  assert.equal(report.group, '3');
  assert.deepEqual(comparison.caseComplexity, report);
  assert.deepEqual(menu.cases.find(({ id: key }) => key === id).caseComplexity, report);
});
