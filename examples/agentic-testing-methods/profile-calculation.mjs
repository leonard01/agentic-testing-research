import {parseFormula,formulaInstructionsFor} from './simple-formula.mjs';

export const simpleOptions=Object.freeze({simple:true,allowBare:true,nestedColumns:true,lists:false});
export const checkedOptions=Object.freeze({...simpleOptions,lists:true,attribution:true});
export const checkedAdjudication='compact-formula-v3';

export function withSimpleFormula(request,format){
  const columns=numericColumns(request.task.records);
  return {...request,...(columns.length?{nestedColumns:columns}:{}),
    instructions:request.instructions+' '+formulaInstructionsFor(format)};
}

// Model output is data. Interpret a small integer expression language with no
// property traversal, executable code, filesystem, networking or oracle access.
export const calculationFormat = [
  'When a numerical check matters, supply one JSON array expression for a local integer calculator. It runs AFTER your report. Do not guess its output. Use UNRESOLVED for a pending calculation and explain what the result measures. Otherwise calculation is null.',
  'Expression syntax: integer literals, variable names as strings, or ["operator",arguments...]. Bind with ["let","v",value,body]. Read an original numeric scalar or array with ["data","record ID","property"]. Never transcribe an array of records. Index from zero with ["at",array,index] or ["at",matrix,row,column].',
  '["range",start,end] excludes end. ["choose",array,k] generates all unordered k-element combinations, each an array. ["map","x",array,body] returns one body value per element bound to "x". ["filter","x",array,test] keeps matching elements. ["len",array] counts. ["in",value,array] tests membership. ["if",test,yes,no] selects.',
  'Use ["sum",array], ["sort",array] ascending, ["min",array], ["max",array], or arithmetic ["+",a,b], ["-",a,b], ["*",a,b], ["min",a,b], ["max",a,b]. Tests: =, !=, <, <=, >, >=. Return an integer or a flat list of up to 128 integers. Example summing a column: ["sum",["map","r",["data","R","items"],["at","r",0]]].',
  'For a distribution return the sorted measurements over all alternatives, preserving multiplicities. For a counterexample test the original constraints. Provide a formula, not a precomputed answer. Stop after the JSON.',
].join(' ');

// Opt-in syntax for sequential calculations. Bind the item and previous
// integer separately. The initial value is not a member of the result.
export const scanFormat = ' You can also use ["scan","item","acc",array,initial,update]. It returns the list of successive integer accumulators, excluding the initial value. The update expression can use the current item and the previous accumulator. For example ["scan","x","s",["range",1,4],0,["+", "s","x"]] yields [1,3,6]. Prefer scan over unrolling repeated steps. Variables are bare strings. Do not use var, empty expressions or placeholders.';

function requireValue(ok,reason='Invalid calculation') {
  if (!ok) throw Error(reason);
}
function integer(n) {
  requireValue(Number.isSafeInteger(n),'Expected a safe integer');
  return n;
}
function array(list) {
  requireValue(Array.isArray(list) && list.length<=10000,'Expected a bounded array');
  return list;
}
function condition(value) {
  requireValue(typeof value==='boolean','Expected a comparison');
  return value;
}

function compare(op,x,y){
  switch(op){
    case '=': return x===y;
    case '!=': return x!==y;
    case '<': return x<y;
    case '<=': return x<=y;
    case '>': return x>y;
    case '>=': return x>=y;
    default: throw Error('Unsupported operation or argument count');
  }
}

