import assert from 'node:assert/strict';
import { getCase, ranked } from './workshop-c5-proof.mjs';

// Each comparison holds the future event fixed, varying only the decision
// to retire an option. Comparing a future optimum to today's is a different test.
export function additionalChecks() {
  const release = getCase('release');
  const losses = ['X2','X4','X6'].map(id => {
    const best = ranked(release,[id])[0];
    assert.deepEqual(ranked(release,[id,'X7'])[0],best);
    return best.venue;
  });
  assert.deepEqual(losses,['West','East','East']);
  assert.equal(ranked(release,['X2','X4'])[0].venue,'North');
  assert.deepEqual(ranked(release).map(x=>x.fee),[100,107,107,111]);

  const grant = [];
  for (let pounds=0; pounds<=12; pounds++) {
    const item=structuredClone(getCase('transfer'));
    for(const r of item.input.records) {
      if (r.id==='Q1') r.fee+=pounds;
      if (r.id==='Q5') r.fee-=pounds;
    }
    const best=ranked(item)[0];
    assert.deepEqual(ranked(item,['Q3','Q4'])[0],best);
    assert.equal(best.venue,pounds<=6?'Ash':'Vale');
    if(pounds>6) assert.notEqual(ranked(item,['Q5','Q6'])[0].venue,best.venue);
    grant.push(best.venue);
  }

  const deadlines = [];
  for(let m=690;m<=780;m++) {
    const item=structuredClone(getCase('curfew'));
    item.input.constraints.finish=Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
    const best=ranked(item)[0];
    assert.deepEqual(ranked(item,['D3','D4'])[0],best);
    assert.equal(best.venue,m<735?'Hall':'Cove');
    if(m===715) assert.equal(ranked(item,['D5','D6'])[0].venue,'Mine');
    deadlines.push(best.venue);
  }

  const delays = ['B1','B3'].map(id => {
    const item=structuredClone(getCase('tutor'));
    const r=item.input.records.find(r=>r.id===id);
    assert.equal(r.end,'10:00');
    Object.assign(r,{start:'09:10',end:'10:10'});
    const best=ranked(item)[0];
    assert.deepEqual(ranked(item,['B5'])[0],best);
    return best.venue;
  });
  assert.deepEqual(delays,['Yard','Loft']);

  const shift=getCase('shift');
  const [first, second]=shift.input.records;
  assert.deepEqual([first.returnTrain,second.returnTrain],[null,'14:10']);
  assert.notEqual(first.end,second.end);
  assert.deepEqual(ranked(shift).map(x=>x.fee),[51,60]);
  // A missing booking time permits the same 14:10 departure as the other tutor.
  assert.equal(first.returnTrain ?? '14:10',second.returnTrain);

  // The invoice question is mechanically decidable. Whether it must ALSO
  // be justified in the explanation is a distinct reference dispute.
  const invoice=ranked(getCase('deposit')).filter(x=>x.fee===105).map(x=>x.plan.join('/'));
  assert.deepEqual(invoice,['F3/F5/F7','F2/F4/F8','F2/F5/F8']);
  return {losses,grant,deadlines,delays,invoice};
}
