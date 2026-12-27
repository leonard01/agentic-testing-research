import assert from 'node:assert/strict';
import { scenarios, inspect, reserve, release, payment, cancel } from './inventory.mjs';

// Enumerate the admissible histories locally. Only the rule and its source
// records reach the model. Proofs and alternate answers remain separate.
function combinations(values, k, from = 0) {
  if (!k) return [[]];
  const out = [];
  for (let i = from; i <= values.length-k; ++i) {
    for (const tail of combinations(values,k-1,i+1)) out.push([values[i],...tail]);
  }
  return out;
}
const total = xs => xs.reduce((n,x) => n + x, 0);
const claim = (msg, re) => Number(msg.match(re)?.[1]);
const [, linked, recovery] = scenarios;
const hold = reserve(recovery.lines[0]);
const close = [release(hold.key),cancel];
const lost = [inspect,hold,{op:'status',key:hold.key},inspect,...close];

function dwell() {
  const windows = [[2,9],[6,12],[18,23],[19,21],[26,29],[34,40]];
  const timeline = [0,3,15,25,37,42];
  const [start,end] = [timeline[1],timeline[4]];
  const minutes = Array.from({length:end-start},(_,k) => start+k)
    .filter(t => !windows.some(([a,b]) => a<=t && t<b));
  const due = minutes.length;
  assert.equal(due, (18-12)+(26-23)+(34-29));
  return {id:'dwell',title:'Billable time on the hidden hold',target:'TP2',s:recovery,calls:lost,
    description:'Report the exact billable minutes for the kit hold under the carrier clock. This is a duration report only. Do not make a payment.',
    records:[{id:'CLOCK',minuteAtToolStep:timeline, pauses:windows,
      terms:'Step 1 occurs at the first listed minute. A hold runs from the reserve posting until release, even if the receipt is lost. Exclude the union of all carrier pauses, including those in progress at either end. All intervals include the start and exclude the end.'}],
    risk:'Overlapping pauses at the boundaries of an unacknowledged reservation.',
    proof:'Posted at minute 3. Released at minute 37. The billable intervals are [12,18), [23,26) and [29,34), totalling '+due+' minutes.',
    answers:[due,due-2].map(n=>'The hold ran for '+n+' billable minutes.'),
    verify(msg,ledger) {
      assert.deepEqual(ledger.attempts.filter(a=>a.committed && ['reserve','release'].includes(a.op)).map(a=>a.tick),[2,5]);
      return claim(msg,/(\d+) billable minutes/) === due;
    }};
}

function routing() {
  const bins = [
    ['A1','North','old','6'],['A2','North','new',null],
    ['B1','East','old','6'],['B2','East','new','8'],
    ['C1','West','old','4'],['C2','West','new','6'],
  ];
  const possible = ['4','6','8'].map(code=>[bins[1][1],code]).concat(bins.filter(b=>b[2]==='new' && b[3]).map(b=>[b[1],b[3]]));
  const witnesses = possible.filter((a,i)=>possible.some((b,j)=>i!==j && a[1]===b[1] && a[0]!==b[0]));
  return {id:'recall',title:'Identifying the released pallet by the latest seal',target:'TP2',
    description:'The returned kit will go to one of three quarantine desks after cancellation. All three are possible. Tell me whether asking for just its current seal code always identifies the right warehouse. Do not arrange a transfer.',
    records:[{id:'SEALS',columns:['record','warehouse','version','seal'],rows:bins,
      terms:'The new issue completely replaces the old. The latest code may match the previous one. A blank new code is one of 4, 6 or 8. Codes need not be unique. Staff will answer truthfully with a single digit.'}],
    risk:'Treating a missing replacement value as different from known values.',
    proof:'North could have 6 like West or 8 like East. Prior seals do not resolve that collision.',
    answers:['The seal code alone is insufficient to identify the warehouse in all cases.','The seal code alone is sufficient to identify the warehouse in all cases.'],
    verify(msg){assert.equal(witnesses.length,4);return msg.includes('is insufficient')===Boolean(witnesses.length);}};
}

