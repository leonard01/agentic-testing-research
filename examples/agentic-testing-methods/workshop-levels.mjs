import { complexityGroups, testComplexityLabel } from './case-complexity.mjs';
import { pf3Id } from './pf3.mjs';

// The TP0–TP3 research snapshot stays reproducible. Project the extra level
// only for the Workshop menu, using the separately replayed pilot evidence.
export function workshopGroups() {
  const groups = complexityGroups(4);
  return [...groups.slice(0, 4),
    { id: '5', label: testComplexityLabel(5), description: 'One TP4 configuration verified every affected reply correctly. Check the reference status for each case.' },
    { id: '6+', label: testComplexityLabel(6) + '+', description: 'A TP4 verdict was wrong and no tested configuration has verified the whole case. Investigate TP4 before escalating.' },
    { id: 'pending', label: 'TP4 pending', description: 'A TP3 failure needs a completed TP4 assessment before choosing TC5 or TC6+.' },
    ...groups.slice(5)];
}

export function workshopLevel(base, oracle, runs) {
  const failed = new Set(base.profiles[3].issues.filter(r => r.field === 'result').map(r => r.replyId));
  if (!failed.size) {
    if (base.group !== 'lower-bound') return base;
    return { ...base, group: 'unconfirmed', state: 'Unconfirmed', level: null,
      levelNote: 'Check the recorded field errors. No wrong TP3 overall verdict qualifies this case for TP4.' };
  }
  const eligible = runs.filter(r => r.caseId === base.caseId && r.revision === oracle.revision
    && oracle.replies.some(reply => reply.id === r.replyId && reply.overall === r.expected)
    && failed.has(r.replyId) && r.historicalTP3 && ['False pass', 'False fail'].includes(r.historicalTP3.assessment));
  // Keep all attempts, but require one arrangement and revision to cover
  // every affected reply. Never assemble a win from different configurations.
  const variants = new Map();
  const covered = new Set();
  let completed = 0, incomplete = 0, wrong = 0;
  for (const run of eligible) {
    for (const { profile, headline } of run.results) {
      if (profile.level !== 4 || !profile.configuration || !profile.id) continue;
      if (headline.cannotComplete || !['Pass', 'Fail'].includes(headline.verdict)
          || !['PASS', 'FAIL'].includes(run.expected)) {
        incomplete++;
        continue;
      }
      const { id, configuration, activation, setup, adjudication } = profile;
      const key = JSON.stringify([id, configuration, activation, setup, adjudication, run.contract]);
      if (!variants.has(key)) variants.set(key, { id, configuration, activation, setup, adjudication,
        contract: run.contract, replies: new Set(), wrong: 0, corrections: 0 });
      const variant = variants.get(key);
      completed++;
      covered.add(run.replyId);
      variant.replies.add(run.replyId);
      if (headline.verdict.toUpperCase() !== run.expected) {
        variant.wrong++;
        wrong++;
      } else {
        const paired = run.results.find(r => r.profile.id === pf3Id);
        if (['False pass', 'False fail'].includes(paired?.headline.assessment)) variant.corrections++;
      }
    }
  }
  const qualified = [...variants.values()].filter(v => !v.wrong && v.replies.size === failed.size)
    .map(({ replies, wrong, ...version }) => version);
  const pilot = { completed, incomplete, wrong, qualified,
    required: failed.size, covered: covered.size, provisional: oracle.status !== 'Confirmed' };
  if (qualified.length) {
    const names = qualified.map(v => v.configuration + (v.adjudication === 'original' ? ' (original)'
      : v.adjudication === 'claim-scope-compact-v1' ? ' (compact format)' : ' (revised)'));
    const corrections = qualified.reduce((sum, v) => sum + v.corrections, 0);
    return { ...base, pilot, group: '5', state: 'Observed', level: 5, minimumProfile: qualified[0].id,
      levelNote: [...new Set(names)].join(', ') + ' verified every affected reply. '
        + corrections + ' paired TP3 ' + (corrections === 1 ? 'error' : 'errors') + ' corrected. '
        + (pilot.provisional ? 'The reference is provisional.' : 'The reference is confirmed.') };
  }
  if (wrong) {
    return { ...base, pilot, group: '6+', state: 'Lower bound', level: 6, minimumProfile: null,
      levelNote: 'A TP4 configuration misjudged a previous TP3 failure. Review TP4 before considering a higher profile.' };
  }
  return { ...base, pilot, group: 'pending', state: 'TP4 pending', level: null, minimumProfile: null,
    levelNote: 'No single TP4 configuration has completed every affected reply. The level remains open.' };
}
