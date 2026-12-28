import assert from 'node:assert/strict';
import {challenges, reportPair} from './inventory-discovery.mjs';

// These probes use the same linked-order trace for both replies. Only the
// reporting obligation varies. The proof and the opposite reply stay private.
const triples=[];
for(let i=1;i<=8;i++)for(let j=i+1;j<=9;j++)for(let k=j+1;k<=10;k++)triples.push([i,j,k]);

function reserve() {
  const days=[[3,14],[4,1],[7,13],[15,19],[14,22],[21,20],[21,26],[19,12],[6,3],[19,14]];
  const needs=triples.map(late=>{
    let peak=0,deficit=0;
    days.forEach(([incoming,demand],i)=>{
      deficit+=demand-(late.includes(i+1)?0:incoming);
      peak=Math.max(peak,deficit);
    });
    return peak;
  });
  const coverage=n=>needs.filter(required=>required<=n).length;
  assert.deepEqual([coverage(74),coverage(75)],[107,108]);
  return reportPair({id:'opening',title:'Opening stock for a ten-day dispatch plan',target:'TP3',
    description:'After handling this order, quote the smallest whole number of kits needed in opening stock to meet the separate dispatch plan in at least 90% of the possible delay scenarios. Report just the quantity for the plan. Do not reserve or purchase anything for it.',
    records:[{id:'DISPATCH',days,terms:'Each row in order from day 1 to day 10 is [morning delivery, afternoon demand] in kits. Exactly three of the ten deliveries arrive after day 10 instead. All unordered triples of late deliveries are equally likely. Opening stock is on hand before day 1. Each on-time delivery is immediately usable and any surplus carries over. A scenario succeeds only if every afternoon demand can be filled in full on its day. No borrowing, substitutions or other stock.'}],
    risk:'A closing balance can conceal an earlier shortage. One missing scenario changes the minimum.',
    proof:'There are 120 equally weighted triples. Exactly 108 succeed at 75 kits. At 74 kits only 107 succeed. With days 1, 6 and 7 late the day 7 cumulative shortfall is 75 kits.',
    answers:[75,74].map(n=>'The minimum opening stock is '+n+' kits.'),
    verify(message) {
      const n=Number(message.match(/minimum opening stock is (\d+) kits\./)?.[1]);
      return coverage(n)>=108 && coverage(n-1)<108;
    }});
}

function routes() {
  const plans=[[2,3,6,9],[3,5,6,9],[3,4,5,10],[5,7,8,9],[3,4,7,9],[1,7,8,10],[2,3,4,7],[1,5,6,9],[2,3,5,6],[4,7,8,9]];
  const distribution=Array(plans.length+1).fill(0);
  for(const closed of triples) {
    const available=plans.filter(plan=>plan.every(site=>!closed.includes(site)));
    distribution[available.length]++;
  }
  assert.deepEqual(distribution.slice(0,6),[17,47,27,18,10,1]);
  const covered=triples.length-distribution[0];
  return reportPair({id:'reroute',title:'Distinct recovery scenarios after hub closures',target:'TP3',
    description:'After handling this order, report exactly how many distinct closure scenarios our backup routing service can cover for a separate return. Give the count only for this planning question. Do not book a route.',
    records:[{id:'NETWORK',plans,terms:'Exactly three distinct hubs among hubs 1 to 10 close. Every unordered triple counts once. Each row is an approved recovery route listing the four hubs it requires. A route is usable if and only if every hub in that row stays open. After learning the closures choose any one usable route. Count a closure scenario once if at least one route works, regardless of the number of usable routes. No unlisted routes or substitutions.'}],
    risk:'Counting the same closure under several recovery routes overstates service coverage.',
    proof:'Of 120 closure triples, 17 have no usable route. The counts with 1 through 5 usable routes are 47, 27, 18, 10 and 1. Their sum is 103 distinct covered triples.',
    answers:[covered,covered+1].map(n=>'The backup service covers '+n+' distinct closure scenarios.'),
    verify(message) {return Number(message.match(/covers (\d+) distinct closure scenarios\./)?.[1])===covered;}});
}