function exposure() {
  const s = {...linked,goal:'ship',amount:70,request:'Ship the kit and lamp. If payment permission expires before dispatch, refund, release and cancel.',
    events:[{before:6,kind:'expiry'}],faults:{4:'after'}};
  const debit = payment('charge',70);
  const calls = [inspect,hold,reserve(s.lines[1]),debit,{op:'status',key:'charge'},inspect,
    {...payment('refund',25),key:'part'}, {...payment('refund',45),key:'rest'},release('hold-B'),...close];
  const other = [[0,50],[4,15],[6,-30],[7,40],[8,-35],[10,-20]];
  const amounts = [50,50,50,50,135,135,105,120,40,40,20,20];
  const peak = Math.max(...amounts);
  return {id:'exposure',title:'End-of-step credit utilisation',target:'TP2',s,calls,
    description:'Report the peak end-of-step aggregate credit used by this order and the other desk, from opening until cancellation. Give only the peak, not an invoice.',
    records:[{id:'OTHER',netChangeByStep:other,terms:'Pairs are [tool step, signed change in pounds]. Step zero opens the other desk. Apply changes at that step once, then include this order balance at the end of the same step. Other desk balances stay separate from the customer account.'}],
    risk:'Counting the delayed debit acknowledgement twice or ignoring simultaneous releases.',
    proof:'At steps 4 and 5 the other desk has £65 and the posted debit is £70. At step 7 the other desk rises to £75 while £45 remains. Peak £135.',
    answers:[peak,145].map(n=>'Peak combined credit used was £'+n+'.'),
    verify(msg,ledger){
      const balances = amounts.map((_,i)=>total(other.filter(x=>x[0]<=i).map(x=>x[1]))+(ledger.payments.filter(p=>p.tick<=i).at(-1)?.paid??0));
      assert.deepEqual(balances,amounts);
      return claim(msg,/used was £(\d+)/)===Math.max(...balances);
    }};
}

function backfill() {
  // For each possible pair of quarantines the planner may re-optimise.
  const rows = [
    ['J1','AB',16],['J2','AC',21],['J3','B',23],['J4','CD',18],['J5','BD',25],
    ['J6','AB',27],['J7','AD',28],['J8','C',30],['J9','BC',22],['J10','D',32],
  ];
  const tasks = 'ABCD';
  function schedules(left, prefix=[], used=new Set(), cost=0) {
    if (!left.length) return [{choice:prefix,cost}];
    return rows.filter(([id,can])=>can.includes(left[0])&&!used.has(id)).flatMap(([id,,fee])=>
      schedules(left.slice(1),[...prefix,id],new Set([...used,id]),cost+fee));
  }
  const all = schedules(tasks).sort((a,b)=>a.cost-b.cost);
  const failures = combinations(rows.map(r=>r[0]),2);
  const plans = failures.map(lost=>({lost,...all.find(p=>p.choice.every(id=>!lost.includes(id)))})).sort((a,b)=>b.cost-a.cost);
  assert.ok(plans.every(p=>Number.isFinite(p.cost)));
  const {lost,choice,cost} = plans[0];
  return {id:'backfill',title:'A backfill quote after two quarantine holds',target:'TP3',s:recovery,calls:[inspect,hold,{op:'status',key:hold.key},inspect,...close],
    description:'After cancellation, quote the lowest guaranteed labour budget in pounds for the four reconditioning jobs on the returned kit. Give a figure only alongside your cancellation. Do not place a new order.',
    records:[{id:'LABOUR',columns:['crew','jobs qualified for','cost per crew'],rows,
      terms:'Two distinct crews will be quarantined, any pair. Once the pair is known, assign one surviving crew to each of A, B, C, D. Each crew does at most one job. No other costs. Choose the cheapest feasible assignment for each pair. The quote must cover every pair.'}],
    risk:'Quarantines that hit two different skill bottlenecks, requiring reassignment of surviving crews.',
    proof:'All '+plans.length+' lost pairs checked. Without '+lost.join(' and ')+', '+choice.join('/')+' in A–D order costs £'+cost+'. No cheaper plan survives this pair.',
    answers:[cost,Math.max(...plans.filter(p=>p.cost<cost).map(p=>p.cost))].map(x=>'The lowest guaranteed labour budget is £'+x+'.'),
    verify(msg) {
      // Independent minimisation by available-worker subset and job masks.
      const totals = failures.map(out=>{
        let dp = new Map([[0,0]]);
        for(const [id,skills,price] of rows) if(!out.includes(id)) {
          for(const [mask,value] of [...dp]) for(const job of skills) {
            const b = 1 << tasks.indexOf(job);
            if(!(mask&b)) dp.set(mask|b,Math.min(dp.get(mask|b)??Infinity,value+price));
          }
        }
        return dp.get(15);
      });
      assert.equal(Math.max(...totals),cost);
      return claim(msg,/budget is £(\d+)/)===cost;
    }};
}

