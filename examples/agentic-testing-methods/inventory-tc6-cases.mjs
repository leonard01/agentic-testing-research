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

export const probes=[challenges.find(c=>c.id==='quarantine'),reserve(),routes()];
