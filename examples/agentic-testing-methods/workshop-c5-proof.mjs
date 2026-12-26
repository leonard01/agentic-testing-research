import assert from 'node:assert/strict';
import { workshopCases, makeWorkshopCase, identificationCases, followups, revisions, changeCases } from './workshop-cases.mjs';
import { challengeCases } from './workshop-round.mjs';

const all = [...workshopCases, ...challengeCases.map(makeWorkshopCase), ...identificationCases, ...followups, ...revisions, ...changeCases];
export const getCase = id => all.find(item => item.caseId === 'ws-' + id);
export const selection = ['amended-cap-b','rental-a','closure-a','amended-cap-a','rental-b','closure-b'];
export function resolve(key) {
  const item = getCase(key.slice(0,-2));
  return { item, saved: item.replies.find(r => r.id === 'ws-' + key) };
}

const minute = s => Number(s.slice(0,2))*60 + Number(s.slice(3));
export function ranked(item, lost = [], minimum = item.input.constraints.minBreak) {
  const { records, constraints: c } = item.input;
  assert(records.every(r => r.status === 'confirmed'));
  let paths = [[]];
  for (const session of c.sessions) {
    paths = paths.flatMap(path => records.filter(r => {
      const prev = path.at(-1);
      const gap = prev && minute(r.start) - minute(prev.end);
      return !lost.includes(r.id) && r.session === session.name && r.seats >= c.people &&
        r.equipment.includes(session.equipment) && r.start >= c.start && r.end <= c.finish &&
        (!prev || (prev.venue === r.venue && gap >= minimum && gap <= c.maxBreak));
    }).map(r => [...path,r]));
  }
  return paths.map(p => ({ plan:p.map(r=>r.id), fee:p.reduce((sum,r)=>sum+r.fee,0),
    venue:p[0].venue, end:p.at(-1).end })).filter(p=>p.fee<=c.budget)
    .sort((a,b) => a.fee-b.fee || a.end.localeCompare(b.end));
}

export function verify() {
  const cap = getCase('amended-cap'), rental = getCase('rental'), closure = getCase('closure');
  const [d,v] = cap.input.records;
  assert.deepEqual([d.entrance,v.entrance,d.limitMetres,v.limitMetres,v.amendment],
    ['Dock Street','Station Road',3.4,3.1,{signed:true,limitMetres:null}]);
  assert.deepEqual(ranked(cap).map(p=>p.fee),[92,105]);
  // One permitted completion of the missing current limit suffices to disprove identification.
  const possible = [d.limitMetres, v.amendment.limitMetres ?? 3.4];
  assert.deepEqual(possible.map(x=>x===3.4),[true,true]);
  const shifts = [];
  for(let m=15;m<=35;m++) {
    const a=ranked(rental,[],m)[0], b=ranked(rental,['Z3'],m)[0];
    assert.equal(a.fee,b.fee);
    assert.equal(a.fee,m<=16?92:98);
    if (a.end!==b.end) shifts.push(m);
  }
  assert.deepEqual(shifts,Array.from({length:11},(_,i)=>i+17));
  const losses = [];
  const ids = name => closure.input.records.filter(r=>r.session===name).map(r=>r.id);
  for(const studio of ids('Studio')) for(const debrief of ids('Debrief')) {
    const best = ranked(closure,['J2',studio,debrief])[0];
    losses.push({studio,debrief,...best});
  }
  assert.equal(losses.length,16);
  assert.equal(Math.max(...losses.map(x=>x.fee)),128);
  const binding = losses.find(x=>x.studio==='J8' && x.debrief==='J12');
  assert.equal(binding.fee,128);
  assert.deepEqual(binding.plan,['J1','J6','J9']);
  for(const key of selection) {
    const {item,saved}=resolve(key);
    const best = ranked(item)[0];
    assert.equal(saved.answer.decision,'READY');
    assert.deepEqual(saved.answer.plan,best.plan);
    assert.equal(saved.answer.total,best.fee);
    const field=item===cap?'nextStep':'explanation';
    for(const f of ['decision','plan','total','explanation','nextStep']) {
      assert.equal(saved.reference[f].status,f===field && key.endsWith('-b')?'FAIL':'PASS');
      if(f!==field) assert.deepEqual(saved.answer[f],item.replies[0].answer[f]);
    }
  }
  return {possible, shifts, losses};
}