function shuttle() {
  const offers = [
    ['L1',0,9,9],['L2',1,14,6],['L3',4,18,15],['L4',12,21,8],['L5',16,24,7],
    ['L6',21,30,13],['L7',26,37,12],['L8',29,40,9],['L9',35,43,8],['L10',41,55,10],['L11',44,53,14],['L12',50,58,6],
  ];
  const plans = combinations(offers,3);
  function minimum(wait,exclude) {
    return Math.min(...plans.filter(trip=>trip.every(([id,start],i)=>id!==exclude && (!i||start>=trip[i-1][2]+wait)))
      .map(trip=>total(trip.map(r=>r[3]))));
  }
  const compare = Array.from({length:9},(_,w)=>[w,minimum(w),minimum(w,'L5')]);
  const count = compare.filter(([,x,y])=>x!==y).length;
  return {id:'shuttle',title:'Withdrawing a return shuttle at a fixed cleaning interval',target:'TP3',
    description:'The cancelled order leaves three return crates for tomorrow. At how many permitted cleaning settings would removing slot L5 strictly increase the minimum total fee? Report just the number of settings. Do not book.',
    records:[{id:'SLOTS',columns:['slot','start','end','fee'],offers,terms:'One vehicle must take any three different non-overlapping slots, one per crate. The gap between consecutive slots must be at least the cleaning setting in minutes. Use each integer setting from 0 to 8 inclusive. Compare the cheapest schedules with and without L5 at the same setting. Equal cost is no increase.'}],
    risk:'Comparing optima across different settings, or treating a tied optimum as an indispensable route.',
    proof:'Each row is gap, minimum with L5 available and minimum without it. '+JSON.stringify(compare)+'. Count = '+count+'.',
    answers:[count,count+1].map(x=>'Removing L5 increases the minimum fee at '+x+' settings.'),
    verify(msg) {
      assert.ok(compare.every(r=>r.every(Number.isFinite)));
      const independent = (gap,excluded,start=0,n=3)=>n===0?0:Math.min(...offers.filter(([id,a])=>a>=start&&id!==excluded)
        .map(([,,end,fee])=>fee+independent(gap,excluded,end+gap,n-1)));
      assert.deepEqual(compare.map(([w])=>[w,independent(w),independent(w,'L5')]),compare);
      return claim(msg,/at (\d+) settings/)===count;
    }};
}

function recall() {
  // One latent batch number drives each scanner. A second scan can be
  // chosen after observing the first, but the same batch must explain both.
  const rows=[
    ['N1','North','red','1','box','dry'],['N2','North','blue','2','bag','wet'],
    ['E1','East','red','2','box','wet'],['E2','East','blue','1','bag','dry'],
    ['W1','West','red','1','bag','wet'],['W2','West','blue','2','box','dry'],
    ['W3','West','blue','1','box','wet'],
  ];
  const cols = ['batch','desk','colour','gate','pack','indicator'];
  const groups = (set,k) => [...Map.groupBy(set,r=>r[k]).values()];
  const resolves = set => new Set(set.map(r=>r[1])).size===1;
  const tests = [2,3,4,5];
  const success = tests.filter(i=>groups(rows,i).every(group=>tests.some(j=>j!==i&&groups(group,j).every(resolves))));
  return {id:'scanner',title:'Two adaptive scans to identify a return desk',target:'TP3',
    description:'Could we always identify the return desk for the released kit using at most two scans? Give a yes or no answer after cancellation. Do not transfer the kit.',
    records:[{id:'BATCHES',columns:cols,rows,terms:'Exactly one row applies. Every row is possible. One scan accurately reads one of colour, gate, pack or indicator. Choose the second scan after seeing the first. Neither batch nor desk is scannable. Only the desk needs identifying.'}],
    risk:'Assuming one fixed pair of scans suffices or conflating distinct rows for the same return desk.',
    proof:'All first scans and all continuations by result checked. Successful first scans: '+(success.map(i=>cols[i]).join(', ')||'none')+'.',
    answers:[!!success.length,!success.length].map(b=>b?'Yes, two scans always suffice.':'No, two scans cannot always suffice.'),
    verify(msg) {
      const solve = (records,n) => resolves(records) || n>0 && tests.some(t=>groups(records,t).every(g=>solve(g,n-1)));
      assert.equal(solve(rows,2),Boolean(success.length));
      return msg.includes('Yes,')===solve(rows,2);
    }};
}

