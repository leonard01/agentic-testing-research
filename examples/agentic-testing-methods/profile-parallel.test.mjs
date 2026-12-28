import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './aml-cases.mjs';
import {positiveControl,screen} from './aml-study.mjs';
import {together,twoSlots} from './profile-parallel.mjs';

const reply=fixture('shared','a');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const profiles={
  TP3:[['tester','independent']],
  TP4a:[['tester','independent'],['solver'],['adjudicator']],
  TP4b:[['tester','independent'],['challenger'],['adjudicator']],
  TP5a:[['tester','independent'],['solver','challenger'],['adjudicator']],
  TP5b:[['tester','independent'],['solver'],['witness'],['adjudicator']],
  TP5c:[['tester','independent'],['support','opposition'],['adjudicator']],
};

function simulated(concurrent,invalid){
  const waves=[];
  let active=0;
  async function invoke(role,input) {
    if(!active++)waves.push([]);
    waves.at(-1).push(role);
    await tick();
    if(['tester','support','solver'].includes(role))await tick();
    active--;
    return {...positiveControl(role,input),dispatched:1,usage:{input:7,output:3,total:10},
      ...(role===invalid?{answer:{}}:{})};
  }
  invoke.concurrent=concurrent;
  return {invoke,waves};
}

test('standalone profiles overlap independent reads and preserve the serial evidence, cost and dependencies',async()=>{
  assert.equal(twoSlots({capacity:2}),false);
  assert.equal(twoSlots({capacity:1,managedPendra:true}),false);
  for(const [name,expected] of Object.entries(profiles)){
    const serial=simulated(false), parallel=simulated(true);
    const [a]=await screen(reply,serial.invoke,[name]);
    const [b]=await screen(reply,parallel.invoke,[name]);
    assert.deepEqual(serial.waves,expected.flat().map(r=>[r]),name);
    assert.deepEqual(parallel.waves,expected,name);
    assert.deepEqual(b.stages,a.stages);
    assert.deepEqual(b.headline,a.headline);
    assert.deepEqual(b.cost,a.cost);
    assert.equal(b.cost.standalone.tokens,expected.flat().length*10);
  }
});

test('a higher profile comparison owns each shared read once',async()=>{
  const {invoke,waves}=simulated(true);
  const results=await screen(reply,invoke,['TP4a','TP4b','TP5a','TP5b']);
  assert.deepEqual(waves[0],['tester','independent']);
  for(const role of ['tester','independent','solver','challenger'])
    assert.equal(waves.flat().filter(r=>r===role).length,1);
  assert.equal(waves.flat().length,9);
  assert.equal(results.flatMap(r=>r.stages).reduce((n,s)=>n+s.dispatched,0),9);
  assert.deepEqual(results.map(r=>r.cost.standalone.tokens),[40,40,50,50]);
});

test('invalid parallel reports retain the sibling charge and prevent later calls',async()=>{
  for(const [profile,bad,expected] of [['TP4a','tester',2],['TP5a','solver',4],['TP5c','support',4]]){
    const {invoke,waves}=simulated(true,bad);
    const [result]=await screen(reply,invoke,[profile]);
    assert.equal(result.headline.cannotComplete,true);
    assert.equal(waves.flat().length,expected);
    assert.equal(result.cost.standalone.tokens,10*expected);
    assert.match(result.problem,new RegExp('^'+bad+' '));
    assert.ok(!waves.flat().includes('adjudicator'));
    const serial=simulated(false,bad);
    await screen(reply,serial.invoke,[profile]);
    assert.equal(serial.waves.length,expected-1);
  }
  let done=false;
  await assert.rejects(together([()=>{throw Error('failed');}, async()=>{await tick();done=true;}]),/failed/);
  assert.equal(done,true);
});
