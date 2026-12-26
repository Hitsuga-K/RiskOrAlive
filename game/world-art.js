// Original procedural art for RiskOrAlive. Everything is created locally.
// A painted atlas + instanced foliage keeps a large connected island affordable on mobile.
import * as THREE from 'three';
export const ISLAND=[[-26,-14],[-24,-19],[-20,-21],[-12,-23],[3,-22.6],[13,-23],[21,-21],[25,-18],[26,-10],[25,-4],[26,1],[25,7],[25.5,12],[23,18],[18,21],[9,23],[-4,22.7],[-13,23],[-21,20],[-25,15],[-26,8],[-25,-2]];
const HALF_X=27,HALF_Z=24;
const TAU=Math.PI*2;
function rng(seed=842133){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
export const RIVER=[{x:18.8,z:-24},{x:20,z:-19},{x:21.7,z:-14},{x:21.5,z:-9},{x:20.3,z:-5},{x:21.5,z:-1},{x:24,z:2},{x:27.5,z:5}];
export function riverX(z){
  for(let i=1;i<RIVER.length;i++){
    const a=RIVER[i-1],b=RIVER[i];if(z>=a.z&&z<=b.z)return a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
  }return null;
}
export function waterBlocked(x,z){const r=riverX(z);return r!==null&&Math.abs(z+5)>1.65&&Math.abs(x-r)<1.53}
function riverPoly(w){
  return [...RIVER.map(p=>[p.x-w,p.z]),...RIVER.slice().reverse().map(p=>[p.x+w,p.z])];
}
const ROUTES=[
 [[-12.3,-11.5],[-8,-10],[-5.7,-6.8],[-3.4,-5.1],[0,-4],[0,-.8]],
 [[0,-.8],[.1,2.1],[-.2,6.6],[-1.2,9.3],[-4.5,11.3],[-4,15],[-7,18]],
 [[-19,-12],[-16,-12.9],[-13,-11.9],[-11.8,-10.9]],
 [[-12.1,-11],[-15,-6],[-17,-1],[-16.1,5],[-13.2,9.5],[-8,10.4],[-4,11]],
 [[0,-5.3],[4,-5.8],[9,-7.2],[15,-8.7],[17.6,-5.3],[23.8,-5.3]],
 [[0,-.6],[3.1,1.3],[5.7,1.7],[6.1,5.1],[8.6,7.8],[13,9.2],[18,10.2],[23.5,11.2]],
 [[9,-7.2],[9.1,-13],[13.2,-17],[16,-18.7]],
 [[-7,18],[-13,19],[-19,15],[-20,11],[-16,6]]
];
const plotAreas=[[-3,5,4.1,3.8],[-7,13,4.0,3.8]];
function inside(x,z){let yes=false;for(let i=0,j=ISLAND.length-1;i<ISLAND.length;j=i++){const [xi,zi]=ISLAND[i],[xj,zj]=ISLAND[j];if(((zi>z)!=(zj>z))&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)yes=!yes;}return yes;}
function distSeg(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
function nearRoad(x,z){return ROUTES.some(r=>r.some((a,i)=>i>0&&distSeg(x,z,r[i-1],a)<1.6));}
const inFarm=(x,z)=>plotAreas.some(([a,b,sx,sz])=>Math.abs(x-a)<sx&&Math.abs(z-b)<sz);
function paintedGround(){
 const size=1536,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const c=canvas.getContext('2d');const sx=size/(2*HALF_X),sz=size/(2*HALF_Z);
 const px=x=>(x+HALF_X)*sx,pz=z=>(z+HALF_Z)*sz;
 const base=c.createLinearGradient(0,0,size*.75,size);base.addColorStop(0,'#83ba79');base.addColorStop(.35,'#9cc87d');base.addColorStop(.7,'#acd084');base.addColorStop(1,'#93c4a0');c.fillStyle=base;c.fillRect(0,0,size,size);
 const zones=[[-18,-14,13,'#5d9c75'],[-12,-7,7,'#78ae79'],[2,-8,7,'#bad78c'],[15,-10,9,'#b8d398'],[-15,13,11,'#dae296'],[-5,14,7,'#aed37c'],[16,13,14,'#7dc5a6'],[23,10,7,'#b4d7a8']];
 for(const[x,z,r,color]of zones){let g=c.createRadialGradient(px(x),pz(z),0,px(x),pz(z),r*sx);g.addColorStop(0,color);g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,size,size);}
 const rand=rng(8292);
 // Subtle organic grass-shading patches painted at several scales.
 for(let i=0;i<510;i++){const x=rand()*size,y=rand()*size,r=7+rand()*65;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%3?'#3f875721':'#f2eeb52a');g.addColorStop(1,'#57835400');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
 function strokePath(route,width,color){c.beginPath();c.moveTo(px(route[0][0]),pz(route[0][1]));for(let i=1;i<route.length-1;i++){const a=route[i],b=route[i+1];c.quadraticCurveTo(px(a[0]),pz(a[1]),px((a[0]+b[0])/2),pz((a[1]+b[1])/2));}const last=route[route.length-1];c.lineTo(px(last[0]),pz(last[1]));c.strokeStyle=color;c.lineWidth=width*sx;c.lineJoin=c.lineCap='round';c.stroke();}
 for(const r of ROUTES){strokePath(r,3.25,'#9dac6a70');strokePath(r,2.75,'#d7c5a1');strokePath(r,2.36,'#e6d3ad');strokePath(r,1.91,'#eadbb6');}
 // Central stone paving, soft sand and a worn, slightly mottled center.
 const oval=(x,z,rx,rz,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(px(x),pz(z),rx*sx,rz*sz,0,0,TAU);c.fill();};
 oval(0,-.5,3.65,3.23,'#879c7480');oval(0,-.5,3.38,2.97,'#c7bca2');oval(0,-.5,3.1,2.7,'#e7d9bd');
 for(const [x,z,sxx,szz] of plotAreas){oval(x,z,sxx,szz,'#a5cb7e');oval(x,z,sxx-.30,szz-.27,'#b2d387');}
 // Market courtyards and sand near eastern waterfront.
 oval(4.5,-8,3.3,2.8,'#ccb58c');oval(14.9,-9.6,3.6,3.3,'#d5c194');oval(22.7,11,3.2,4.6,'#efdbb3');oval(-12.2,-11.7,2.9,2.7,'#c5ad84');
 for(let i=0;i<3900;i++){const x=rand()*54-27,z=rand()*48-24;if(!inside(x,z)||waterBlocked(x,z))continue;const on=nearRoad(x,z)||(Math.hypot(x,z+.5)<3.15);c.fillStyle=on?(i%3?'#b8a57e42':'#fff4d95e'):(i%3?'#507e4c28':'#edf5bf52');let r=.025+rand()*.07;c.beginPath();c.ellipse(px(x),pz(z),r*sx,(r*.56)*sz,rand()*Math.PI,0,TAU);c.fill();}
 // Tiny directional grass motifs in open ground, only visual (not collidable).
 c.lineWidth=1.5;for(let i=0;i<1650;i++){const x=rand()*54-27,z=rand()*48-24;if(!inside(x,z)||waterBlocked(x,z)||nearRoad(x,z)||inFarm(x,z))continue;const a=px(x),b=pz(z);c.strokeStyle=i%2?'#4c925d5c':'#d6ec9e6d';c.beginPath();c.moveTo(a-3,b+1);c.lineTo(a-1,b-4);c.moveTo(a+1,b+1);c.lineTo(a+4,b-3);c.stroke();}
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function makeShape(pts){const shape=new THREE.Shape();pts.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();return shape;}
// Reusable sculpted botanical meshes. Indexed surfaces provide soft normals rather than
// the perfectly round "ball on a stick" placeholder look; painted vertex shading emphasizes leaf lobes.
export function leafLobeGeometry(detail='main'){
  const high=detail==='main',g=new THREE.SphereGeometry(1,high?16:10,high?10:7),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x);
    const lobe=1+.09*Math.sin(5.3*x+4.1*y+2.7*z)+.055*Math.cos(8.7*z-3.1*x+1.3*y)+.035*Math.sin(a*7+y*5.4);
    p.setXYZ(i,x*lobe*(1+.035*y),y*lobe,z*lobe*(1-.055*x));
    const shade=Math.max(.56,Math.min(1.05,.80+y*.18+Math.sin(x*5+z*7+y*2)*.035+Math.cos(z*4-x*5)*.021));
    colors.push(shade*1.03,shade,shade*(.92+.045*(y+1)));
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));p.needsUpdate=true;g.computeVertexNormals();return g;
}
export function pineTierGeometry(){
  const profile=[[0,.60],[.16,.41],[.36,.18],[.65,-.04],[.87,-.25],[1,-.35],[.78,-.44],[.36,-.40],[0,-.34]];
  const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x),edge=Math.min(1,r*r);
    const scallop=1+.09*Math.sin(a*7+.9)+.05*Math.cos(a*11);
    p.setXYZ(i,x*scallop,y-.11*edge*(.5+.5*Math.sin(a*7+.9)),z*scallop);
    const shade=Math.max(.58,Math.min(1.0,.79+(y+.2)*.22-.10*edge+.045*Math.sin(a*7)));
    colors.push(shade*1.02,shade,shade*.95);
  }g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));p.needsUpdate=true;g.computeVertexNormals();return g;
}
export function shadowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'rgba(255,255,255,0.65)');g.addColorStop(.35,'rgba(255,255,255,.55)');g.addColorStop(.7,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);const tex=new THREE.CanvasTexture(c);return tex;}
export function buildTerrain({scene,geometry,material,geometries,materials,textures,mesh}){
  const oceanMat=new THREE.MeshLambertMaterial({color:0x61b8c2});materials.set('ocean',oceanMat);
  const ocean=new THREE.Mesh(geometry('plane',160,160),oceanMat);ocean.rotation.x=-Math.PI/2;ocean.position.y=-.83;scene.add(ocean);
  function surf(pts,clr,y,opts={}){
    const g=new THREE.ShapeGeometry(makeShape(pts));geometries.set('art-shape'+geometries.size,g);
    const m=mesh(scene,g,clr,0,y,0,opts);m.rotation.x=-Math.PI/2;return m;
  }
  surf(ISLAND.map(([x,z])=>[x*1.065,z*1.065]),0x9cded2,-.77);
  surf(ISLAND.map(([x,z])=>[x*1.028,z*1.028]),0xf6dcad,-.52);
  const slabGeo=new THREE.ExtrudeGeometry(makeShape(ISLAND),{depth:.70,bevelEnabled:false,steps:1});geometries.set('land-slab',slabGeo);
  const slab=new THREE.Mesh(slabGeo,[material(0x93bd76),material(0xa48661)]);slab.rotation.x=-Math.PI/2;slab.position.y=-.73;scene.add(slab);
  const geo=new THREE.ShapeGeometry(makeShape(ISLAND));const attr=geo.getAttribute('position'),uv=[];
  for(let i=0;i<attr.count;i++)uv.push((attr.getX(i)+HALF_X)/(2*HALF_X),(attr.getY(i)+HALF_Z)/(2*HALF_Z));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometries.set('painted-land',geo);
  const tex=paintedGround();textures.push(tex);
  const landMat=new THREE.MeshLambertMaterial({map:tex,color:0xffffff});materials.set('painted-land',landMat);
  // Preserve the procedural paint atlas: only retint its grass pixels on season transitions.
  // Paving, paths and sandy shoreline are red-dominant and stay legible in winter.
  const paint=tex.image.getContext('2d',{willReadFrequently:true}),basePaint=paint.getImageData(0,0,tex.image.width,tex.image.height);
  const seasonalGround={spring:[0,0,0,0],summer:[188,199,112,.24],autumn:[216,169,102,.67],winter:[231,240,235,.86]};
  let groundSeason='spring';
  function setSeason(season){
    if(!seasonalGround[season]||season===groundSeason)return;groundSeason=season;
    if(season==='spring'){paint.putImageData(basePaint,0,0);slab.material[0].color.setHex(0x93bd76);tex.needsUpdate=true;return;}
    const data=new ImageData(new Uint8ClampedArray(basePaint.data),basePaint.width,basePaint.height);
    const p=data.data,t=seasonalGround[season];
    for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2],mask=Math.max(0,Math.min(1,(g-r-3)/25));if(!mask)continue;
      const amount=mask*t[3],variation=(g-180)*.18;
      p[i]=r+(t[0]+variation-r)*amount;p[i+1]=g+(t[1]+variation-g)*amount;p[i+2]=b+(t[2]+variation-b)*amount;
    }paint.putImageData(data,0,0);tex.needsUpdate=true;
    // The thin visible grass bank follows seasonal ground coloration too.
    slab.material[0].color.setHex(season==='winter'?0xdce9dd:season==='autumn'?0xc5ac71:season==='summer'?0xaabf76:0x93bd76);
  }
  const ground=new THREE.Mesh(geo,landMat);ground.rotation.x=-Math.PI/2;ground.position.y=.006;scene.add(ground);
  // Three visible bank layers, still flat enough for cheap navigation.
  surf(riverPoly(2.15),0xa2b77f,.013,{polygonOffset:true,polygonOffsetFactor:-1});
  surf(riverPoly(1.86),0xd8d1a0,.020,{polygonOffset:true,polygonOffsetFactor:-2});
  const river=surf(riverPoly(1.52),0x6ab9c5,.029,{polygonOffset:true,polygonOffsetFactor:-3});river.material=material(0x66b7c3,{transparent:false});
  // Instanced river surface streaks create graphic reflections; subtle animated offset in tick.
  const waveMat=new THREE.MeshBasicMaterial({color:0xf0ffeb,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide});
  materials.set('water-streak',waveMat);
  const waveN=100,streak=new THREE.InstancedMesh(geometry('plane',1,.065),waveMat,waveN);const waves=[],dummy=new THREE.Object3D(),r=rng(32);
  for(let i=0;i<waveN;i++){
    const z=i<58?-22+r()*25:(r()>.5?24.5:-24.5)+(r()-.5)*8;
    const x=i<58?(riverX(z)||26)+(r()-.5)*2.1:(r()-.5)*49;
    waves.push({x,z,s:.3+r()*.9,phase:r()*TAU,sea:i>=58});
  }
  streak.instanceMatrix.setUsage(THREE.DynamicDrawUsage);streak.frustumCulled=false;scene.add(streak);
  const updateWaves=(t)=>{for(let i=0;i<waveN;i++){const w=waves[i];dummy.position.set(w.x+Math.sin(t*.36+w.phase)*.18,w.sea?-.80:.039,w.z+Math.cos(t*.32+w.phase)*.13);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(w.s,1,1);dummy.updateMatrix();streak.setMatrixAt(i,dummy.matrix);}streak.instanceMatrix.needsUpdate=true;};updateWaves(0);
  return {ocean,river,updateWaves,setSeason};
}