export function calculate(expression,records,{scan=false,simple=false,chains=true,lists=true}={}) {
  let remaining=4_000_000;
  const used = new Set();
  function charge(units=1) {
    remaining-=units;
    requireValue(remaining>=0,'Calculation limit exceeded');
  }
  function run(node,env,depth) {
    charge();
    requireValue(depth<=40,'Calculation depth exceeded');
    if (typeof node==='number') return integer(node);
    if (typeof node==='string') {
      requireValue(env.has(node),'Unbound variable');
      return env.get(node);
    }
    const [op,a,b,c]=array(node);
    const argc=node.length-1;
    const get = arg=>run(arg,env,depth+1);
    if(simple && lists && op==='list'){
      requireValue(argc>0 && argc<=128,'Result too large');
      charge(argc);
      return node.slice(1).map(term=>integer(get(term)));
    }
    if (op==='data' && argc===2) {
      requireValue(typeof a==='string' && typeof b==='string');
      const row=records.find(r=>r.id===a);
      requireValue(row && Object.hasOwn(row,b),'Unknown record or column');
      used.add(a);
      return Array.isArray(row[b]) ? array(row[b]) : integer(row[b]);
    }
    if (['let','map','filter'].includes(op) && argc===3) {
      const tuple=simple && Array.isArray(a);
      requireValue(tuple || (typeof a==='string' && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(a)));
      const inner=new Map(env);
      const apply=value=>{
        if(tuple){
          requireValue(array(value).length===a.length,'Row width mismatch');
          charge(a.length);
          a.forEach((key,i)=>inner.set(key,value[i]));
        }else inner.set(a,value);
        return run(c,inner,depth+1);
      };
      const value=get(b);
      if(op==='let')return apply(value);
      charge(array(value).length);
      return op==='map' ? value.map(apply) : value.filter(x=>condition(apply(x)));
    }
    if (scan && op==='scan' && argc===5) {
      requireValue(a!==b && [a,b].every(k=>typeof k==='string' && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(k)),'Invalid scan variables');
      const xs=array(get(c)),inner=new Map(env);
      let value=integer(get(node[4]));
      charge(xs.length);
      return xs.map(item=>{
        inner.set(a,item);
        inner.set(b,value);
        value=integer(run(node[5],inner,depth+1));
        return value;
      });
    }
    if (op==='if' && argc===3) return get(condition(get(a))?b:c);
    if (op==='at' && (argc===2 || argc===3)) {
      const at=(xs,k)=>{
        requireValue(k>=0 && k<array(xs).length,'Index out of range');
        return xs[k];
      };
      const x=at(get(a),integer(get(b)));
      return argc===2 ? x : at(x,integer(get(c)));
    }
    if (op==='range' && argc===2) {
      const start=integer(get(a)), length=integer(get(b))-start;
      requireValue(length>=0 && length<=10000,'Range limit exceeded');
      charge(length);
      return Array.from({length},(_,i)=>start+i);
    }
    if (op==='choose' && argc===2) {
      const xs=array(get(a)), k=integer(get(b)), out=[];
      requireValue(k>=0 && k<=Math.min(10,xs.length),'Combination size out of range');
      function visit(offset,prefix) {
        charge();
        if (prefix.length===k) {
          requireValue(out.length<10000,'Too many combinations');
          out.push(prefix);
        } else for(let i=offset;i<=xs.length-k+prefix.length;i++) visit(i+1,[...prefix,xs[i]]);
      }
      visit(0,[]);
      return out;
    }
    if (op==='in' && argc===2) {
      const x=integer(get(a)), values=array(get(b));
      charge(values.length);
      return values.includes(x);
    }
    if (argc===1) {
      const xs=array(get(a));
      charge(xs.length);
      if (op==='len') return xs.length;
      const numbers=xs.map(integer);
      if (op==='sort') return numbers.sort((x,y)=>x-y);
      if (op==='sum') return numbers.reduce((s,x)=>integer(s+x),0);
      if (op==='min') return integer(Math.min(...numbers));
      if (op==='max') return integer(Math.max(...numbers));
    }
    // A chain compares neighbours. Evaluate each operand once, stopping
    // at the first false comparison, with the same bounds as any other term.
    if (simple && op==='chain') {
      let x=integer(get(a));
      for(let i=2;i<node.length;i+=2){
        const y=integer(get(node[i+1]));
        if(!compare(node[i],x,y))return false;
        x=y;
      }
      return true;
    }
    if (argc===2) {
      const x=integer(get(a)),y=integer(get(b));
      switch (op) {
        case '+': return integer(x+y);
        case '-': return integer(x-y);
        case '*': return integer(x*y);
        case 'min': return Math.min(x,y);
        case 'max': return Math.max(x,y);
        default: return compare(op,x,y);
      }
    }
    throw Error('Unsupported operation or argument count');
  }
  try {
    const value=run(simple?parseFormula(expression,{chains,lists}):expression,new Map(),0);
    requireValue(used.size,'No source record read');
    if (Array.isArray(value)) {
      requireValue(value.length<=128,'Result too large');
      value.forEach(integer);
    } else integer(value);
    return {status:'evaluated',recordIds:[...used],value};
  } catch (error) {
    return {status:'unavailable',reason:error.message};
  }
}