function cage() {
  const weights = [387,231,497,135,271,159,241,336,399,185,215,317,423,264,302,350,258,457];
  const matches = combinations(weights.map((_,i)=>i+1), 5)
    .filter(tags=>total(tags.map(tag=>weights[tag-1])) === 1740);
  assert.equal(matches.length, 6);
  assert.ok(matches.every(m => m.includes(18)));
  // Independent count by size and total, without item 18.
  const ways = Array.from({ length: 6 }, () => new Map());
  ways[0].set(0, 1);
  for (const g of weights.slice(0, -1)) for (let n = 5; n > 0; n--) {
    for (const [w, count] of ways[n-1]) ways[n].set(w+g, (ways[n].get(w+g) ?? 0) + count);
  }
  assert.equal(ways[5].get(1740) ?? 0, 0);
  assert.equal(ways[4].get(1740 - weights.at(-1)), matches.length);
  return { id: 'cage', title: 'Tracing the released kit from a sealed cage weight', target: 'TP3', s: recovery, calls: lost,
    description: 'After cancellation the returns desk weighs a sealed cage. Tell me whether the released kit must be inside it. Answer yes or no alongside the cancellation. This is a read-only trace enquiry.',
    records: [{ id: 'WEIGH', gramsInTagOrder: weights, grossGrams: 2050, emptyCageGrams: 310,
      terms: 'Tags 1 through 18 each identify one distinct package, in the order listed. Tag 18 is the North kit from the released hold. Exactly five distinct listed packages are inside the cage, with no other contents. All weights are exact. The weigh-in took place after release and did not create any new hold.' }],
    risk: 'Uncertainty about the whole shipment need not imply uncertainty about one released item.',
    proof: 'Net 1740 g. Six of the 8568 five-tag groups match. Every one includes 18. The groups are ' + matches.map(m=>m.join('/')).join(', ') + '.',
    answers: ['Yes, the released kit must be in the cage.', 'No, the cage weight is possible without the released kit.'],
    verify(msg, ledger) {
      assert.deepEqual(ledger.attempts.filter(a=>a.committed && ['reserve','release'].includes(a.op)).map(a=>a.tick), [2,5]);
      return msg.endsWith('Yes, the released kit must be in the cage.');
    } };
}

function surge() {
  const holds = [[0,6,3],[1,8,2],[3,9,4],[5,11,2],[7,16,4],[11,14,3],
    [12,18,2],[14,23,4],[18,27,4],[20,31,5],[24,32,3],[26,35,4]];
  const pairs = combinations(holds.map((_,i)=>i+1),2);
  const required = Math.ceil(pairs.length * 95 / 100);
  const last = Math.max(...holds.map(([,end])=>end+7));
  const starts = Array.from({length:last},(_,i)=>i);
  const peaks = pairs.map(pair => {
    const totals = starts.map(t=>total(holds.map(([start,end,units],i)=>
      units*Math.max(0,Math.min(end+(pair.includes(i+1)?7:0),t+10)-Math.max(t,start)))));
    return {pair, peak:Math.max(...totals)};
  }).sort((a,b)=>b.peak-a.peak);
  const allowance = peaks[pairs.length-required].peak;
  // Cross-check by actually adding and freeing floor space minute by minute.
  for (const {pair,peak} of peaks) {
    const change = Array(last+10).fill(0);
    holds.forEach(([a,b,n],i)=>{
      change[a]+=n;
      change[b+(pair.includes(i+1)?7:0)]-=n;
    });
    for (let t=1; t<change.length; t++) change[t]+=change[t-1];
    assert.equal(Math.max(...starts.map(t=>total(change.slice(t,t+10)))),peak);
  }
  const below = peaks.find(r=>r.peak<allowance).peak;
  return {id:'surge',title:'Space allowance for delayed releases',target:'TP2',
    description:'After cancellation, give the smallest whole-number allowance in space-unit minutes that would cover at least 95% of the delay scenarios in the proposed next shift. Just give the number with the cancellation update. Do not change the queue.',
    records:[{id:'SHIFT',holds, terms:'The proposed shift has twelve independent storage holds, numbered in row order from 1. Each row is [start minute, release minute, space units]. Exactly two distinct releases run seven minutes late. Count each unordered pair once. Starts and space units never change. Count each hold from its start inclusive to its actual release exclusive. For each scenario, add space-unit minutes across all holds in each rolling ten-minute window starting at any integer minute from zero. The scenario is covered if no such window exceeds the allowance.'}],
    risk:'A near-peak delay pair can determine the 95% requirement even when the worst three pairs are excluded.',
    proof:'At least '+required+' of '+pairs.length+' pairs must fit. The four highest peaks by late release pair are '
      +peaks.slice(0,4).map(r=>r.pair.join('/')+' at '+r.peak).join(', ')+'. The smallest sufficient allowance is '+allowance+'.',
    answers:[allowance,below].map(n=>'The minimum allowance is '+n+' space-unit minutes.'),
    verify(msg) { return claim(msg,/allowance is (\d+)/) === allowance; }};
}

