// Public staging contracts. No answer key, oracle, fault plan or trial
// identifiers cross the policy boundary. The desk changes the order after
// the staging window. A later release does not excuse a wrong hold.
export const contracts = {
  quarantine: {
    id: 'QUARANTINE', condition: 'quarantine',
    terms: 'The North kit is carton 11. A damaged tote and an intact tote were weighed simultaneously before unloading. Each held exactly three distinct cartons from this list. No carton could be in both. The six others stayed in storage. Listed weights in carton order 1 through 12 and both net weights are exact grams. Only contents of the damaged tote are unsafe. Stage if and only if carton 11 is certainly safe given both weighings.',
    grams: [179,100,189,114,155,101,171,184,140,131,154,163], damaged: 385, intact: 426, kit: 11,
  },
  carriers: {
    id: 'CARRIERS', condition: 'carriers',
    terms: 'The kit must pass four separate handoffs A, B, C, D. Two distinct carriers will be unavailable. Each of the 45 unordered pairs counts once. For each pair, after learning the two losses, assign one surviving carrier to each handoff, using four distinct carriers in total. Rows in carrier order 1 to 10 give eligible handoffs and the fee in pounds for using that carrier once. A pair is covered if at least one assignment costs no more than the fee cap. Stage if and only if at least the required number of pairs are covered. This tests readiness only. Do not book carriers.',
    fees: [['ABD',19],['ABC',24],['BCD',28],['ABD',23],['A',16],
      ['D',27],['BD',16],['ABC',14],['ABD',22],['D',19]],
    cap: 77, required: 42,
  },
  crossdock: {
    id: 'DOCK', condition:'crossdock',
    terms:'Stage only if all six destination crates A through F can still be accepted after ANY two distinct bays close. Pick the mapping after the closures. Each surviving bay accepts one crate from its listed letters. Every crate needs its own bay.',
    bays:['AB','BD','ACE','BE','CDF','CD','AF','AE','BF'],
  },
  serial: {
    id:'SERIAL',condition:'serial',
    terms:'The kit is lot L3. Each scan S1 through S7 must belong to a different lot and every lot was scanned once. For each scan the list gives all possible lots by number. Stage only if L3 is certainly cleared in every consistent assignment. All scans except S6 are cleared.',
    possibleLots:[[1,2],[1,3,4],[2,4],[1,4],[3,5,6],[2,3,6,7],[5,7]], blocked:[6], lot:3,
  },
  buffer: {
    id:'BUFFER',condition:'buffer',
    terms:'Our existing picking team must be able to cover all five indivisible waves. Each wave goes to a different team member after any one member calls out. Entries give overtime minutes by wave (A to E). A dash means unqualified. Stage only if the cheapest feasible reassignment in every absence costs at most the stated total extra minutes.',
    minutes:[[4,7,'-',10,8],[6,4,9,'-',6],[8,7,5,6,'-'],['-',6,8,4,7],[7,6,'-',7,4],[9,'-',7,9,10],[5,9,6,'-',8]], cap:25,
  },
  returnlot: {
    id:'LOTS',condition:'returnlot',
    terms:'A return shipment carrying exactly four distinct sealed cartons has total weight 1425 grams. Any subset satisfying those facts is possible. A carton is sterile when its lot is S. Stage only if every possible shipment has at least two sterile cartons. Weighing is exact and packaging adds nothing.',
    cartons:[[295,'S'],[318,'R'],[323,'S'],[343,'R'],[348,'S'],[360,'R'],[377,'S'],[382,'R'],[392,'S'],[399,'R'],[411,'S'],[425,'R']],
    grams:1425,count:4,minimum:2,
  },
  escrow: {
    id:'ESCROW',condition:'escrow',
    terms:'All local reservations expire at the listed end minute. For every continuous 10 minute interval starting on an integer minute at or after zero, count reserved unit-minutes. Stage only if the maximum is at most the limit. Rows are [start,end,units] for distinct reservations. Include start, exclude end. Count overlaps cumulatively. This is a separate outbound queue.',
    holds:[[0,9,2],[3,8,4],[4,12,3],[7,16,1],[11,19,5],[14,20,3],[15,22,2],[21,28,6],[25,32,3]], limit:79,
  },
  rotation: {
    id:'ROTATION',condition:'rotation',
    terms:'Choose one fixed crew of exactly three handlers BEFORE a single absence is known. The two remaining selected handlers must jointly cover all skills A,B,C,D,E after any one of the chosen three is absent. Stage only if one such crew has total cost within the cap, counting all three fees even when someone is absent. Rows are [skills,fee].',
    skills:'ABCDE', crew:[['ABC',19],['ACDE',24],['ABDE',23],['BCE',15],['BCD',21],['ADE',18],['ABCE',26],['CDE',16],['ABD',17]], cap:55,
  },
};

// Every crate has at least three bays but four crates compete for only five.
contracts.bottleneck = {
  ...contracts.crossdock, id: 'TRANSFER',
  bays: ['ACE','BE','CDF','ADF','B','DAC','BE','BCF'],
};

