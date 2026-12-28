import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './aml-cases.mjs';
import {describe,manifest,screen} from './aml-study.mjs';
import {captureSource,validateAmlCall} from './aml-batch.mjs';
import {formattedRoles} from './profile-capture.mjs';
import {formatAssessment} from './profile-policy.mjs';
import {together} from './profile-parallel.mjs';
import {fingerprint} from './review-evidence.mjs';
import {executionTiming} from './profile-usage.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const sides=['a','b'];
const miss=s=>['False pass','False fail'].includes(s.assessment);
const correct=s=>s.assessment==='Matches' && s.rows.every(r=>r.issue==='Matches');
const levels=['TP0','TP1','TP2','TP3'];

export async function discover(id,through,fetchCall){
  assert.deepEqual(manifest(),read(new URL('./aml-baseline.json',import.meta.url)));
  assert.ok(levels.includes(through),'Choose a single supported stopping level');
  const fixtures=sides.map(side=>fixture(id,side));
  const calls=new Map(),steps=[];
  for(const code of levels){
    if(steps.length){
      const previous=steps.at(-1).traces;
      assert.ok(previous.some(miss) && previous.every(t=>t.result!=='Incomplete'),
        'No completed preceding verification failure');
    }
    const traces=await together(fixtures.map(f=>async()=>{
      const [result]=await screen(f,async(role,request)=>{
        const key=f.id+'-'+role;
        const input=formattedRoles.has(role)?formatAssessment(request):request;
        const prior=calls.get(key);
        const call=prior??await fetchCall({key,role,input,request,revision:f.revision});
        validateAmlCall(call,key,role,input,f.revision);
        assert.equal(call.httpStatus,200);
        assert.ok(!call.outcomeUnknown);
        calls.set(key,call);
        return {...call,id:key,input,...(prior?{reused:true,dispatched:0}:{})};
      },[code]);
      const summary=describe(f,result);
      const masked=summary.assessment==='Matches'?summary.rows.filter(r=>r.issue==='Verifier mismatch').map(r=>r.field):[];
      const problems=[];
      if(summary.result==='Incomplete'){
        for(const row of summary.rows.filter(r=>r.status==='UNASSESSABLE')){
          const quote=result.stages.at(-1)?.answer?.findings?.find(r=>r.field===row.field)?.quote;
          if(quote && !f.answer[row.field]?.includes(quote))
            problems.push(row.field+' quote “'+quote+'” does not appear in the reply field.');
        }
      }
      return {...summary,masked,problems,id:f.id,profile:result.profile.id,
        callIds:result.stages.map(s=>s.id),cost:result.cost.standalone};
    }));
    steps.push({code,traces});
    if(code===through)break;
  }
  const rows=[...calls.values()].sort((a,b)=>a.key.localeCompare(b.key));
  assert.ok(new Set(rows.map(c=>c.settings.model)).size<=1);
  const last=steps.at(-1).traces;
  const group=last.some(s=>s.result==='Incomplete')?'Incomplete':
    last.some(miss)?'TC'+(steps.length+1)+' candidate':
    steps.length===1?'TC1':last.every(correct)?'TC'+steps.length:'Screened';
  return {id,through,revisions:fixtures.map(f=>f.revision),steps,group,calls:rows};
}

// A live operation adds one level only. Replay all earlier inputs from
// their checkpoints before admitting either trace to a paid comparison.
export async function captureScreen(id,through,adapter,dir,log){
  assert.notEqual(id,'shared','Use the existing all-profile baseline');
  const requested={TP1:['tester'],TP2:['reviewer'],TP3:['independent','reconciler']}[through];
  assert.ok(requested,'Choose one live discovery level');
  const capture=captureSource(adapter,dir,log);
  return discover(id,through,task=>requested.includes(task.role)?capture(task):
    read(new URL(task.key+'.json',dir)));
}

const schema='aml-discovery@1';
export const discoveryFile=new URL('./aml-discovery.json',import.meta.url);
export function freezeDiscovery(studies){
  const evidence=studies.map(({id,through,revisions,calls})=>({id,through,revisions,calls}));
  return {schema,evidence,checksum:fingerprint(evidence)};
}

export async function replayDiscovery(archive=read(discoveryFile)){
  assert.equal(archive.schema,schema);
  assert.equal(archive.checksum,fingerprint(archive.evidence),'Changed discovery archive');
  const studies=[];
  for(const {id,through,revisions,calls} of archive.evidence){
    assert.ok(!studies.some(s=>s.id===id),'Repeated family');
    const saved=new Map(calls.map(c=>[c.key,c]));
    assert.equal(saved.size,calls.length,'Duplicate call');
    const study=await discover(id,through,({key})=>{
      const row=saved.get(key);
      assert.ok(row,'Missing discovery call '+key);
      saved.delete(key);
      return row;
    });
    assert.deepEqual(study.revisions,revisions);
    assert.equal(saved.size,0,'Unrequested discovery call');
    studies.push(study);
  }
  return studies;
}

export function discoveryReport(studies){
  const calls=studies.flatMap(s=>s.calls);
  const usage={calls:calls.filter(c=>c.dispatched===1).length,
    tokens:calls.reduce((n,c)=>n+(c.usage?.total??0),0),missingUsage:calls.filter(c=>!c.usage).length,
    timing:executionTiming(calls)};
  const cases=studies.map(({id,group,steps,calls})=>({
    id,group,profiles:Object.fromEntries(steps.map(({code,traces})=>[code,{a:traces[0],b:traces[1]}])),
    calls:Object.fromEntries(calls.map(c=>[c.key,c])),review:'Not run'
  }));
  return {cases,usage};
}
