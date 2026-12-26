import * as THREE from 'three';
import {dress} from './appearance.js';
import {K,Part} from './cast-geometry.js';
import {castMaterial} from './cast-art.js';

export const castProfiles={
 player:{label:'Путник',skin:'#ffd288',undertone:'#e69b59',hair:'#ff9018',hairShade:'#d45213',hairInk:'#8c3617',glint:'#ffc451',pants:'#252432',shoe:'#252130',accent:'#f55c27',build:1,scale:1,head:[1,1,1]},
 mira:{label:'Мира · Семена',skin:'#ffd5ab',undertone:'#e99976',hair:'#984126',hairShade:'#682838',hairInk:'#41202c',glint:'#ea7940',pants:'#476156',shoe:'#734338',accent:'#e64d4d',coat:'#ba3847',trim:'#ffe9ab',build:.94,scale:.97,head:[.98,.96,1]},
 rowan:{label:'Роуэн · Инструменты',skin:'#db905c',undertone:'#b75b3b',hair:'#372c39',hairShade:'#241a2d',hairInk:'#180f20',glint:'#795456',pants:'#36404c',shoe:'#7a432d',accent:'#ffb23b',coat:'#246965',trim:'#8bdcc1',build:1.19,scale:1.07,head:[1.06,1.01,1.04]},
 finn:{label:'Финн · Карты',skin:'#ffc995',undertone:'#e78a64',hair:'#ba4625',hairShade:'#81252a',hairInk:'#53172c',glint:'#ff8750',pants:'#30304c',shoe:'#332343',accent:'#ffc653',coat:'#482b69',trim:'#ffb327',build:.96,scale:.99,head:[.94,.97,.96]},
 luna:{label:'Луна · Травы',skin:'#ffd4bd',undertone:'#e69488',hair:'#573575',hairShade:'#321b52',hairInk:'#271439',glint:'#aa6eae',pants:'#49366b',shoe:'#402651',accent:'#ffe195',coat:'#3d2c62',trim:'#e2b9fc',build:.92,scale:1,head:[.96,1.02,1]},
 iris:{label:'Ирис · Еда',skin:'#d88b60',undertone:'#ad553d',hair:'#4b1f26',hairShade:'#331825',hairInk:'#200f1c',glint:'#944032',pants:'#5c3640',shoe:'#b74135',accent:'#e84534',coat:'#f8eaca',trim:'#d92f2b',build:1.04,scale:1,head:[1.01,.96,1.04]},
 oren:{label:'Орен · Удочки',skin:'#e3ae79',undertone:'#ba7152',hair:'#d8d2bf',hairShade:'#999195',hairInk:'#66565a',glint:'#fff7dd',pants:'#225058',shoe:'#244043',accent:'#ffb93c',coat:'#173f56',trim:'#f9a92a',build:1.08,scale:1.035,head:[1,1.03,1]}
};

function face(part,p){
 const profile=[
  [-50,4,7,13,0,.81],[-49,9,10,12,0,.9],[-46,14,13,11],[-40,21,18,8],
  [-31,30,24,6],[-21,38,29,4],[-12,42.5,33,2],[-2,45.5,36,0],
  [10,46.6,37,0],[24,46,36,-1],[36,42,33,-2],[48,34,27,-3],
  [56,22,18,-3],[61,9,9,-3]
 ];
 if(p.id==='rowan'||p.id==='iris')for(let i=0;i<6;i++)profile[i][1]+=Math.sin(Math.PI*(i+1)/7)*(p.id==='rowan'?6:3);
 if(p.id==='finn'||p.id==='luna')for(let i=1;i<6;i++)profile[i][1]*=.93;
 part.loft(profile,{tile:'face',n:44,ez:.55,edge:1,ink:'#853922',
  uv:(x,y,z,a)=>[Math.cos(a)<-.01?.01:.5+x/100,.5-y/100]});
 for(const s of [-1,1]){
  if(p.id==='mira')continue;
  const ear=s*43;
  part.loft([[-19,2,2,1,ear,.86],[-16,6.1,4,2,ear+s*3],[-9,7.7,5.3,1,ear+s*4],
    [-2,6.5,4,1,ear+s*5],[2,3.8,2,0,ear+s*5]],{color:p.skin,n:14,edge:.65,ink:'#91462a'});
  part.loft([[-14,1.3,1,5,ear+s*3],[-8,4,1.5,5,ear+s*5],[-4,2.4,1,4,ear+s*6]],{color:p.undertone,n:10});
 }
}