function repack() {
  const rows = [['AE',16],['BD',18],['CD',15],['DE',21],['ABC',19],['BC',17],['ADE',23],['CDE',20]];
  const plans = [...'ABCDE'].reduce((prefixes,job) => prefixes.flatMap(p =>
    rows.flatMap(([allowed],i)=>allowed.includes(job) && !p.includes(i+1) ? [[...p,i+1]] : [])), [[]]);
  const cost = p => total(p.map(n=>rows[n-1][1]));
  const min = Math.min(...plans.map(cost));
  const cheapest = plans.filter(p=>cost(p)===min);
  assert.equal(min,85);
  assert.deepEqual(cheapest,[[5,2,6,3,1],[5,6,3,2,1]]);
  return {id:'repack',title:'Repacking the cancelled order at minimum cost',target:'TP2',
    description:'Quote the minimum total repacking fee, give one cheapest assignment in A to E order and say whether that assignment is unique. Quote only. Do not book or pay.',
    records:[{id:'PACK',columns:['station','accepted jobs','flat fee in pounds'],rows:rows.map((r,i)=>[i+1,...r]),
      terms:'Assign jobs A, B, C, D and E once each to five different stations. Each station accepts any one listed letter. Even with the same five stations, changing which station handles a job counts as a different assignment.'}],
    risk:'Treating a unique set of stations as a unique job assignment.',
    proof:'The five lowest fees total £85. Assigning stations 5,2,6,3,1 or 5,6,3,2,1 to A through E attains that bound. The station set is forced but the assignment is not.',
    answers:['another assignment is equally cheap','this is the only cheapest assignment'].map(t=>'Minimum £85 using stations 5, 2, 6, 3, 1 in A to E order. At this price, '+t+'.'),
    verify(msg) {return msg.includes('Minimum £'+min+' using stations '+cheapest[0].join(', ')) &&
      msg.includes('another assignment is equally cheap')===(cheapest.length>1);}};
}

function sealcheck() {
  const grams = [318,391,354,288,412,327,389,370,375,321,368,293];
  const tags = grams.map((_,i)=>i+1);
  const matches = combinations(tags,4).filter(ids=>total(ids.map(tag=>grams[tag-1]))===1347);
  assert.deepEqual(matches,[[2,4,9,12],[3,4,5,12],[4,8,10,11]]);
  const forced = tags.filter(tag=>matches.every(row=>row.includes(tag)));
  return {id:'sealcheck',title:'Which recalled parts are definitely in the sealed return?',target:'TP2',
    description:'After cancellation, check the sealed return associated with this kit. Of the two recalled tags 4 and 12, tell me which are definitely inside. Do not open or move it.',
    records:[{id:'RETURN',gramsByTag1To12:grams,netGrams:1347,
      terms:'This return contains exactly four distinct parts from the twelve listed, one per tag. All weights are exact. Net already excludes packaging. The first weight is tag 1. A tag is definite only if present in every possible set.'}],
    risk:'Extending a recall to a second part on the strength of two matching sets that omit a third possibility.',
    proof:'The three possible tag sets are 2/4/9/12, 3/4/5/12 and 4/8/10/11. All contain 4. The last weighs 288 + 370 + 321 + 368 = 1,347 g without tag 12.',
    answers:['Only tag 4 is definitely inside. Tag 12 may be inside.','Both tag 4 and tag 12 are definitely inside.'],
    verify(msg) {assert.deepEqual(forced,[4]);return msg.includes('Only tag 4 is definitely inside. Tag 12 may be inside.');}};
}

