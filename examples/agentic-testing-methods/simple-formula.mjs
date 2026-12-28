// Parse a small mathematical notation into the existing calculator's tree.
// No JavaScript or Python execution, dynamic lookup or ambient variables.
export function formulaInstructionsFor({solver=false,evidence=false,lists=false}={}){
  const fields=solver?'caseId and evidence':evidence?'caseId, replyId and evidence':'caseId, replyId and findings';
  const pending=solver||evidence?'evidence entry UNRESOLVED':'finding UNCERTAIN';
  return [
    lists?'Include one extra top-level JSON property "calculation" beside '+fields+'. Use null if no numerical check matters. Otherwise supply ONE short formula string, for example "sum(q*p for q,p in SALES.items)" if the actual record id is SALES.'
      :'Include one extra top-level JSON property "calculation" beside '+fields+'. Use null if no numerical check matters. Otherwise its value is ONE short formula string, for example "sum(q*p for q,p in R.items)".',
    'Delegate the computation to the local calculator. Write the formula directly. Do not calculate by hand, transcribe the inputs, simulate iterations or guess the answer.',
    lists?'Start each column reference with the exact supplied record id. Copy recordId.column using the dotted column unchanged from nestedColumns. For example, id SALES and column totals.net give SALES.totals.net. Never prepend a root or example id. For unusual names use data(\'ID\',\'column\'). Use integers, + - *, parentheses, chained comparisons, zero-based indexing, sum, min, max, len, sorted and range(stop) or range(start,stop) excluding stop.'
      :'Use public numeric columns as RecordID.column, including exact dotted names from nestedColumns. For unusual names use data(\'ID\',\'column\'). Use integers, + - *, parentheses, zero-based indexing, sum, min, max, len, sorted and range(stop) or range(start,stop) excluding stop.',
    lists?'Use Python-style generators or list comprehensions. Index or unpack rows. Return one integer or a flat list of up to 128 integers. For multiple measurements use a single string like "[min(SALES.values), max(SALES.values)]". No assignments, scripts or placeholders.'
      :'Use Python-style generators or list comprehensions. A row can be indexed or unpacked. Example for independent alternatives: "max(sum(x*y for y in R.values) for x in range(R.n))". Return an integer or a flat list. No assignments, scripts or placeholders.',
    'Cover every permitted alternative and check boundary conditions. Mark every dependent '+pending+', state the measurement and decision condition, and assess unrelated findings normally. The calculation runs after your report.',
    ...(lists?['Do not claim an outcome before evaluation. If the conclusion is the same for all possible values, state why with direct evidence.']:[])
  ].join(' ');
}

export const simpleFormulaFormat=formulaInstructionsFor();

const precedence=new Map([['==',1],['!=',1],['<',1],['<=',1],['>',1],['>=',1],
  ['+',2],['-',2],['*',3]]);
const name=/^[A-Za-z][A-Za-z0-9_]*$/;
const functions=new Set(['sum','min','max','len','sorted','range']);

export function parseFormula(text,{chains=true,lists=true}={}){
  if(typeof text!=='string' || text.length>2048)throw Error('Invalid formula length');
  const tokens=text.match(/[A-Za-z][A-Za-z0-9_]*|[0-9]+|'[A-Za-z0-9_.-]+'|"[A-Za-z0-9_.-]+"|==|!=|<=|>=|\S/g)??[];
  if(!tokens.length || tokens.length>512)throw Error('Invalid formula size');
  let i=0,depth=0;
  const peek=()=>tokens[i];
  function take(t){
    if(peek()!==t)return false;
    i++;
    return true;
  }
  const expect=t=>{if(!take(t))throw Error('Expected '+t+' at token '+(i+1));};
  function identifier(){
    const id=tokens[i++];
    if(!id || !name.test(id) || ['for','in','if','else'].includes(id))throw Error('Expected a name');
    return id;
  }
  function literal(){
    const s=tokens[i++];
    if(!s || !['"',"'"].includes(s[0]) || s.length<3)throw Error('Expected a quoted record or column');
    return s.slice(1,-1);
  }
  function comprehension(body){
    expect('for');
    const grouped=take('(');
    const vars=[identifier()];
    while(take(','))vars.push(identifier());
    if(grouped)expect(')');
    if(new Set(vars).size!==vars.length || vars.some(v=>v.length>32))throw Error('Invalid binding');
    expect('in');
    const names=vars.length===1?vars[0]:vars;
    let items=expression(0,false);
    if(take('if'))items=['filter',names,items,expression()];
    return ['map',names,items,body];
  }
  function call(fn){
    if(fn==='data'){
      const record=literal();
      expect(',');
      const column=literal();
      expect(')');
      return ['data',record,column];
    }
    if(!functions.has(fn))throw Error('Unknown function');
    const first=expression();
    const args=[peek()==='for'?comprehension(first):first];
    while(take(','))args.push(expression());
    expect(')');
    if(fn==='range' && args.length===1)args.unshift(0);
    if((fn==='min' || fn==='max') && args.length>1)
      return args.reduce((a,b)=>[fn,a,b]);
    if(args.length!==(fn==='range'?2:1))throw Error('Invalid argument count');
    return [fn==='sorted'?'sort':fn,...args];
  }
  function atom(){
    if(take('-'))return ['-',0,expression(4)];
    if(take('(')){
      let value=expression();
      if(peek()==='for')value=comprehension(value);
      expect(')');
      return value;
    }
    if(take('[')){
      const first=expression();
      if(lists && peek()!=='for'){
        const values=['list',first];
        while(take(',')){
          if(values.length>128)throw Error('Result too large');
          values.push(expression());
        }
        expect(']');
        return values;
      }
      const value=comprehension(first);
      expect(']');
      return value;
    }
    if(/^[0-9]+$/.test(peek())){
      const n=Number(tokens[i++]);
      if(!Number.isSafeInteger(n))throw Error('Invalid integer');
      return n;
    }
    const id=identifier();
    if(take('('))return call(id);
    if(!take('.'))return id;
    const parts=[identifier()];
    while(take('.'))parts.push(identifier());
    return ['data',id,parts.join('.')];
  }
  function expression(min=0,conditional=true){
    if(++depth>40)throw Error('Formula depth exceeded');
    let left=atom();
    while(take('[')){
      left=['at',left,expression()];
      expect(']');
    }
    while((precedence.get(peek())??-1)>=min){
      const op=tokens[i++],p=precedence.get(op);
      const operator=op==='=='?'=':op;
      const right=expression(p+1);
      if(p===1 && precedence.get(peek())===1){
        if(!chains)throw Error('Chained comparison');
        const chain=['chain',left,operator,right];
        while(precedence.get(peek())===1){
          const next=tokens[i++];
          chain.push(next==='=='?'=':next,expression(p+1));
        }
        left=chain;
      }else left=[operator,left,right];
    }
    if(min===0 && conditional && take('if')){
      const test=expression(0,false);
      expect('else');
      left=['if',test,left,expression()];
    }
    depth--;
    return left;
  }
  const tree=expression();
  if(i!==tokens.length)throw Error('Unexpected token '+(i+1));
  return tree;
}