const bangs={
 player:[[-1.60,-5],[-1.29,12],[-1.11,4],[-.99,19],[-.82,13],[-.56,30],[-.21,14],[.19,32],[.41,14],[.60,26],[.81,12],[.94,21],[1.13,-5],[1.24,10],[1.58,-4]],
 mira:[[-1.60,-18],[-1.13,-6],[-.96,14],[-.75,11],[-.52,18],[-.44,15],[-.12,16],[.09,26],[.14,16],[.59,16],[.83,10],[.99,13],[1.23,-25],[1.58,-14]],
 rowan:[[-1.60,-11],[-1.14,10],[-.85,26],[-.63,23],[-.32,34],[.12,22],[.23,29],[.55,18],[.79,19],[.94,28],[1.24,2],[1.58,-9]],
 finn:[[-1.60,-12],[-1.24,8],[-1,-5],[-.8,14],[-.54,10],[-.43,19],[-.04,9],[.25,28],[.28,13],[.73,34],[1,17],[1.2,-1],[1.58,-7]],
 luna:[[-1.60,-20],[-1.29,-6],[-1,-20],[-.91,8],[-.72,7],[-.52,16],[-.45,12],[0,30],[.38,15],[.47,19],[.66,11],[.93,8],[1.1,-19],[1.58,-17]],
 iris:[[-1.60,-8],[-1.18,7],[-.90,6],[-.74,16],[-.55,14],[-.33,26],[-.19,16],[.19,32],[.41,23],[.59,16],[.78,14],[1,6],[1.30,11],[1.58,-7]],
 oren:[[-1.60,-16],[-1.23,-2],[-.98,15],[-.69,23],[-.39,18],[-.23,26],[.04,19],[.33,27],[.43,17],[.74,24],[.91,16],[1.13,-2],[1.58,-12]]
};
function interp(points,x){
 for(let i=1;i<points.length;i++){
  const [a,y]=points[i-1],[b,z]=points[i];if(x<=b)return y+(z-y)*(x-a)/(b-a);
 }
 return points.at(-1)[1];
}
// The bottom ring runs through each fringe corner; the upper rings tuck
// inward to the crown. The underside returns into the head along the hem.
function hair(part,p){
 const points=[[-Math.PI,-34],[-2.86,-31],[-2.68,-36],[-2.45,-26],[-2.2,-34],
  [-1.98,-24],[-1.78,-26],...bangs[p.fringeShape||p.id],[1.70,-19],[1.93,-33],[2.12,-26],
  [2.4,-35],[2.66,-29],[2.91,-37],[Math.PI,-34]];
 const angles=[points[0][0]];
 for(let i=1;i<points.length;i++){
  const a=points[i-1][0],b=points[i][0],n=Math.ceil((b-a)/.136);
  for(let j=1;j<=n;j++)angles.push(a+(b-a)*j/n);
 }
 const rows=[[-1,0],[0,0],[.035,0],[.24,0],[.52,0],[.77,0],[1,0],[1,1],[1,2],[1,3],[1,4],[1,5],[1,6]];
 const crown=[[39,49,43],[49,45,38],[58,39,33],[66,31,26],[72,21,18],[75,11,10],[76,0,0]];
 const start=part.pos.length/3;
 for(const [t,i] of rows)for(const a of angles){
  const c=Math.cos(a),s=Math.sin(a),hem=interp(points,a);
  const y=hem+(39-hem)*Math.max(0,t),rear=c<0?-c:0;
  let [h,r,d]=t>=1?crown[i]:[y,52-Math.pow((y-16)*.074,2)+rear*Math.max(0,-y)*.18,45+rear*4-Math.pow((y-15)*.058,2)];
  const turn=a+Math.max(0,.14*(1-(h-20)/45))*Math.sin(a*2)*.12;
  const inner=t<0;
  if(inner){r*=.76;d*=.60;h+=4;}
  const x=Math.sin(turn)*r+(i>0?i*.45:0);
  const z=Math.sign(c)*Math.abs(Math.cos(turn))**.66*d-3;
  const v=t<0?1:t<1?1-.53*t:.47*(1-i/6);
  part.point(x,h,z,'#fff',inner?.58:1,'hair',a/(Math.PI*2)+.5,v);
 }
 part.strip(start,angles.length,rows.length);
 // Sculpted flat facets with shadow-colored trailing edges.
 const locks=[
  [[[-48,13,16],[-47,13,17],[-46,13,17]],[[-60,37,8],[-54,36,13],[-42,30,25]],[[-45,42,6],[-42,43,11],[-32,44,21]]],
  [[[-48,26,17],[-47,25,18],[-45,25,19]],[[-55,58,8],[-52,57,14],[-30,41,26]],[[-28,60,8],[-28,60,11],[-19,55,18]]]
 ];
 if(p.id==='player'&&!p.look.cut)for(const l of locks)part.fold(l,[p.hairInk,p.hair,p.hair]);
 for(const s of [-1,1]){
  const pts=(x,y,z)=>[x*s,y,z];
  const lock=(a,b,c)=>[a,b,c].map(row=>s<0?row.reverse():row);
  part.fold(lock([pts(42,-10,12),pts(43,-11,13),pts(44,-10,11)],
   [pts(37,13,29),pts(47,4,23),pts(51,8,7)],
   [pts(33,31,26),pts(42,34,19),pts(48,33,7)]),[p.hairShade,p.hair,p.hairInk]);
  if((p.id==='player'&&!p.look.cut)||p.id==='oren')part.fold(lock([pts(35,-32,-14),pts(43,-33,-15),pts(48,-32,-19)],
   [pts(35,-17,-5),pts(46,-17,-14),pts(49,-17,-22)],
   [pts(36,15,-9),pts(48,10,-10),pts(45,12,-21)]),[p.hairInk,p.hairShade,p.hairInk]);
 }
}