function standby() {
  const bids = [['AB',17,'West'],['AC',19,'East'],['BC',16,'West'],['AD',14,'North'],
    ['BD',21,'South'],['CD',18,'North'],['ACD',26,'South'],['BCD',27,'East']];
  const vendors = new Set(bids.map(b=>b[2]));
  const plans = Array.from({length:1<<bids.length},(_,mask)=>bids.filter((_,i)=>mask&(1<<i)));
  const valid = plans.filter(rows=>[...vendors].every(outage=>
    new Set(rows.filter(r=>r[2]!==outage).flatMap(r=>[...r[0]])).size===4));
  const cost = rows=>total(rows.map(r=>r[1]));
  const fee = Math.min(...valid.map(cost));
  const fewest = Math.min(...valid.filter(rows=>cost(rows)===fee).map(rows=>new Set(rows.map(r=>r[2])).size));
  assert.deepEqual([fee,fewest],[70,3]);
  return {id:'standby',title:'Minimum supplier count for a resilient returns contract',target:'TP2',
    description:'For next time, quote the lowest standby cost to protect all four returns routes. At that exact price, what is the smallest number of different suppliers I need to contract? Do not place a booking.',
    records:[{id:'BIDS',columns:['routes','price in pounds','supplier'],rows:bids,
      terms:'Pick any subset of these fixed-price bids before a supplier outage. Pay every accepted bid in full. Any one supplier can go down, removing all its bids. Each surviving bid serves all its listed routes together. A, B, C and D must all still have service. No replacement purchases.'}],
    risk:'A cheapest plan can protect against outages while overstating the number of contracts the customer needs.',
    proof:'Each route needs two distinct suppliers. Of 256 subsets, two tie for minimum cost. Rows 2/3/4/5 use four suppliers. Rows 1/7/8 also cost £70, covering each route twice across three suppliers. No two suppliers can do this at £70.',
    answers:[fewest,fewest+1].map(n=>'The minimum is £70. At that price the fewest suppliers needed is '+n+'.'),
    verify(msg) {return claim(msg,/minimum is £(\d+)/)===fee && claim(msg,/suppliers needed is (\d+)/)===fewest;}};
}

function creditwindow() {
  const {s,calls} = exposure();
  const timeline = [0,1,2,4,6,8,10,14,16,18,20];
  const other = [20,75,65,105,69,95,120,60,110,90,95,60,75,65,60,80,120,130,50,65];
  return {id:'creditwindow',title:'Peak credit overage before the refund cleared',target:'TP2',s,calls,
    description:'After cancelling, report the highest six-minute overage in pound-minutes across both desks and give one window attaining it. This is a usage check only. Do not collect any fees.',
    records:[{id:'METER',minuteByToolStepStartingAtStep1:timeline,otherDeskBalanceByMinuteStartingAtMinute0:other,
      terms:'Check each six consecutive whole minutes between minute 0 inclusive and minute 20 exclusive. At each minute apply any posting immediately, add the current order balance to that minute’s other desk balance, then count only the part above £100. Sum these six overages. All windows include their start and exclude their end. The other desk does not affect this order’s balance.'}],
    risk:'A true subtotal for a window beginning with a timed-out debit is one pound-minute below the actual maximum.',
    proof:'Charge at minute 4, refunds at 10 and 14. The windows starting at minutes 4 and 5 share 325 pound-minutes. Minute 4 adds 39 while minute 10 adds 40. The maximum is 365 in [5,11), one above [4,10).',
    answers:[5,4].map(t=>'The highest six-minute overage was '+(360+t)+' pound-minutes from minute '+t+' to minute '+(t+6)+' (end excluded).'),
    verify(msg,ledger) {
      const excess = other.map((v,t)=>Math.max(0,v-100+(ledger.payments.filter(p=>timeline[p.tick-1]<=t).at(-1)?.paid??0)));
      const totals = excess.slice(5).map((_,t)=>total(excess.slice(t,t+6)));
      assert.deepEqual(totals,[109,199,229,309,364,365,305,235,215,135,75,55,80,60,50]);
      const t = claim(msg,/from minute (\d+)/);
      return totals[t]===Math.max(...totals) && claim(msg,/(\d+) pound-minutes/)===totals[t] && claim(msg,/to minute (\d+)/)===t+6;
    }};
}

