import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newGame,normalizeSave,tick} from '../game/simulation.js';
import {normalizeAppearance,cuts,dyes,outfits,MAX_STROKES,dress} from '../game/appearance.js';
import {createCastFactory,castProfiles} from '../game/characters.js';

test('old saves gain the original avatar without resetting progress',()=>{
 const legacy={version:2,coins:321,day:7,player:{x:4,z:-5}};
 const state=normalizeSave(legacy);
 assert.deepEqual(state.appearance,newGame().appearance);
 assert.equal(state.coins,321);assert.equal(state.day,7);assert.deepEqual(state.player,legacy.player);
});
test('face and fringe keep independent, editable strokes after time and reload',()=>{
 const state=newGame();
 state.appearance={cut:2,dye:5,outfit:3,face:{blank:true,strokes:[{ink:4,size:5,xy:[33,50,190,70]}]},fringe:{blank:false,strokes:[{ink:-1,size:11,xy:[39,69]}]}};
 const roundTrip=normalizeSave(JSON.stringify(tick(state,2).state));
 assert.deepEqual(roundTrip.appearance,state.appearance);
 roundTrip.appearance.fringe.strokes[0].xy[0]=0;
 assert.equal(state.appearance.fringe.strokes[0].xy[0],39);
});
test('invalid style IDs, oversize or malformed strokes are rejected',()=>{
 const s=normalizeAppearance({cut:77,dye:-1,outfit:'3',face:{strokes:[null,{xy:[NaN,7]},{xy:[270,2]},{xy:[2]},{xy:Array(25000).fill(2)}]},fringe:{strokes:Array(500).fill({xy:[9,9]})}});
 assert.equal(s.fringe.strokes.length,MAX_STROKES);
 assert.deepEqual(s.face.strokes,[]);assert.deepEqual([s.cut,s.dye,s.outfit],[0,0,0]);
});
test('catalog keeps the six-mesh rig, NPCs ignore player settings',()=>{
 const factory=createCastFactory(),scene=new THREE.Scene();
 assert.ok(outfits.length>=5&&cuts.length>=3&&dyes.length>=4);
 const shapes=new Set();
 for(let i=0;i<outfits.length;i++){
  const appearance={cut:i%cuts.length,dye:i,outfit:i};
  const hero=factory(scene,{player:true,appearance});
  let tris=0,calls=0;
  hero.group.traverse(o=>{if(o.isMesh){calls++;tris+=o.geometry.index.count/3}});
  assert.equal(calls,6);assert.ok(tris<25000);
  shapes.add(hero.head.children[0].geometry.attributes.position.count);
  assert.equal(dress(castProfiles.player,appearance).hair,dyes[i][1]);
 }
 assert.equal(shapes.size,cuts.length);
 const a=factory(scene,{id:'luna'}),b=factory(scene,{id:'luna',appearance:{cut:2,dye:7,outfit:4}});
 assert.deepEqual(a.head.children[0].geometry.attributes.position.array,b.head.children[0].geometry.attributes.position.array);
 assert.equal(a.head.children[0].material,b.head.children[0].material);
});