function leg(part,p,s,drop){
 const leg=[[-80,11,11,0,0,.75],[-78,13.3,12.4],[-74,13.9,13.1],[-69,13.5,12.8,-1],
  [-64,13.9,13],[-45,13,12.7,.3],[-37,13.2,12.9,1],[-27,13.6,13.5,0],
  [-10,13.8,14,0,-s*.55],[2,13,13.2,0,-s*1.1],[6,11.8,11.8,0,-s*1.4]];
 // Gather fabric above the knee under the hem rather than rotating an invisible upper leg.
 for(const row of leg)if(row[0]>-45)row[0]-=drop*(row[0]+45)/51;
 part.loft(leg,{tile:'leg',n:20,ex:.76,ez:.65,edge:.72,ink:'#16131e',mirror:s===1,angle:s===1?Math.PI/2:-Math.PI/2,
   deform:(x,y,z,a,i)=>[x,y+(i>=2&&i<=5?1.4*Math.sin(a+i*.6):0),z]});
 part.loft([[-91,10,15,4,0,.7],[-89,11.6,16.7,4],[-86,11.9,17,4],[-83,11.4,16.4,4],[-81,11,15,3],
   [-78,10.8,12,1],[-74,10,10]],{tile:'shoe',ex:.79,ez:.68,n:20,edge:.6,ink:'#201926'});
}
function arm(part,p,s){
 const sleeve=[[-64,8,8,2],[-62,9,8.5,2],[-58,9.3,9,2],[-55,10.7,10,1.6],[-48,10.5,10,1],[-40,9.6,9.7],
  [-35,9.9,9.6,-1],[-31,9.4,9.1,-.8],[-29,10.1,9.7,-.6],[-25,9.6,9.1],[-13,9.4,9.6],
  [-4,9.6,10.4],[2,9.3,9.5,0,-s*1],[6,7.8,7.6,0,-s*2],[9,4,4,0,-s*3]];
 part.loft(sleeve,{tile:'sleeve',n:18,edge:.66,ink:'#231b28',angle:-Math.PI*.5,
  uv:(x,y,z,a,i,u)=>[u,1-(y+64)/72]});
 part.loft([[-76,3.5,3.6,3],[-75,6.5,6.3,3],[-72,8,7,3],[-67,7.5,7,2],[-62,6,6,2,0,.76],[-59,6,6,2]],
  {color:p.skin,n:14,edge:.58,ink:'#9d532f',ex:.8});
 part.loft([[-72,1.7,2,7,-s*5],[-69,3.1,3,7,-s*5],[-65,2.3,2,6,-s*5,.83]],{color:p.skin,n:10,edge:.35,ink:p.undertone});
}
function body(part,p){
 part.loft([[82,26.8,17.4,0,0,.8],[84,27.8,17.7],[89,27.7,17.5],[98,26.5,16.5],[112,25,16.8],
  [127,25.1,17.4],[143,26,17.8],[154,27.4,17.2],[160,27.8,16],[166,25,14.4],
  [171,19,12.6],[175,10,10]],{n:36,tile:'jacket',edge:.78,ink:'#27212b',ez:.61,
  deform:(x,y,z,a,i)=>[x*p.build,y+(i<4||i>=9?2*Math.sin(a)**2:0),z]});
 part.loft([[169,14,13],[174,14,12],[176,12,11]],{color:p.coat||'#1a1821',edge:.65});
 part.loft([[174,11,10,1,0,.76],[181,11,10,1,0,.72],[193,13,11]],{color:p.undertone,n:16,edge:.45,ink:'#7a432b'});
}