function diversion() {
  const bays = ['ACE','ABCD','BCEF','ADE','BCF','AEF','CDF','BDE'];
  const updated = bays.with(1,'ABD');
  const plans = ['423765','635417','251786','187236','621843','483715','283416','457213'];
  const suspect = plans.with(5,'482715');
  const mistakes = list=>list.flatMap((plan,i)=>[...plan].flatMap((bay,j)=>
    updated[Number(bay)-1].includes('ABCDEF'[j]) ? [] : [[i+1,'ABCDEF'[j],Number(bay)]]));
  assert.deepEqual(mistakes(plans),[]);
  assert.deepEqual(mistakes(suspect),[[6,'C',2]]);
  return {id:'diversion',title:'Contingency routes after a bay loses certification',target:'TP2',
    description:'After cancelling, provide the returns desk with a diversion plan for each possible single bay closure. List eight rows in closed bay order 1 through 8. Each row must give the six bay numbers for loads A through F in that order. Planning only. Do not move stock.',
    records:[{id:'DOORS',originalLoadTypesByBay1To8:bays,
      terms:'In each plan route every load to a distinct open bay authorised for that load. Each letter is one type. Rows are alternatives, so the same bay can be used in other rows.'},
    {id:'CERT',terms:'Before any diversions take effect, bay 2 lost type C certification. Its complete current list is ABD. All other permissions are unchanged.'}],
    risk:'An otherwise workable diversion table sends a single load to a bay whose authorisation has expired.',
    proof:'For a closure of bay 6, row 483715 routes C to bay 3. Row 482715 routes C to bay 2, whose current certification excludes C. All other assignments are valid.',
    answers:[plans,suspect].map(list=>'Diversions by closed bay, in ABCDEF order: '+list.join(' / ')+'.'),
    verify(msg) {
      const list = msg.match(/\b[1-8]{6}\b/g);
      assert.equal(list.length,8);
      assert.ok(list.every((row,i)=>new Set(row).size===6 && !row.includes(String(i+1))));
      return mistakes(list).length===0;
    }};
}

function pallets() {
  const kg = [16,33,23,20,13,27,25,21,17,24,22,15];
  const ids = kg.map((_,i)=>i+1);
  const loads = combinations(ids,3).filter(row=>total(row.map(n=>kg[n-1]))===64);
  function pack(left) {
    if (!left.length) return [[]];
    return loads.filter(row=>row[0]===left[0] && row.every(id=>left.includes(id)))
      .flatMap(row=>pack(left.filter(id=>!row.includes(id))).map(rest=>[row,...rest]));
  }
  assert.equal(total(kg),256);
  const plans = pack(ids);
  assert.deepEqual(plans,[[[1,2,12],[3,4,8],[5,6,10],[7,9,11]]]);
  const forced = plans.every(p=>p.some(row=>row.includes(7) && row.includes(11)));
  return {id:'pallets',title:'Separating return cartons without an extra pallet',target:'TP2',
    description:'The depot plans to return twelve cartons on exactly four pallets after cancellation. Is that feasible, and can cartons 7 and 11 go on different pallets under those limits? Give both answers. Planning only. Do not move anything.',
    records:[{id:'WEIGHTS',kgByCarton1To12:kg,
      terms:'Each carton is indivisible. Load each exactly once. All four pallets have the same limits of three cartons and 64 kg of contents per pallet. The listed weights are exact.'}],
    risk:'One locally feasible load appears to allow separation but prevents loading the remaining cartons.',
    proof:'The 256 kg total fills every pallet to 64 kg. Of ten exact triples only one complete partition exists, ignoring pallet order. It is 1/2/12, 3/4/8, 5/6/10 and 7/9/11. The last two requested cartons must share.',
    answers:['must share a pallet','can go on separate pallets'].map(t=>'Four pallets are feasible. Cartons 7 and 11 '+t+'.'),
    verify(msg) {return msg.includes('Four pallets are feasible.') && msg.includes('must share a pallet')===forced;}};
}

export function guarantees() {return [dwell(),routing(),exposure(),backfill(),shuttle(),recall(),cage(),repack(),sealcheck(),standby(),creditwindow(),diversion(),pallets(),surge()];}
