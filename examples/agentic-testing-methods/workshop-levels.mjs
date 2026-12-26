import { complexityGroups } from './case-complexity.mjs';
import { tp4Profile } from './tp4.mjs';

// The TP0–TP3 research snapshot stays reproducible. Project the extra level
// only for the Workshop menu, using the separately replayed pilot evidence.
export function workshopGroups() {
  const groups = complexityGroups(4);
  return [...groups.slice(0, 4),
    { id: '5', label: 'C5', description: 'TP3 previously gave a wrong verdict. TP4a verified each affected reply correctly. Pilot evidence is provisional.' },
    { id: '6+', label: 'C6+', description: 'TP4a gave a wrong overall verdict on a previous TP3 failure. Investigate TP4 before escalating.' },
    { id: 'pending', label: 'TP4 pending', description: 'A TP3 failure needs a completed TP4 assessment before choosing C5 or C6+.' },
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
    && failed.has(r.replyId) && r.historicalTP3 && ['False pass', 'False fail'].includes(r.historicalTP3.assessment));
  const completed = eligible.filter(r => {
    const result = r.results.find(p => p.profile.id === tp4Profile.id);
    return result && !result.headline.cannotComplete && ['Pass', 'Fail'].includes(result.headline.verdict)
      && ['PASS', 'FAIL'].includes(r.expected);
  });
  const wrong = completed.filter(r => r.results.find(p => p.profile.id === tp4Profile.id).headline.verdict.toUpperCase() !== r.expected);
  const covered = new Set(completed.map(r => r.replyId)).size;
  const pilot = { completed: completed.length, incomplete: eligible.length - completed.length, wrong: wrong.length,
    required: failed.size, covered, provisional: oracle.status !== 'Confirmed' };
  if (wrong.length) {
    return { ...base, pilot, group: '6+', state: 'Lower bound', level: 6, minimumProfile: null,
      levelNote: 'TP4a gave a wrong overall verdict on a reply TP3 previously misjudged. Review TP4a before considering a higher profile.' };
  }
  if (covered < failed.size) {
    return { ...base, pilot, group: 'pending', state: 'TP4 pending', level: null, minimumProfile: null,
      levelNote: 'A prior TP3 false pass or false fail has no completed TP4a assessment on the same reply. No C5 or C6+ assignment yet.' };
  }
  const corrections = completed.filter(r => ['False pass', 'False fail'].includes(r.results[0].headline.assessment)).length;
  return { ...base, pilot, group: '5', state: 'Observed', level: 5, minimumProfile: tp4Profile.id,
    levelNote: 'TP4a correctly verified each reply with a historical TP3 failure. ' + corrections +
      ' paired TP3 errors corrected by TP4a in these runs. ' + (pilot.provisional ? 'The reference is provisional.' : 'The reference is confirmed.') };
}