export function decorateIsland(ctx){
 const {scene,geometry,material,geometries,materials,textures,mesh,group,box,sphere,cone,cyl,ico,shadow,label}=ctx;
 const rand=rng(9817),batches=new Map(),tmp=new THREE.Object3D();
 const batch=(key,geo,clr,opt={})=>{let b=batches.get(key);if(!b){b={geo,mat:material(clr,opt),items:[]};batches.set(key,b);}return b;};
 const add=(b,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,color=null)=>b.items.push([x,y,z,sx,sy,sz,rx,ry,rz,color]);
 const leafGeo=leafLobeGeometry('small'),pineGeo=pineTierGeometry();geometries.set('art-sculpted-leaf',leafGeo);geometries.set('art-sculpted-pine',pineGeo);
 const foliage=batch('leaf',leafGeo,0xffffff,{vertexColors:true});
 const pine=batch('pine',pineGeo,0xffffff,{vertexColors:true});
 const trunks=batch('trunk',geometry('cylinder',.12,.18,1,8),0x876142);
 const grass=batch('grass',geometry('cone',.038,.44,3),0xffffff);
 const blossoms=batch('blossoms',geometry('sphere',1,7,5),0xffffff);
 const cores=batch('flower-cores',geometry('sphere',1,7,5),0xffda73);
 const stems=batch('stems',geometry('cylinder',.014,.021,.28,5),0x558d57);
 const stones=batch('stones',geometry('ico',1,0),0xffffff);
 const wood=batch('post',geometry('box',1,1,1),0xbc9161);
 const lightWood=batch('post-light',geometry('box',1,1,1),0xead0a5);
 const shadowTex=shadowTexture();textures.push(shadowTex);
 const shadowMat=new THREE.MeshBasicMaterial({color:0x365132,map:shadowTex,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 materials.set('static-soft-shadows',shadowMat);
 const sh={geo:geometry('plane',1,1),mat:shadowMat,items:[]};batches.set('static-soft-shadows',sh);
 const soft=(x,z,sx,sz=sx)=>add(sh,x,.038,z,sx,sz,1,-Math.PI/2);
 const avoid=(x,z)=>{
   if(!inside(x,z)||nearRoad(x,z)||inFarm(x,z)||waterBlocked(x,z))return true;
   if(Math.hypot(x,z+.6)<4||Math.hypot(x+7.3,z+7)<3.05||Math.hypot(x-4,z+8.1)<3.15||Math.hypot(x+12.3,z+11.5)<3.1||Math.hypot(x-8.35,z-.1)<2.65||Math.hypot(x-15,z+9)<3.5||Math.hypot(x-22.3,z-11)<3.5)return true;
   return false;
 };
 function shrub(x,z,size=.55){
   soft(x,z,size*2.7,size*1.7);
   add(foliage,x,size*.36,z,size*.88,size*.62,size*.79,.12,rand()*TAU,.10,0x6da768);
   for(let j=0;j<5;j++){const a=j*TAU/5+rand()*.45,s=size*(.35+rand()*.23);add(foliage,x+Math.sin(a)*size*.48,size*(.36+rand()*.22),z+Math.cos(a)*size*.43,s*1.12,s*.92,s,.12,rand()*TAU,.10,j===1?0xa2bf76:0x81b56d);}
 }
 function pineTree(x,z,sz=1){
   add(trunks,x,sz*.82,z,sz,sz*1.6,sz);
   soft(x,z,sz*2.6,sz*1.85);
   const colors=[0x477f67,0x5b9675,0x76ad7e,0x94bb91];
   for(let i=0;i<4;i++){const radius=sz*(.93-i*.19);add(pine,x+(i%2?.035:-.035)*sz,sz*(1.0+i*.54),z,radius,sz*(1.03-i*.11),radius,.045,rand()*TAU,.045,colors[i]);}
 }
 // Peripheral mixed groves act as a layered silhouette; interactive resource trees are separate.
 for(const[x,z,s]of [[-23,-16,1.3],[-21,-18,1.2],[-17,-19,1.25],[-13,-20,1.15],[-8,-19,1.1],[-3,-20,1.05],[-23,-7,1.2],[-23,-3,1.0],[-21,4,1.2],[-24,9,1.1],[-20,18,.94],[1,21,1.1],[7,20.2,1.15],[14,20,1.1],[19,17,.92],[12,-20,.98],[16,-20,1.1],[23,-16,.90],[24,-9,.82]]){
   pineTree(x,z,s);
 }
 for(let i=0;i<70;i++){const x=rand()*50-25,z=rand()*44-22;if(!avoid(x,z))shrub(x,z,.35+rand()*.48);}
 // Dense, clustered flowers (often mixed colors) give meadow and village a curated appearance.
 const palettes=[[0xf6edb8,0xffd0bb,0xfff0d7],[0xe4c3f5,0xffe6a8,0xffcaba],[0xf9d2c8,0xffffeb,0xdac6f1]];
 const flowerCenters=[[-11,3],[-8,2],[-3,1.8],[3.6,.5],[3.5,4.2],[9,4.1],[10.5,6.1],[-15,12],[-18,9],[-18,15],[-12,17],[-16,18],[-13,-4],[-15,-8],[13,-13],[17,-12],[14,5],[19,14],[16,18],[21.5,9]];
 for(let i=0;i<flowerCenters.length;i++){const [cx,cz]=flowerCenters[i];let p=palettes[i%3];for(let j=0;j<21;j++){
   const a=rand()*TAU,r=Math.sqrt(rand())*(.5+rand()*2.2),x=cx+Math.sin(a)*r,z=cz+Math.cos(a)*r;if(!inside(x,z)||waterBlocked(x,z)||nearRoad(x,z)||inFarm(x,z))continue;
   const h=.14+rand()*.15;add(stems,x,h*.55,z,.8,h/.28,.8);add(blossoms,x,h+.035,z,.10,.045,.10,0,rand()*TAU,0,p[j%3]);add(cores,x,h+.075,z,.039,.025,.039);
 }}
 for(let i=0;i<1550;i++){
   let x=rand()*52-26,z=rand()*46-23;if(avoid(x,z))continue;
   const c=[0x579f65,0x84b96b,0x659f5e,0xb0cb76][i%4];
   for(let j=0;j<3;j++){const a=rand()*TAU,r=.07+rand()*.13;add(grass,x+Math.sin(a)*r,.12+rand()*.035,z+Math.cos(a)*r,.8+rand()*.75,.45+rand()*.7,.9,rand()*.30,rand()*TAU,(rand()-.5)*.45,c)}
 }
 for(let i=0;i<60;i++){let x=rand()*52-26,z=rand()*46-23;if(avoid(x,z)){continue;}const s=.10+rand()*.15;add(stones,x,s*.42,z,s*1.35,s*.65,s,0,rand()*TAU,0,i%3?0xb7bd9b:0xcad3b0);}
 // Landmark fences, bridges, dock and boardwalk. Batching timber makes them inexpensive.
 function post(x,z,h=.68){add(wood,x,h/2,z,.17,h,.17);add(lightWood,x,h+.045,z,.23,.09,.23);}
 function fence(x1,z1,x2,z2,spacing=1.1){
   const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),n=Math.ceil(len/spacing),ang=Math.atan2(dx,dz);
   for(let i=0;i<=n;i++)post(x1+dx*i/n,z1+dz*i/n,.67);
   add(wood,(x1+x2)/2,.32,(z1+z2)/2,.105,.14,len,0,ang);add(lightWood,(x1+x2)/2,.56,(z1+z2)/2,.08,.105,len,0,ang);
 }
 fence(-10.2,9.5,-10.2,16.9);fence(-10.2,16.9,-3.8,16.9);fence(-7.3,9.55,-4.0,9.55);
 // Bridge surface follows local east stream crossing (z=-5) above the water.
 for(let i=0;i<18;i++)add(i%3?wood:lightWood,17.1+i*.35,.105,-5.15,.34,.19,2.77);
 for(let i=0;i<6;i++)for(const z of [-6.5,-3.80]){const x=17.15+i*1.12;post(x,z,.78);}
 for(const z of [-6.5,-3.80]){add(wood,20.0,.76,z,6.05,.10,.13);add(lightWood,20.0,.45,z,6.05,.095,.095);}
 // East fishing dock with pale boards, mooring posts, lobster basket and colorful float.
 for(let i=0;i<17;i++)add(i%3?wood:lightWood,22.0+i*.29,.12,11.38,.29,.26,2.10);
 for(let i=0;i<5;i++){for(const z of [10.33,12.43])post(22.2+i*.99,z,.63);}
 add(wood,26.75,.39,11.38,.14,.12,2.0);
 // Little beached boat with a tapered hull, oars and a canvas sail.
 const boat=group(scene,27.0,-.56,14.4);boat.rotation.y=-.23;
 const hull=sphere(boat,1.0,0xb78050,0,.12,0,13,7);hull.scale.set(.55,.32,1.6);const insideHull=sphere(boat,.87,0x795b43,0,.33,0,12,6);insideHull.scale.set(.51,.13,1.27);
 box(boat,.73,.11,.15,0xe5ca95,0,.38,-.49);box(boat,.73,.11,.15,0xe5ca95,0,.38,.48);
 box(boat,.11,.08,1.32,0xc0a071,.71,.29,0).rotation.y=.65;
 // Round decorative fountain: a distinctive plaza landmark offset from the spawn point.
 const f=group(scene,2.98,0,-1.0);shadow(f,0,0,1.0,1);
 cyl(f,1.03,1.12,.20,0xbdb9a4,0,.12,0,24);cyl(f,.9,1.03,.22,0xdedbc8,0,.30,0,24);
 cyl(f,.80,.80,.018,0x88cbd2,0,.414,0,24);cyl(f,.89,.89,.08,0xf2eee0,0,.44,0,24);
 cyl(f,.16,.29,.52,0xc2b7a3,0,.70,0,12);cyl(f,.43,.26,.12,0xe1d6be,0,.98,0,22);cyl(f,.36,.36,.025,0x9cdad7,0,1.05,0,22);
 const waterDrops=[];for(let i=0;i<8;i++){const a=i*TAU/8,drop=sphere(f,.038,0xd4f7ed,Math.sin(a)*.32,.81,Math.cos(a)*.32,7,5);waterDrops.push({m:drop,a});}
 // Formal small floral planters frame the plaza, and two wooden stools.
 for(const [x,z]of [[-3.1,-1.7],[-2.8,1.75],[3.2,2.75]]){
   const p=group(scene,x,0,z);box(p,.98,.30,.70,0xd4b389,0,.15,0);box(p,.83,.08,.57,0x88674b,0,.33,0);
   for(let j=0;j<5;j++){const x2=x-.35+j*.17;add(stems,x2,.52,z,.9,.95,.9);add(blossoms,x2,.69,z,.105,.05,.105,0,0,0,[0xffd0b1,0xeeb7bc,0xf4eeaf][j%3]);}
 }
 // Market stalls and workshop supplies. Vary silhouettes and striped fabric.
 function stall(x,z,roof,accent){
   const p=group(scene,x,0,z);shadow(p,0,0,1.5,.9);
   for(const a of [-1,1])for(const b of [-1,1])box(p,.13,1.72,.13,0x8d664c,a*.89,.86,b*.55);
   box(p,1.79,.16,1.22,0xd5a36d,0,.72,0);box(p,1.71,.56,.14,0xb58959,0,.39,.57);
   for(let i=0;i<7;i++){const stripe=box(p,.28,.105,1.5,i%2?roof:accent,-.84+i*.28,1.80,0);stripe.rotation.x=.12;box(p,.28,.15,.13,i%2?roof:accent,-.84+i*.28,1.68,.74);}
   for(let i=0;i<5;i++)sphere(p,.15,[0xf4b95d,0xf38f73,0x9ac77d][i%3],-.65+i*.31,.94,.06,9,6);
 }
 stall(10.3,-10.25,0xbb7a75,0xf6dfb4);stall(15.7,-12.1,0x729f91,0xf2e5b5);
 stall(-14.6,-14.5,0x9892bd,0xf5dfb8);
 // Camp circle in meadow with stumps and a ring of pale stones.
 const camp=group(scene,-18.5,0,9.7);shadow(camp,0,0,1.3,1);
 for(let i=0;i<9;i++){const a=i*TAU/9;ico(camp,.19,0xc2b69d,Math.cos(a)*.63,.12,Math.sin(a)*.63);}
 const log=box(camp,.18,.16,.92,0x94613c,0,.12,0);log.rotation.y=.72;
 const log2=box(camp,.18,.16,.92,0x95673f,0,.15,0);log2.rotation.y=-.72;
 const flame=cone(camp,.19,.52,0xf4bf65,0,.34,0,7);const flameCore=cone(camp,.12,.32,0xffe2a2,0,.29,.02,6);
 for(let i=0;i<3;i++){const a=i*TAU/3+.30,p=group(camp,Math.sin(a)*1.25,0,Math.cos(a)*1.25);cyl(p,.30,.36,.4,0x98724e,0,.2,0,10);cyl(p,.29,.29,.045,0xd8bc80,0,.42,0,10);}
 function sign(x,z,name,rot=0){
   const g=group(scene,x,0,z);g.rotation.y=rot;box(g,.12,1.22,.12,0x8d6a49,0,.61,0);box(g,1.0,.36,.11,0xd7b987,0,1.12,0);box(g,.89,.045,.13,0x9e7756,0,1.32,0);label(g,name,1.55,'#62573e','#fff4d8',.72);
 }
 sign(-3.2,-4.0,'Лес ↑');sign(7.5,-6.3,'Рынок →');sign(-1.5,9.9,'Ферма ↓');sign(16.1,8.0,'Причал →');sign(-15,5.1,'Луг ↓');
 // Build instanced batches after planting; no hundreds of separate draw calls for grass and timber.
 for(const [key,b] of batches){
   if(!b.items.length)continue;const inst=new THREE.InstancedMesh(b.geo,b.mat,b.items.length);b.mesh=inst;
   for(let i=0;i<b.items.length;i++){const[x,y,z,sx,sy,sz,rx,ry,rz,color]=b.items[i];tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();inst.setMatrixAt(i,tmp.matrix);if(color!==null)inst.setColorAt(i,new THREE.Color(color));}
   inst.computeBoundingSphere();scene.add(inst);
 }
 const seasonPalette={
  spring:{leaf:[0x70b56e,0],pine:[0x579b74,0],grass:[0x73a661,0],blossoms:[0xf8d4c7,0]},
  summer:{leaf:[0x92ba66,.24],pine:[0x6da778,.14],grass:[0xa5bc6b,.35],blossoms:[0xffd79c,.15]},
  autumn:{leaf:[0xdba659,.8],pine:[0x9f9b5b,.38],grass:[0xc3b272,.78],blossoms:[0xe9b58e,.55]},
  winter:{leaf:[0xc5d8ce,.77],pine:[0xbbd7d0,.62],grass:[0xe2e8d0,.85],blossoms:[0xe2d6d7,.7]}
 };
 let currentSeason='spring';
 function setSeason(season){
   if(!seasonPalette[season]||season===currentSeason)return;currentSeason=season;
   for(const [key,[color,mix]] of Object.entries(seasonPalette[season])){
     const b=batches.get(key);if(!b?.mesh)continue;const tint=new THREE.Color(color);
     for(let i=0;i<b.items.length;i++){const base=b.items[i][9];if(base===null)continue;b.mesh.setColorAt(i,new THREE.Color(base).lerp(tint,mix));}
     if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true;
   }
 }
 return {setSeason,update(t){for(const d of waterDrops){const u=((t*.65+d.a/TAU)%1);d.m.position.set(Math.sin(d.a)*(.15+u*.36),.59+Math.sin(u*Math.PI)*.52,Math.cos(d.a)*(.15+u*.36));}flame.scale.y=1+.09*Math.sin(t*7);flameCore.scale.y=1+.14*Math.sin(t*9);},obstacles:[{x:2.98,z:-1,r:1.04},{x:10.3,z:-10.25,r:.95},{x:15.7,z:-12.1,r:.95},{x:-14.6,z:-14.5,r:.95},{x:-18.5,z:9.7,r:.7}]};
}