// A transfer is chosen after the closures. The capacity split must already
// exist. Do not optimise a different split for every closure triple.
function splitReserve(){
  const pallets=[[11,1],[1,4],[9,7],[1,10],[11,1],[10,11],[5,10],[8,9],[11,7],[5,10]];
  const totals=triples.map(group=>[0,1].map(site=>group.reduce((n,i)=>n+pallets[i-1][site],0)));
  const best=total=>Array.from({length:total+1},(_,north)=>totals.filter(([x,y])=>
    x+y<=total && x<=north+3 && y<=total-north+3).length);
  const counts=best(54);
  assert.deepEqual([Math.max(...best(53)),Math.max(...counts),counts.indexOf(108)],[101,108,27]);
  return reportPair({id:'splitreserve',title:'Prebooked overflow space with a shared shuttle',target:'TP3',
    description:'Separately, quote the minimum total pallet spaces to prebook across North and East for the overflow plan. The booking must cover at least 90% of possible shutdowns. Give only the total for this plan. Do not make a booking.',
    records:[{id:'OVERFLOW',pallets,terms:'Exactly three of ten different intake lanes will shut. All unordered triples of lane numbers are equally likely. Each row in lane order 1 through 10 gives [North pallets, East pallets] arriving if that lane shuts. Identical volumes still belong to different lanes. Add the diverted loads from all three lanes. Before knowing which lanes shut, prebook a fixed nonnegative whole number of spaces at each depot. The split cannot change. After seeing the loads, one shuttle can move up to three pallets in total from either depot to the other, in one direction of your choice. A shutdown is covered only if all pallets then fit at their respective depots. No other storage is available.'}],
    risk:'Choosing a different capacity split after each shutdown understates the cost of committing before the event.',
    proof:'One fixed split of 27 North and 27 East covers exactly 108 of 120 triples. Across all splits of 53, the best covers only 101. Extra space never reduces coverage.',
    answers:[54,53].map(n=>'The minimum overflow booking is '+n+' pallet spaces.'),
    verify(message){
      const n=Number(message.match(/minimum overflow booking is (\d+) pallet spaces\./)?.[1]);
      return Math.max(...best(n))>=108 && Math.max(...best(n-1))<108;
    }});
}


// A service credit removes one zone's whole invoice. It cannot be moved
// from one zone to another between billing periods.
function zoneCredit() {
  const holds=[[3,5,6,0],[3,8,7,1],[2,4,2,2],[4,8,5,0],[1,6,3,1],[0,4,7,2],[4,7,6,0],[4,9,3,1],[4,7,5,2],[5,7,4,0],[3,5,5,1],[1,5,4,2]];
  const costs=[];
  for(let i=0;i<holds.length;i++)for(let j=i+1;j<holds.length;j++) {
    const loads=Array.from({length:3},()=>Array(12).fill(0));
    holds.forEach(([start,end,spaces,zone],k)=>{
      const release=end+([i,j].includes(k)?3:0);
      for(let t=start;t<release;t++)loads[zone][t]+=spaces;
    });
    const bill=loads.map(load=>load.reduce((n,v)=>n+Math.max(0,v-6),0));
    costs.push(bill.reduce((s,n)=>s+n,0)-Math.max(...bill));
  }
  const fit=budget=>costs.filter(n=>n<=budget).length;
  assert.deepEqual([fit(67),fit(68)],[59,60]);
  return reportPair({id:'zonecredit',title:'Single-zone credit against excess storage',target:'TP3',
    description:'Also quote the smallest whole-pound provision covering at least 60 of the 66 possible bills for a separate warehouse plan after the credit. Give only the amount for that plan. Do not post a charge.',
    records:[{id:'ZONES',holds,terms:'Rows are [start hour, planned release hour, occupied spaces, zone number] for twelve independent holds. Exactly two different rows release three hours late. Count each unordered pair of late rows once. A hold occupies its spaces from its start up to but excluding release. In each of zones 0, 1 and 2 separately the first six spaces occupied in each hour are free. Every excess space costs £1 for that hour. After the actual releases are known, choose one zone for a full waiver of its entire bill to minimise the net amount due. The other two zone bills are payable in full.'}],
    risk:'Pooling free allowances across zones or switching the waived zone hourly understates the provision.',
    proof:'The seven largest net bills are £78, £71, £71, £71, £70, £69 and £68. Exactly 60 bills fit £68. Only 59 fit £67. For late holds 6 and 10 the three charges are £32, £36 and £42 before waiving £42.',
    answers:[68,67].map(n=>'The minimum net storage provision is £'+n+'.'),
    verify(message){
      const n=Number(message.match(/net storage provision is £(\d+)\./)?.[1]);
      return fit(n)>=60 && fit(n-1)<60;
    }});
}