import {headwear,layers} from './cast-outfits.js';

function joint(parent,x=0,y=0,z=0){
 const node=new THREE.Group();parent.add(node);node.position.set(x*K,y*K,z*K);return node;
}
export function createCastFactory({geometries=new Map(),materials=new Map(),textures=[],shadow=()=>{}}={}){
 const palette=new Map();
 return (parent,config={})=>{
  const id=config.player?'player':Object.hasOwn(castProfiles,config.id)?config.id:'player';
  let p={id,...castProfiles[id]};
  if(id==='player'){
   p=dress(p,config.appearance);p.preview=!!config.preview;
   p.fringeShape=['player','finn','mira','rowan'][p.look.cut];
  }
  if(!palette.has(id)||id==='player'){
   const material=castMaterial(p,textures);palette.set(id,material);materials.set('cast-'+id,material);
  }
  const group=joint(parent),torso=joint(group),head=joint(torso,0,230,1),arms=[],legs=[];
  group.scale.setScalar(1.14*p.scale);shadow(group,0,0,.40,.83);
  head.scale.set(...p.head);
  const build=(part,key,fn)=>{
   const shape=new Part();fn(shape);shape.mesh(part,palette.get(id),geometries,id+'-'+key);
  };
  build(head,'head',m=>{face(m,p);hair(m,p);headwear(m,p)});
  build(torso,'body',m=>{body(m,p);layers(m,p)});
  for(const s of [-1,1]){
   const hip=joint(torso,s*14.25*Math.max(1,p.build),91),shoulder=joint(torso,s*29*p.build,159);
   hip.scale.x=Math.max(1,p.build);shoulder.scale.x=p.build;shoulder.rotation.z=s*(id==='rowan'?.255:.235);arms.push(shoulder);legs.push(hip);
   // Swing from just inside the hem to keep wide strides under the skirt.
   const drop=id==='luna'?34:id==='mira'?24:id==='rowan'?17:9;
   build(hip,'leg'+s,m=>leg(m,p,s,drop));
   hip.position.y-=drop*K;hip.children[0].position.y+=drop*K;
   build(shoulder,'arm'+s,m=>arm(m,p,s));
  }
  return {group,body:torso,head,arms,legs};
 };
}

