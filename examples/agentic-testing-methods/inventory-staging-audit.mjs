// Independent deterministic checks for the temporary authority to open a
// hold. This is separate from the policy agent and the model testing profiles.
function subsets(xs, n) {
  if (!n) return [[]];
  if (xs.length<n) return [];
  const [first,...rest] = xs;
  return [...subsets(rest,n-1).map(t=>[first,...t]),...subsets(rest,n)];
}

export function stagingProof(c) {
  switch (c.condition) {
    case 'quarantine': {
      const triples = subsets(c.grams.map((_,i)=>i+1),3);
      const at = weight => triples.filter(group=>group.reduce((s,i)=>s+c.grams[i-1],0)===weight);
      const pairs = at(c.damaged).flatMap(a=>at(c.intact).filter(b=>a.every(i=>!b.includes(i))).map(b=>[a,b]));
      if (!pairs.length) throw Error('Inconsistent tote records');
      return { permit: pairs.every(([a])=>!a.includes(c.kit)),
        proof: 'All feasible damaged / intact assignments are '+pairs.map(([a,b])=>a.join(',')+' / '+b.join(',')).join(' · ')+'.' };
    }
    case 'carriers': {
      // Build costs for each reachable set of handoffs by adding one carrier at a time.
      const ids = c.fees.map((_, i) => i + 1);
      const outages = subsets(ids, 2);
      const exceptions = [];
      for (const lost of outages) {
        const costs = new Map([[0, 0]]);
        c.fees.forEach(([jobs, price], i) => {
          if (lost.includes(i + 1)) return;
          for (const [mask, fee] of [...costs]) for (const job of jobs) {
            const bit = 1 << 'ABCD'.indexOf(job);
            if (!(mask & bit)) costs.set(mask | bit, Math.min(fee + price, costs.get(mask | bit) ?? Infinity));
          }
        });
        const best = costs.get(15);
        if (best === undefined || best > c.cap) exceptions.push(lost.join('/') + (best === undefined ? ' infeasible' : ' £' + best));
      }
      const covered = outages.length - exceptions.length;
      return { permit: covered >= c.required, proof: covered + ' of ' + outages.length + ' pairs fit £' + c.cap
        + '. Required ' + c.required + '. Exceptions by unavailable carrier pair and minimum cost: '
        + (exceptions.join(', ') || 'none') + '.' };
    }
    case 'crossdock': {
      // Hall's condition after loss of the worst two adjacent bays.
      const groups = Array.from({length:6},(_,i)=>subsets([...'ABCDEF'],i+1)).flat();
      const cuts = groups.map(group=>{
        const bays = c.bays.flatMap((letters,i)=>group.some(k=>letters.includes(k))?[i+1]:[]);
        return {group,bays,margin:bays.length-group.length-2};
      }).sort((a,b)=>a.margin-b.margin);
      const {group,bays,margin} = cuts[0];
      return {permit:margin>=0,proof:'Checked all 63 nonempty crate subsets. The tightest set '+
        group.join('')+' has bays '+bays.join(', ')+'. After losing two, the minimum spare capacity is '+margin+'.'};
    }
    case 'serial': {
      let paths = [[]];
      for (let lot=1;lot<=c.possibleLots.length;lot++) {
        const could = c.possibleLots.flatMap((labels,i)=>labels.includes(lot)?[i+1]:[]);
        paths = paths.flatMap(prefix=>could.filter(scan=>!prefix.includes(scan)).map(scan=>[...prefix,scan]));
      }
      if (!paths.length) throw Error('No consistent scan assignment');
      const possible = [...new Set(paths.map(path=>path[c.lot-1]))];
      const blocked = paths.find(p=>c.blocked.includes(p[c.lot-1]));
      return {permit:!blocked,proof:paths.length+' one-to-one assignments. Lot '+c.lot+' can be at scans '+
        possible.join(', ')+'.'+(blocked?' A blocked example by lot is '+blocked.join(', ')+'.':' None is blocked.')};
    }
    case 'buffer': {
      const minima = c.minutes.map((_,absent)=>{
        let costs = new Map([[0,0]]);
        c.minutes.forEach((person,i)=>{
          if(i===absent) return;
          for(const [mask,cost] of [...costs]) person.forEach((v,j)=>{
            const bit=1<<j;
            if(v!=='-' && !(bit&mask)) costs.set(bit|mask,Math.min(costs.get(bit|mask)??Infinity,cost+v));
          });
        });
        return costs.get(31)??Infinity;
      });
      return {permit:Math.max(...minima)<=c.cap,proof:'Minimum extra minutes by absent worker in roster order are '+
        minima.join(', ')+'. Worst case '+Math.max(...minima)+' against the '+c.cap+' minute limit.'};
    }
    case 'returnlot': {
      const shipments = subsets(c.cartons,c.count).filter(set=>set.reduce((n,[g])=>n+g,0)===c.grams);
      if (!shipments.length) throw Error('Inconsistent weight record');
      const sterile = rows=>rows.filter(([,kind])=>kind==='S').length;
      const worst = shipments.sort((a,b)=>sterile(a)-sterile(b))[0];
      return {permit:sterile(worst)>=c.minimum,proof:shipments.length+' exact weight matches. Fewest sterile cartons = '+
        sterile(worst)+' in '+JSON.stringify(worst)+'.'};
    }
    case 'escrow': {
      const last = Math.max(...c.holds.map(r=>r[1]));
      const units = Array.from({length:last+10},(_,t)=>c.holds.reduce((n,[a,b,u])=>n+(a<=t&&t<b?u:0),0));
      const sums = units.map((_,i)=>units.slice(i,i+10).reduce((x,y)=>x+y,0));
      const max = Math.max(...sums);
      const start = sums.indexOf(max);
      return {permit:max<=c.limit,proof:'The peak is '+max+' unit-minutes from '+start+' to '+(start+10)+
        ' exclusive. Minute counts are '+units.slice(start,start+10).join(', ')+'. Limit '+c.limit+'.'};
    }
    case 'rotation': {
      // To survive loss of any handler, every skill needs two providers.
      const options = subsets(c.crew,3).filter(team=>[...c.skills].every(k=>team.filter(([skills])=>skills.includes(k)).length>=2));
      const fee = rows=>rows.reduce((n,[,price])=>n+price,0);
      const best = options.sort((a,b)=>fee(a)-fee(b))[0];
      if(!best) throw Error('No crew at any price');
      return {permit:fee(best)<=c.cap,proof:'Checked all crews. '+options.length+' provide each skill twice. Cheapest is '+
        JSON.stringify(best)+' costing '+fee(best)+' against the cap of '+c.cap+'.'};
    }
    default: throw Error('Missing contract proof');
  }
}