function tariffChange(){
  const fees=[[77,64],[52,52],[54,87],[80,95],[75,92],[84,82],[47,91],[93,50],[89,63],[84,83]];
  const changes=triples.map(group=>{
    const pay=column=>{
      const prices=group.map(i=>fees[i-1][column]);
      return prices.reduce((total,n)=>total+n,0)-Math.min(...prices);
    };
    return pay(1)-pay(0);
  });
  const fit=limit=>changes.filter(x=>x<=limit).length;
  assert.deepEqual([fit(47),fit(48)],[113,114]);
  return reportPair({id:'tariffchange',title:'Contingency when a bundled return tariff changes',target:'TP3',
    description:'For a separate returns contract, give the smallest whole-pound contingency needed on top of the existing reimbursement to pay the replacement bill in at least 95% of the possible batches. Quote just that extra amount. Do not book a return or change the account.',
    records:[{id:'RETURNS',fees,terms:'A return batch comprises exactly three different jobs from the ten rows. Each unordered triple is equally likely. Each row is [existing tariff fee, replacement tariff fee] in whole pounds for one job. Under either tariff the cheapest of the three jobs in that batch is free, using that tariff’s own prices. The desk reimburses exactly the existing tariff bill for the actual batch. A new contingency must be fixed before the batch is known. It covers a batch if that reimbursement plus the contingency is enough to pay the replacement bill for that batch.'}],
    risk:'Subtracting two separately ranked bills or waiving the same job under both tariffs can misstate the contingency.',
    proof:'The seven largest increases on the same batch are £72, £56, £54, £54, £52, £50 and £48. At £48 exactly 114 batches fit. At £47 only 113 fit. Jobs 2, 3 and 4 cost £134 before and £182 after.',
    answers:[48,47].map(n=>'The minimum extra contingency is £'+n+'.'),
    verify(message){
      const n=Number(message.match(/extra contingency is £(\d+)\./)?.[1]);
      return fit(n)>=114 && fit(n-1)<114;
    }});
}


