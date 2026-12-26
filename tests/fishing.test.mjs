import test from 'node:test';
import assert from 'node:assert/strict';
import {createFishingState,fishPosition,stepFishing} from '../game/fishing.js';

test('normalizes rod/weather/bait and improves useful challenge parameters',()=>{
  const base=createFishingState();
  const trained=createFishingState({level:3,weather:'cloudy',bait:true});
  assert.equal(base.level,1);
  assert.equal(base.weather,'sunny');
  assert.equal(base.bait,false);
  assert.equal(trained.level,3);
  assert.equal(trained.bait,true);
  assert(trained.zoneHalf>base.zoneHalf);
  assert(trained.required<base.required);
  assert(trained.limit>base.limit);
  assert.equal(createFishingState({level:999,weather:'sand'}).level,5);
  assert.equal(createFishingState({level:-5,weather:'sand'}).weather,'sunny');
});
test('advancing does not mutate challenge; release sinks and hold rises',()=>{
  const initial=createFishingState();
  const snapshot=structuredClone(initial);
  let pulling=initial,dropping=initial;
  for(let i=0;i<60;i++){
    pulling=stepFishing(pulling,{reel:true},1/60);
    dropping=stepFishing(dropping,{reel:false},1/60);
  }
  assert.deepEqual(initial,snapshot);
  assert(pulling.zone>initial.zone);
  assert(dropping.zone<initial.zone);
  assert(pulling.zone<=1-pulling.zoneHalf+1e-8);
  assert(dropping.zone>=dropping.zoneHalf-1e-8);
});
test('fish motion responds to weather and bait; position always bounded',()=>{
  const sunny=createFishingState();
  const rainy=createFishingState({weather:'rain'});
  const baited=createFishingState({bait:true});
  assert.notEqual(fishPosition(1.7,sunny),fishPosition(1.7,rainy));
  assert.notEqual(fishPosition(1.7,sunny),fishPosition(1.7,baited));
  for(let t=0;t<40;t+=.1)for(const cfg of [sunny,rainy,baited]){
    const x=fishPosition(t,cfg);assert(x>=.12&&x<=.88);
  }
});
test('tracking the fish with reel control earns a catch before timeout',()=>{
  let state=createFishingState({level:1,weather:'sunny',bait:false});
  for(let i=0;i<60*20&&state.result===null;i++){
    const expected=fishPosition(state.time+.11,state);
    const reel=state.zone+state.velocity*.1<expected;
    state=stepFishing(state,{reel},1/60);
  }
  assert.equal(state.result,'caught');
  assert(state.time<state.limit);
  assert.equal(state.progress,1);
});
test('idle challenge can fail, expires, and cannot be changed after resolution',()=>{
  let state=createFishingState();
  for(let i=0;i<60*22&&state.result===null;i++)state=stepFishing(state,{reel:false},1/60);
  assert.equal(state.result,'escaped');
  assert.equal(state.time,state.limit);
  const terminal=state;
  assert.equal(stepFishing(state,{reel:true},.1),terminal);
});
test('capped frame deltas avoid sudden timeout and invalid deltas are ignored',()=>{
  const s=createFishingState();
  assert.equal(stepFishing(s,{},-1),s);
  assert.equal(stepFishing(s,{},Number.NaN),s);
  assert.equal(stepFishing(s,{},1e6).time,.1);
});
test('progress grows inside zone and decays outside (never negative)',()=>{
  let s=createFishingState();
  s=stepFishing(s,{reel:true},.02);
  assert(s.inside);
  assert(s.progress>0);
  const p={...s,zone:s.zoneHalf,velocity:0,secured:.8,progress:.8/s.required};
  const q=stepFishing(p,{reel:false},.1);
  assert(!q.inside);
  assert(q.progress<p.progress);
  for(let i=0;i<200;i++){
    s=stepFishing(s,{reel:i%5===0},.016);
    assert(s.progress>=0&&s.progress<=1);
  }
});