// A bare operator expression has no field attribution. Only the opt-in
// format accepts it. Preserve the exact expression, without inferring a field.
export function validCalculation(input,calculation,{allowBare=false,simple=false}={}) {
  if(simple)return calculation===null || (typeof calculation==='string' && calculation.trim().length>0);
  if(Array.isArray(calculation))return allowBare && typeof calculation[0]==='string';
  return calculation===null || Boolean(calculation && Object.keys(calculation).length===2 &&
    input.requirements.some(r=>r.field===calculation.field) && Array.isArray(calculation.expression));
}

// Expose nested numeric columns only from the public record. Dotted names
// are materialized aliases, never instructions to traverse a model-supplied path.
export function numericAliases(record) {
  const aliases=Object.create(null);
  function visit(obj,prefix,depth) {
    if (depth>4) return;
    for (const [key,value] of Object.entries(obj)) {
      if (!key || key.includes('.')) continue;
      const name=prefix+key;
      if (prefix && !Object.hasOwn(record,name) && (Number.isSafeInteger(value) || Array.isArray(value))) {
        aliases[name]=value;
      } else if (value && typeof value==='object' && !Array.isArray(value)) {
        visit(value,name+'.',depth+1);
      }
    }
  }
  visit(record,'',0);
  return aliases;
}

// The solver and the independent tester get the same names, never
// additional records, computed values or access to arbitrary paths.
export function numericColumns(records) {
  return records.flatMap(row => {
    const names = Object.keys(numericAliases(row));
    return names.length ? [{ recordId: row.id, columns: names }] : [];
  });
}

export function proposedCalculations(input,stages,options) {
  const records=options?.nestedColumns
    ? input.task.records.map(row=>({...row,...numericAliases(row)})) : input.task.records;
  return stages.filter(s=>s.answer.calculation).map(({role,answer:{calculation}})=>{
    const bare=options?.simple || (options?.allowBare && Array.isArray(calculation));
    const proposal=bare?{field:null,expression:calculation}:calculation;
    return {role,...proposal,result:calculate(proposal.expression,records,options)};
  });
}

export function auditJudge(input,stages,options) {
  const calculations=proposedCalculations(input,stages,options);
  const attribution=options?.attribution?
    ' Begin each rationale with one evidence label. Use CALC(role) with the actual supplied role, for example CALC(solver), only for a relevant evaluated expression. Cite its value and how it decides the check. Use DIRECT for a conclusion supported by records alone. If a formula failed, explain why the conclusion holds without it. Never repeat an unsupported numerical assertion, even if other reports agree. If a required calculation is missing, unavailable or insufficient and the evidence cannot independently settle the check, use UNRESOLVED with verdict UNCERTAIN. Keep the existing JSON fields.':'';
  return {...input,calculations,instructions:input.instructions+
    (options?.allowBare?' A calculation with field null was submitted without a label. Verify relevance from the expression and records before using it.':'')+
    ' The attached calculations are local evaluations of proposed expressions over the supplied records. Check the formulas for the exact claim, coverage, constraints, units, indexing and boundaries. A successful evaluation verifies arithmetic only. Ignore invalid formulas and unavailable results. Reports are not votes. A pending reviewer calculation may now be settled by its value.'+
    ' Prefer a valid, reproducible calculation over unsupported assertions. For a required share use the exact required count and inspect ties. Give a compact checkable count at the claimed bound and its stricter neighbour when testing optimality. If evidence is insufficient, use UNCERTAIN. Do not require the reply to show its work unless asked. Return only the findings JSON.'+attribution};
}