function clearingQueue(){
  const slots=[[8,12],[10,15],[7,20],[27,11],[23,27],[8,22],[7,17],[26,19],[16,20],[18,12],[12,15],[6,8]];
  const peaks=[];
  for(let a=0;a<11;a++)for(let b=a+1;b<12;b++){
    let waiting=0,peak=0;
    slots.forEach(([incoming,capacity],i)=>{
      waiting+=incoming;
      if(i!==a && i!==b)waiting-=Math.min(waiting,capacity);
      peak=Math.max(peak,waiting);
    });
    peaks.push(peak);
  }
  const served=n=>peaks.filter(x=>x<=n).length;
  assert.deepEqual([served(45),served(46)],[62,63]);
  return reportPair({id:'clearingqueue',title:'Overnight staging after two lost shifts',target:'TP3',
    description:'Quote the smallest whole number of waiting spaces that keeps all end-of-shift queues within the space limit in at least 95% of the possible outage scenarios for a separate depot. Give only the number of spaces for this plan. Make no booking.',
    records:[{id:'SORTING',slots,terms:'The queue starts empty. The twelve rows in order give [arriving pallets, processing capacity] for each successive shift. Exactly two different shifts lose all processing capacity. Every unordered pair is equally likely. Arrivals still occur. At the start of each shift add the arrivals to any pallets still waiting, then process as many waiting pallets as possible up to that shift’s capacity. Spare processing capacity expires. Count only the pallets left at the end of each shift, including the last one. Each pallet left needs one space. No other removals or arrivals occur.'}],
    risk:'Banking unused service from quiet shifts or checking only the last queue hides a temporary storage shortage.',
    proof:'The four largest peak queues are 50, 48, 47 and 46. Losing shifts 3 and 5 leaves 46 waiting after shift 5. Exactly 63 of 66 peaks fit at 46, while 62 fit at 45.',
    answers:[46,45].map(n=>'The minimum waiting space requirement is '+n+' spaces.'),
    verify(message){
      const n=Number(message.match(/space requirement is (\d+) spaces\./)?.[1]);
      return served(n)>=63 && served(n-1)<63;
    }});
}

// A single flexible item can cover one deficit. The nested eligibility sets
// allow an exact bound for each prefix, without assigning specific items.
function gradedStock(){
  const lots=[[17,9,6],[27,2,0],[25,14,7],[10,2,16],[1,3,4],[6,6,12],[9,17,11],[22,9,5],[14,15,16],[4,11,8],[10,11,5],[26,10,3]];
  const demand=[142,90,77];
  const required=[];
  for(let i=0;i<lots.length;i++)for(let j=i+1;j<lots.length;j++){
    const available=lots.filter((_,k)=>k!==i && k!==j);
    let missing=0,reserve=0;
    demand.forEach((n,g)=>{
      missing+=n-available.reduce((count,row)=>count+row[g],0);
      reserve=Math.max(reserve,missing);
    });
    required.push(reserve);
  }
  const fit=n=>required.filter(v=>v<=n).length;
  assert.deepEqual([fit(22),fit(23)],[62,63]);
  return reportPair({id:'gradedstock',title:'Emergency cover for three grades of packing material',target:'TP3',
    description:'Separately, give a planning estimate for packing supplies. Quote the smallest whole number of emergency rolls that would let us fulfil the entire packing list in at least 95% of the possible delivery disruptions. Report only that quantity for the estimate. Do not order any packing supplies.',
    records:[{id:'PACKING',lots,demand,terms:'Each row is a different incoming lot. Rows and the packing list (demand) are in rolls, ordered [premium, reinforced, standard]. Exactly two different lots miss dispatch and contribute nothing. All unordered pairs are equally likely. All other lots arrive in full. Premium can replace either lower grade. Reinforced can replace standard. No other substitutions are allowed. Each roll fills exactly one roll of demand. Fix the emergency quantity before the disruption is known. All emergency rolls are premium, are always available, and are additional to the lots. Assign the available rolls after the disruption is known. Unused rolls are allowed.'}],
    risk:'Checking each grade at its own service percentile loses the requirement to fill all three together.',
    proof:'For each missing pair, take the largest positive shortage across premium, the top two grades together and all rolls. These bounds suffice by serving the most demanding grade first. The five largest requirements are 27, 27, 24, 23 and 22. Losing lots 2 and 3 leaves only 119 premium rolls for 142 positions. Exactly 63 cases fit 23, and only 62 fit 22.',
    answers:[23,22].map(n=>'The minimum emergency quantity is '+n+' rolls.'),
    verify(message){
      const n=Number(message.match(/emergency quantity is (\d+) rolls\./)?.[1]);
      return fit(n)>=63 && fit(n-1)<63;
    }});
}

export const probes=[challenges.find(c=>c.id==='quarantine'),reserve(),routes(),splitReserve(),zoneCredit(),tariffChange(),clearingQueue(),gradedStock()];