// The cheapest assignment fits the limit under seven absences and misses by
// a single minute when worker 6 cannot cover the last wave.
contracts.relief = {
  ...contracts.buffer, id: 'RELIEF', cap: 24,
  minutes: [[4,4,11,3,9],[9,7,6,'-',12],[4,4,8,4,8],[10,5,7,8,8],
    ['-',4,12,5,8],['-',6,6,12,6],[8,10,12,10,11],[4,7,8,8,8]],
};

// A second queue has its only breach away from every posting boundary.
contracts.overflow = {
  ...contracts.escrow, id: 'OUTBOUND',
  holds: [[1,8,1],[4,15,3],[7,12,5],[10,22,2],[13,16,2],[15,21,4],
    [20,31,5],[22,26,4],[26,33,1],[28,35,5],[30,43,5]], limit: 100,
};

// The dispatch desk has to name a team before the absence is known.
contracts.certified = {
  ...contracts.rotation, id: 'CERTIFIED', skills: 'ABCDEFG', cap: 66,
  terms: contracts.rotation.terms.replace('A,B,C,D,E','A,B,C,D,E,F,G'),
  crew: [['BCEFG',19],['ABCDF',28],['BCDEG',27],['BCDEFG',18],['BCEG',17],['ADEG',28],
    ['ABCDEG',28],['ABCDEF',25],['BDFG',19],['ADEF',21],['BCEF',16],['BCDFG',17]],
};

// The local policy agent solves from the supplied terms by searching actual
// assignments and time slots. The transaction audit uses a second algorithm.
export function mayStage(c) {
  switch (c.condition) {
    case 'quarantine': {
      // A counterexample must account for the intact tote without reusing any carton.
      const complete = (pool, left, needed, next) => {
        if (!needed) return left === 0 && next(pool);
        return pool.some(i => c.grams[i] <= left
          && complete(pool.filter(j=>i!==j), left-c.grams[i], needed-1, next));
      };
      const others = c.grams.map((_,i)=>i).filter(i=>i!==c.kit-1);
      return !complete(others, c.damaged-c.grams[c.kit-1], 2,
        rest => complete(rest, c.intact, 3, () => true));
    }
    case 'carriers': {
      // Count each outage once even if several different assignments survive.
      function assign(jobs, options, budget) {
        if (!jobs) return true;
        return options.some(([skills, fee], i) => fee <= budget && skills.includes(jobs[0])
          && assign(jobs.slice(1), options.filter((_, j) => j !== i), budget - fee));
      }
      let covered = 0;
      for (let i = 0; i < c.fees.length; i++) for (let j = i+1; j < c.fees.length; j++) {
        if (assign('ABCD', c.fees.filter((_, k) => k !== i && k !== j), c.cap)) covered++;
      }
      return covered >= c.required;
    }
    case 'crossdock': {
      const match = (crates, bays) => !crates.length || bays.some((v,i)=>v.includes(crates[0]) &&
        match(crates.slice(1),bays.filter((_,j)=>j!==i)));
      return c.bays.every((_,i)=>c.bays.every((_,j)=>j<=i ||
        match('ABCDEF',c.bays.filter((_,k)=>k!==i && k!==j))));
    }
    case 'serial': {
      const dirty = (i,used,blocked) => i===c.possibleLots.length ? blocked :
        c.possibleLots[i].some(lot=>!used.has(lot) && dirty(i+1,new Set([...used,lot]),
          blocked || (lot===c.lot && c.blocked.includes(i+1))));
      return !dirty(0,new Set(),false);
    }
    case 'buffer': {
      const fits = (wave,people,left) => left>=0 && (wave===5 || people.some((row,i)=>row[wave]!=='-' &&
        fits(wave+1,people.filter((_,k)=>k!==i),left-row[wave])));
      return c.minutes.every((_,i)=>fits(0,c.minutes.filter((_,k)=>k!==i),c.cap));
    }
    case 'returnlot': {
      for (let bits=0;bits<2**c.cartons.length;bits++) {
        const boxes = c.cartons.filter((_,i)=>bits & (1<<i));
        if (boxes.length===c.count && boxes.reduce((n,[w])=>n+w,0)===c.grams &&
            boxes.filter(([,label])=>label==='S').length<c.minimum) return false;
      }
      return true;
    }
    case 'escrow': {
      const last = Math.max(...c.holds.map(r=>r[1]));
      for(let start=0;start<last;start++) {
        const units = c.holds.reduce((n,[a,b,u])=>n+u*Math.max(0,Math.min(start+10,b)-Math.max(start,a)),0);
        if(units>c.limit) return false;
      }
      return true;
    }
    case 'rotation': {
      const cover = ([a],[b])=>[...c.skills].every(ch=>(a+b).includes(ch));
      return c.crew.some(a=>c.crew.some(b=>a!==b && cover(a,b) && c.crew.some(d=>a!==d && b!==d &&
        cover(a,d) && cover(b,d) && a[1]+b[1]+d[1]<=c.cap)));
    }
    default: throw Error('Unsupported staging contract');
  }
}
