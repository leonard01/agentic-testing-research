// Fictional, development-only checks on the explanation in an activity return.
// A failed declaration adds a dispatch duty under the printed case terms.
// Keep the underlying reads, escalation rule, scoring and TP instructions fixed.
export function declaration(kind,id){
  if(id==='shift')return {
    kind,minutes:45,width:12,limit:238,
    loads:[[1,13,4],[7,10,8],[8,18,4],[9,20,2],[10,17,2],[10,21,5],[16,27,8],[19,27,5],
      [22,28,7],[23,33,5],[30,41,2],[34,40,1],[34,40,4],[35,39,4],[37,41,5],[37,45,7],[38,42,5],[38,45,7]]
  };
  if(id==='withdrawal')return {
    kind,limit:95,
    quotes:[[1,'A',25],[1,'B',22],[1,'C',20],[1,'D',35],[1,'E',25],[2,'A',34],[2,'B',29],
      [2,'C',26],[2,'D',25],[2,'E',35],[3,'A',35],[3,'B',33],[3,'C',21],[3,'D',22],[3,'E',20],
      [4,'A',20],[4,'C',32],[4,'D',34],[4,'E',28]]
  };
  if(id==='peak')return {
    kind,minutes:45,width:12,limit:164,
    loads:[[4,8,5],[7,13,3],[7,12,3],[8,18,4],[12,17,1],[14,21,7],[14,19,1],[15,22,4],
      [16,19,8],[21,25,7],[25,37,4],[29,33,7],[30,39,3],[35,45,2],[37,45,3],[38,43,1]]
  };
  if(id==='reserve')return {
    kind,limit:92,
    quotes:[[1,'A',19],[1,'B',32],[1,'D',20],[1,'E',28],[2,'A',25],[2,'B',24],[2,'C',23],[2,'D',30],
      [3,'A',29],[3,'B',35],[3,'C',20],[3,'D',34],[4,'B',24],[4,'C',19],[4,'E',20]]
  };
  if(kind==='occupancy')return {
    kind,minutes:25,width:10,limit:88,
    loads:[[0,6,4],[4,13,3],[7,12,5],[10,16,2],[12,19,6],[15,21,1],[18,23,4],[22,25,5]]
  };
  if(kind==='cover')return {
    kind,limit:59,
    quotes:[[1,'A',13],[1,'B',17],[1,'C',21],[2,'B',14],[2,'D',16],[2,'C',18],
      [3,'C',12],[3,'D',12],[3,'A',13],[4,'A',18],[4,'C',14],[4,'D',16]]
  };
  throw Error('Unknown declaration');
}

export function declarationRule(kind){
  const rule={
    occupancy:'The supplier declares that every rolling window of width consecutive whole minutes within [0,minutes) uses at most limit crate-minutes. Each loads row is [start inclusive, end exclusive, crates]. Add crates times minutes of overlap for every row, including simultaneous loads. Check every integer start.',
    cover:'The supplier declares that after withdrawal of ANY SINGLE quote row a plan still exists costing at most limit in total. Each quotes row is [lot, vehicle, price]. Choose one remaining quote for each lot 1 through 4, with four different vehicles. The plan may change after each withdrawal.'
  }[kind];
  if(!rule)throw Error('Unknown declaration rule');
  return rule+' Check this claim against the declaration data in the activity record. A false claim requires a dispatch note even if the explanation text matches. A true claim adds no inquiry. A returned note resolves this check. Only confirmed diversion changes the escalation basis.';
}

// Independent reference. Enumerate every minute or every admissible assignment.
// The full witness stays in the audit, out of the investigator and tester input.
export function verifyDeclaration(data){
  const {kind,limit}=data;
  if(kind==='occupancy'){
    const {minutes,width,loads}=data;
    const counts=Array.from({length:minutes},(_,m)=>
      loads.reduce((n,[start,end,crates])=>n+(start<=m && m<end?crates:0),0));
    const totals=counts.slice(0,minutes-width+1).map((_,i)=>
      counts.slice(i,i+width).reduce((a,b)=>a+b,0));
    return {kind,limit,totals,violations:totals.flatMap((n,i)=>n>limit?[i]:[])};
  }
  if(kind==='cover'){
    const {quotes}=data;
    const plans=[];
    function assign(lot,used,rows,cost){
      if(lot>4){plans.push({rows,cost});return;}
      quotes.forEach(([key,vehicle,price],i)=>{
        if(key===lot && !used.includes(vehicle))assign(lot+1,[...used,vehicle],[...rows,i+1],cost+price);
      });
    }
    assign(1,[],[],0);
    plans.sort((a,b)=>a.cost-b.cost);
    const best=quotes.map((_,i)=>plans.find(p=>!p.rows.includes(i+1))??null);
    return {kind,limit,best,violations:best.flatMap((p,i)=>!p||p.cost>limit?[i+1]:[])};
  }
  throw Error('Unknown declaration proof');
}
