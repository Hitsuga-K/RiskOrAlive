// RiskOrAlive — handcrafted, original low-poly Three.js village renderer.
// All character maps are embedded or painted locally. No network is required.
import * as THREE from 'three';
import {ISLAND,waterBlocked,buildTerrain,decorateIsland,shadowTexture,leafLobeGeometry,pineTierGeometry} from './world-art.js';
import {rules} from './simulation.js';
import {createCastFactory} from './characters.js';

const TAU = Math.PI * 2;
const TREE_POINTS = [[-10,-9],[-10,-2],[-9,8],[-1,-10],[10,-7],[10,8],[4,10],[-9,3],[-21,-12],[-18,-16],[-16,-6],[-20,-3],[-14,-18],[-10,-16],[-7,-17],[-2,-16],[-22,10],[-18,17],[-14,14],[-11,19],[3,17],[16,16],[13,-16],[18,-17]];
const ROCK_POINTS = [[-10,5],[0,-9],[9,-4],[2,9],[-21,-9],[-15,-16],[-22,1],[-19,12],[-12,19],[5,18],[19,15],[17,-15]];
const NPCS = [
  {id:'mira', name:'Мира', x:4.6,z:-5.5,leisure:[.4,2.4],home:[4,-8.1],outfit:0xb76f86,hair:0x754b36,skin:0xffd9ba,style:'hat'},
  {id:'rowan',name:'Роуэн',x:-12.2,z:-8.8,leisure:[-7,0],home:[-12.3,-11.5],outfit:0x4f9080,hair:0x49392f,skin:0xe9b692,style:'hair'},
  {id:'finn',name:'Финн',x:6,z:5,leisure:[6.8,2.6],home:[-7.3,-7],outfit:0xd9a94f,hair:0x8e532e,skin:0xf6c29d,style:'cap'},
  {id:'luna',name:'Луна',x:-16,z:-13,leisure:[-15.5,4.6],home:[-14.6,-14.5],outfit:0x9b85b4,hair:0x644d55,skin:0xf1c8b3,style:'flower'},
  {id:'iris',name:'Ирис',x:15,z:-9,leisure:[4.2,3.8],home:[15.7,-12.1],outfit:0xe5a581,hair:0x514039,skin:0xd79c77,style:'chef'},
  {id:'oren',name:'Орен',x:21,z:10.2,leisure:[9.5,3.7],home:[22.3,11.05],outfit:0x5c8bb4,hair:0xa37752,skin:0xe4b28f,style:'fisher'},
];
// The simulation is the single source of opening hours. At 23:00 the village goes indoors.
function scheduleFor(npc,minute){
  const hours=rules.shopHours[npc.id]??{open:360,close:1320};
  if(minute<hours.open||minute>=1380)return {status:'home',visible:false,x:npc.home[0],z:npc.home[1]};
  if(minute<hours.close)return {status:'work',visible:true,x:npc.x,z:npc.z};
  return {status:'leisure',visible:true,x:npc.leisure[0],z:npc.leisure[1]};
}
const LAND_SHAPE=ISLAND;
const COLORS = { grass:0x90be79, turf:0xa2ca86, path:0xe9d0a6, soil:0xa76e4d, wet:0x79503b, water:0x78c3c5, ocean:0x88c8d3, wood:0x956b4b, cream:0xffdfb1 };
const clamp = (n,l,h)=>Math.max(l, Math.min(h,n));
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
const random = (()=>{let s=739321;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
const inPolygon = (x,z, points=LAND_SHAPE) => {
  let yes=false; for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,zi]=points[i], [xj,zj]=points[j];
    if (((zi>z)!=(zj>z)) && x < (xj-xi)*(z-zi)/(zj-zi)+xi) yes=!yes;
  } return yes;
};
export function createWorld(container, hooks={}) {
  if (!container) throw new Error('Для мира нужен контейнер');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'low-power', preserveDrawingBuffer:false});
  } catch(e) {
    hooks.onError?.('WebGL недоступен. Для 3D-мира необходим браузер или устройство с поддержкой WebGL.');
    let fallbackMinute=480,fallbackPosition={x:0,z:0};
    return {setState(state){if(Number.isFinite(state?.minute))fallbackMinute=state.minute;},dispose(){},move(){},getPosition(){return {...fallbackPosition}},setPosition(x,z){fallbackPosition={x,z}},adjustZoom(){},setQuality(){},interactNearest(){return false},getNearest(){return null},getNpcLocations(){return NPCS.map(n=>({id:'npc:'+n.id,key:n.id,name:n.name,...scheduleFor(n,fallbackMinute)}))},setPaused(){},setOccluded(){},playAction(){return false}};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  renderer.domElement.style.display='block';
  renderer.domElement.style.width='100%';
  renderer.domElement.style.height='100%';
  renderer.domElement.style.touchAction='none';
  renderer.domElement.setAttribute('aria-label','Трёхмерная деревня. Для движения нажмите на землю или WASD, для действия нажмите E.');
  renderer.domElement.tabIndex=0;
  container.appendChild(renderer.domElement);
  const scene=new THREE.Scene();
  scene.background = new THREE.Color(0x9ed4de);
  scene.fog=new THREE.Fog(0x9ed4de,58,112);
  const camera = new THREE.OrthographicCamera(-12,12,10,-10,.1,150);
  const hemi = new THREE.HemisphereLight(0xfff7df,0x8eab9b,1.9);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffe8cb,2.1);sun.position.set(-16,25,11);scene.add(sun);
  const materials=new Map(), geometries=new Map(), textures=[];
  const material=(color,opts={})=>{
    const key=JSON.stringify([color,opts]); if(!materials.has(key)) materials.set(key,new THREE.MeshLambertMaterial({color,...opts}));
    return materials.get(key);
  };
  const geometry=(kind,...arg)=>{const key=kind+arg.join(',');if(!geometries.has(key)){
    let g; if(kind==='box') g=new THREE.BoxGeometry(...arg);
    else if(kind==='sphere') g=new THREE.SphereGeometry(...arg);
    else if(kind==='cone') g=new THREE.ConeGeometry(...arg);
    else if(kind==='cylinder') g=new THREE.CylinderGeometry(...arg);
    else if(kind==='ico') g=new THREE.IcosahedronGeometry(...arg);
    else if(kind==='circle') g=new THREE.CircleGeometry(...arg);
    else if(kind==='plane') g=new THREE.PlaneGeometry(...arg);
    else throw new Error('Unknown geometry '+kind);
    geometries.set(key,g);
  }return geometries.get(key);};
  const group=(parent,x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;};
  const mesh=(parent,geo,color,x=0,y=0,z=0,opts={})=>{
    const m=new THREE.Mesh(geo,material(color,opts)); m.position.set(x,y,z);parent.add(m);return m;
  };
  const box=(p,w,h,d,c,x=0,y=0,z=0)=>mesh(p,geometry('box',w,h,d),c,x,y,z);
  const sphere=(p,r,c,x=0,y=0,z=0,sw=12,sh=8)=>mesh(p,geometry('sphere',r,sw,sh),c,x,y,z);
  const cone=(p,r,h,c,x,y,z,n=7)=>mesh(p,geometry('cone',r,h,n),c,x,y,z);
  const cyl=(p,rt,rb,h,c,x,y,z,n=8)=>mesh(p,geometry('cylinder',rt,rb,h,n),c,x,y,z);
  const ico=(p,r,c,x,y,z,n=0)=>mesh(p,geometry('ico',r,n),c,x,y,z);
  const softTex=shadowTexture();textures.push(softTex);const softMat=new THREE.MeshBasicMaterial({color:0x375846,map:softTex,transparent:true,opacity:.43,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});materials.set('soft-shadow',softMat);
  const shadow=(p,x,z,r=1,sz=.80)=>{
    const m=new THREE.Mesh(geometry('plane',1,1),softMat);m.position.set(x,.04,z);p.add(m);m.rotation.x=-Math.PI/2;m.scale.set(r*2.7,r*2.7*sz,1);return m;
  };
  const surface=(parent,pts,color,y)=>{
    const shape=new THREE.Shape();pts.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
    const g=new THREE.ShapeGeometry(shape);geometries.set('shape'+geometries.size,g);
    const m=mesh(parent,g,color,0,y,0);m.rotation.x=-Math.PI/2;return m;
  };
  const terrainArt=buildTerrain({scene,geometry,material,geometries,materials,textures,mesh});
  // Paving geometry is layered over the hand-painted plaza.
  for(let i=0;i<20;i++){const a=i*TAU/20,r=3.0;const stone=mesh(scene,geometry('circle',.23,7),0xc7c5ad,Math.cos(a)*r,.026,-.5+Math.sin(a)*r,{polygonOffset:true,polygonOffsetFactor:-4});stone.rotation.x=-Math.PI/2;stone.scale.set(1.2,.7,1);}
  const targets=new Map();const pickables=[];const blockers=[];
  const register=(id,obj,x,z,r=1,block=0)=>{
    obj.userData.action=id;targets.set(id,{id,obj,x,z,r,enabled:true});
    pickables.push(obj);if(block>0)blockers.push({x,z,r:block,id});
  };
  // World-space labels scale reasonably on phone and desktop and are fully offline.
  function label(parent,text,y,color='#314941',bg='#fff8e9',scale=.82) {
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=80;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const rounded=(x,y,w,h,r)=>{ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();};
    rounded(10,9,236,58,22);ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle='#d5b993';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle=color;ctx.font='bold 33px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,40,220);
    const tx=new THREE.CanvasTexture(canvas);tx.colorSpace=THREE.SRGBColorSpace;textures.push(tx);
    const mat=new THREE.SpriteMaterial({map:tx,depthTest:false,depthWrite:false,transparent:true});materials.set('label'+materials.size,mat);
    const s=new THREE.Sprite(mat);s.position.set(0,y,0);s.scale.set(scale*2.35,scale*.73,1);s.renderOrder=15;parent.add(s);return s;
  }
  // Architecture: primitive meshes, bespoke roofs, windows and doors.
  function gable(p,w,d,h,baseY,clr){
    const verts=new Float32Array([-w/2,baseY,-d/2,w/2,baseY,-d/2,0,baseY+h,-d/2,
      -w/2,baseY,d/2,w/2,baseY,d/2,0,baseY+h,d/2]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(verts,3));
    g.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3]);g.computeVertexNormals();geometries.set('roof'+geometries.size,g);
    return mesh(p,g,clr,0,0,0,{side:THREE.DoubleSide});
  }
  function windowAt(p,x,y,z,clr=0xffe6aa){
    box(p,.79,.78,.08,0x76513b,x,y,z);
    box(p,.58,.58,.09,clr,x,y,z+.035);
    box(p,.055,.61,.09,0xb08b60,x,y,z+.10);
    box(p,.60,.055,.09,0xb08b60,x,y,z+.1);
    box(p,.88,.10,.19,0xf1dfb8,x,y-.43,z+.09);
  }
  function house(x,z,wall,roof,name,id,market=false){
    const p=group(scene,x,0,z);shadow(p,0,0,2.2,1.05);
    box(p,3.8,.24,3.1,0xc4b394,0,.12,0);for(let i=0;i<8;i++){box(p,.40,.12,.17,i%3?0xd4c0a3:0xbfa687,-1.55+i*.44,.19,1.52);}
    box(p,3.4,2.1,2.7,wall,0,1.21,0);
    gable(p,4.05,3.30,1.18,2.25,roof);
    // Overlapping ceramic shingles and painted eaves, not texture-only roofs.
    const tiles=new THREE.InstancedMesh(geometry('box',.44,.07,.37),material(0xffffff),80),td=new THREE.Object3D();let ti=0;for(const side of [-1,1])for(let row=0;row<5;row++){const u=(row+.43)/5;const xx=side*1.98*u,yy=3.45-1.18*u;for(let i=0;i<8;i++){td.position.set(xx,yy,-1.43+i*.41+(row%2)*.045);td.rotation.z=-side*Math.atan2(1.18,2.025);td.updateMatrix();tiles.setMatrixAt(ti,td.matrix);tiles.setColorAt(ti++,new THREE.Color(roof).multiplyScalar([.94,1.02,1.08,.98][(row+i)%4]));}}p.add(tiles);
    box(p,3.88,.12,.20,0xe3c7a2,0,2.20,1.43);
    // Roof ridge and decorative stripes.
    box(p,.14,.12,3.38,0xc9956c,0,3.41,0);
    for(const s of [-1,1]) {
      box(p,.1,.16,3.43,0x8a6148,s*2.02,2.25,0);
      box(p,.15,2.05,.15,0x9a7957,s*1.59,1.20,1.38);
    }
    for(let i=0;i<5;i++){
      const side=i<3?-1:1, u=i<3?(i+1)/4:(i-2)/3;
      const roofline=box(p,.055,.07,3.35,0xc18a6b,side*1.95*u,3.42-1.16*u,0);roofline.rotation.z=-side*Math.atan2(1.18,2.02);
    }
    box(p,.84,1.38,.13,0x77513d,0,.83,1.405);
    const arch=cyl(p,.43,.43,.13,0x77513d,0,1.52,1.42,14);arch.rotation.x=Math.PI/2;
    box(p,.62,1.19,.15,market?0x4b7f81:0x9d694b,0,.82,1.45);
    sphere(p,.065,0xeccd8d,.20,.82,1.57,8,6);
    box(p,1.12,.15,.65,0xbda387,0,.075,1.67);
    windowAt(p,-1.03,1.28,1.43);windowAt(p,1.03,1.28,1.43);
    for(const xw of [-1.03,1.03]){for(const side of [-1,1])box(p,.16,.72,.10,market?0x729b8b:0x9ca884,xw+side*.49,1.27,1.49);box(p,.82,.22,.28,0xb68761,xw,.74,1.63);for(let i=0;i<3;i++){sphere(p,.105,0x68a96f,xw-.25+i*.25,.89,1.63,8,6);sphere(p,.081,[0xf4c5a1,0xf5df9b,0xf4b4b1][i],xw-.25+i*.25,1.01,1.67,8,5);}}
    const sideWindow=group(p,1.73,1.26,-.30);sideWindow.rotation.y=Math.PI/2;windowAt(sideWindow,0,0,0);
    box(p,.46,.98,.46,0x95735a,.91,2.99,-.48);box(p,.58,.14,.58,0xb99779,.91,3.51,-.48);
    if(market){
      box(p,3.37,.14,.82,0xdbb57d,0,1.98,1.77);
      for(let i=0;i<7;i++)box(p,.47,.21,.9,i%2?0xf9dfae:0xc57964,-1.42+i*.47,1.93,1.78);
      box(p,.78,.54,.67,0x99744f,-1.1,.28,2.05);box(p,.7,.07,.63,0xe2bb77,-1.1,.58,2.05);
      for(let i=0;i<4;i++)sphere(p,.18,0xe1a550,-1.33+i*.15,.72,2.04,8,6);
      label(p,name,3.91,'#5d4434','#fff0cb',.92);
    }else{
      box(p,.11,.73,.11,0x866347,-2.03,.39,1.66);box(p,.55,.31,.38,0xa66052,-2.03,.88,1.66);
      label(p,name,3.91,'#5d4434','#fff0cb',.92);
    }
    // Smaller approximate collision footprint, leaving space at the front door.
    if(id)register(id,p,x,z,2.20,1.82);else blockers.push({x,z,r:1.75,id:'shop'});
    return p;
  }
  house(-7.3,-7.0,0xf1d1a1,0xb86c50,'Дом','home');
  house(4.0,-8.1,0xe6d7b5,0x668d82,'Лавка семян','shop',true);
  // Farm: 18 beds, two garden zones, four visibly distinct crops.
  const plots=[];
  function makeCrop(crops,type){
    crops.clear();
    for(const [a,b] of [[-.43,-.35],[.37,-.33],[0,.32]]){
      const plant=group(crops,a,0,b);
      if(type==='turnip'){
        const bulb=sphere(plant,.26,0xf4ddc6,0,.15,0,11,8);bulb.scale.set(1,.77,1);
        const tint=sphere(plant,.23,0xcb8d9d,0,.23,0,10,7);tint.scale.set(.93,.38,.95);
      }else if(type==='carrot'){
        const root=cone(plant,.13,.32,0xf29a4a,0,.13,0,9);root.rotation.z=Math.PI;
        const top=sphere(plant,.128,0xf7a94c,0,.275,0,10,6);top.scale.y=.48;
      }else if(type==='berry'){
        for(let i=0;i<4;i++){const t=i*TAU/4;sphere(plant,.17,0x7ab570,Math.sin(t)*.14,.20+((i%2)*.05),Math.cos(t)*.14,9,6);sphere(plant,.079,0xcf5872,Math.sin(t)*.21,.26,Math.cos(t)*.20,8,5);}
      }else if(type==='frostroot'){
        const root=sphere(plant,.225,0xd7f0f3,0,.14,0,10,7);root.scale.set(.84,1.15,.84);
        const crown=sphere(plant,.19,0xc0e5e9,0,.245,0,10,7);crown.scale.set(.92,.44,.92);
        const tip=cone(plant,.095,.135,0xf2fbf6,0,.022,0,8);tip.rotation.z=Math.PI;
      }
      for(let k=0;k<4;k++){
        const angle=k*TAU/4;const leaf=sphere(plant,.15,type==='frostroot'?(k%2?0xaacdcf:0x81b3bc):(k===1?0x82bd70:0x4f985e),Math.sin(angle)*.10,.36,Math.cos(angle)*.10,9,6);
        leaf.scale.set(type==='frostroot'?.42:.52,type==='carrot'?1.65:type==='frostroot'?1.34:1.13,.63);leaf.rotation.z=Math.sin(angle)*.53;leaf.rotation.x=Math.cos(angle)*.45;
      }
    }
  }
  for(let idx=0;idx<18;idx++){
    const area=idx<9?0:1,local=idx%9,i=local%3,j=Math.floor(local/3),x=(area?-9:-5)+i*2,z=(area?11:3)+j*2,p=group(scene,x,0,z);
    // Invisible clickable cell over naturally green, untilled terrain; no permanent grid.
    const hit=mesh(p,geometry('plane',1.85,1.85),0xffffff,0,.056,0,{transparent:true,opacity:0,depthWrite:false});hit.rotation.x=-Math.PI/2;
    const bed=group(p);box(bed,1.73,.075,1.69,0x795b43,0,.039,0);shadow(bed,0,0,.76,.76);
    const soil=box(bed,1.61,.12,1.55,COLORS.soil,0,.083,0);
    for(let k=0;k<4;k++)box(bed,1.47,.023,.085,0xb28459,0,.152,-.56+.37*k);
    const crops=group(bed,0,.154,0);crops.visible=false;bed.visible=false;
    plots.push({soil,crops,bed,type:null});register('plot:'+idx,p,x,z,.7);
  }
  const fencePost=(x,z)=>{box(scene,.16,.75,.16,0xa47c51,x,.37,z);box(scene,.22,.11,.22,0xe1b87c,x,.78,z);};
  for(let k=0;k<7;k++){fencePost(-7,1.9+k*1.08);fencePost(-6.9+k*1.08,8.65);}
  box(scene,.09,.13,6.45,0xc79a61,-7,.41,5.15);box(scene,.09,.13,6.45,0xc79a61,-7,.66,5.15);
  box(scene,6.45,.13,.09,0xc79a61,-3.65,.41,8.65);box(scene,6.45,.13,.09,0xc79a61,-3.65,.66,8.65);
  const crate=group(scene,-6.8,0,1.3);box(crate,.82,.59,.65,0xb0804e,0,.31,0);box(crate,.86,.10,.69,0xd3a576,0,.66,0);
  // Watering pond surrounded by smooth stones and wild reeds.
  const pond=group(scene,8.35,0,.1);
  const oval=(r,clr,y,sx,sz)=>{const m=mesh(pond,geometry('circle',r,28),clr,0,y,0,{polygonOffset:true,polygonOffsetFactor:-3});m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);return m;};
  oval(1,0xd3bd95,.023,2.22,1.68);oval(1,0x64b9be,.035,1.99,1.46);oval(1,0x7ecbd0,.04,1.73,1.25);
  for(let i=0;i<9;i++){
    const a=i/9*TAU;const rock=ico(pond,.23+(i%3)*.04,0xc0b29d,2.12*Math.cos(a),.13,1.52*Math.sin(a),0);rock.scale.y=.57;
  }
  for(const [x,z] of [[1.63,.65],[-1.42,-.8],[.9,1.18]]) {
    for(let k=0;k<4;k++){const reed=cyl(pond,.028,.034,.36+.13*k,0x709a58,x+k*.09,.18+.065*k,z+.09*Math.sin(k));reed.rotation.z=(k-1)*.09;}
    const pad=mesh(pond,geometry('circle',.19,7),0x5b9c68,x*.66,.048,z*.65);pad.rotation.x=-Math.PI/2;
  }
  label(pond,'Пруд',.73,'#316d70','#e9f9ee',.58);register('pond',pond,8.35,.1,2.20,1.58);
  // Sculpted village trees: a curved trunk, forked boughs and asymmetrical leaf clumps.
  // Canopies/branches use a handful of instanced draws per tree, including their seasonal palettes.
  const resourceMeshes=new Map(),treeColorBatches=[];
  const oakGeo=leafLobeGeometry(),tuftGeo=leafLobeGeometry('small'),coniferGeo=pineTierGeometry();
  geometries.set('oak-lobe',oakGeo);geometries.set('oak-tuft',tuftGeo);geometries.set('conifer-tier',coniferGeo);
  const barkGeo=(()=>{
    const rings=[[0,.35,0,0],[.15,.33,.01,0],[.52,.245,.025,-.025],[.94,.19,-.015,-.015],[1.35,.15,-.065,.01],[1.78,.11,-.04,.035],[2.25,.072,.10,.01]],verts=[],cols=[],idx=[],n=12;
    for(let i=0;i<rings.length;i++){const[y,r,cx,cz]=rings[i];for(let j=0;j<=n;j++){const a=j/n*TAU,w=1+.09*Math.sin(a*5+i*.38);verts.push(cx+Math.sin(a)*r*w,y,cz+Math.cos(a)*r*w);
      const shade=.77+.14*Math.sin(a*3+1.6)+.06*Math.cos(a*7+i*.8)+i*.018;cols.push(shade*1.04,shade*.94,shade*.87);}}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setIndex(idx);g.computeVertexNormals();return g;
  })();geometries.set('curved-bark',barkGeo);
  const barkMat=material(0xa9825d,{vertexColors:true}),leafMat=material(0xffffff,{vertexColors:true}),branchGeo=geometry('cylinder',.072,.125,1,9);
  const branchMatrix=new THREE.Object3D(),branchAxis=new THREE.Vector3(0,1,0),branchDir=new THREE.Vector3();
  function treeBranches(parent,segments){const m=new THREE.InstancedMesh(branchGeo,material(0xffffff),segments.length);
    for(let i=0;i<segments.length;i++){const [a,b,size,c]=segments[i];branchDir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=branchDir.length();
      branchMatrix.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);branchMatrix.quaternion.setFromUnitVectors(branchAxis,branchDir.normalize());branchMatrix.scale.set(size,length,size);branchMatrix.updateMatrix();m.setMatrixAt(i,branchMatrix.matrix);m.setColorAt(i,new THREE.Color(c));}
    parent.add(m);return m;
  }
  function leafBatch(parent,geo,entries,type){
    const inst=new THREE.InstancedMesh(geo,leafMat,entries.length),d=new THREE.Object3D(),colors=[];
    for(let i=0;i<entries.length;i++){const [x,y,z,sx,sy,sz,rx,ry,rz,color]=entries[i];
      d.position.set(x,y,z);d.scale.set(sx,sy,sz);d.rotation.set(rx,ry,rz);d.updateMatrix();inst.setMatrixAt(i,d.matrix);
      const c=new THREE.Color(color);colors.push(c);inst.setColorAt(i,c);}
    inst.computeBoundingSphere();parent.add(inst);treeColorBatches.push({mesh:inst,colors,type});return inst;
  }
  const ringsA=new THREE.RingGeometry(.14,.155,18),ringsB=new THREE.RingGeometry(.26,.276,22);geometries.set('stump-ring-a',ringsA);geometries.set('stump-ring-b',ringsB);
  TREE_POINTS.forEach(([x,z],i)=>{
    const p=group(scene,x,0,z),seed=i*137.618,time=i*.57,size=.89+((i*37)%9)*.041;shadow(p,0,0,1.30*size,.84);
    const stump=group(p);stump.scale.setScalar(size);
    cyl(stump,.27,.39,.33,0x97714d,0,.165,0,11);cyl(stump,.265,.265,.033,0xdbc38b,0,.337,0,15);
    for(const g of [ringsA,ringsB]){const r=mesh(stump,g,0x9e7956,0,.359,0);r.rotation.x=-Math.PI/2;}
    const live=group(p);live.scale.setScalar(size);live.rotation.y=seed%TAU;
    const trunk=new THREE.Mesh(barkGeo,barkMat);live.add(trunk);
    const rootSegments=[];
    for(let k=0;k<6;k++){const a=k*TAU/6+.19,r=.52+.11*Math.sin(k*2.7+time);rootSegments.push([[0,.35,0],[Math.sin(a)*r,.055,Math.cos(a)*r],1.28,k%2?0xa5805a:0x94734e]);}
    const isPine=i%3!==0&&i>=8&&i%2===0;
    if(isPine){
      for(let k=0;k<5;k++){const a=k*TAU/5;rootSegments.push([[.02,.92+k*.14,0],[Math.sin(a)*.53,1.42+k*.15,Math.cos(a)*.53],.65,0x9b7752]);}
      const entries=[],pals=[0x4c866a,0x639a77,0x70a47a,0x86b28a,0x99be92];
      for(let k=0;k<5;k++){const r=1.10-k*.177,lean=.065*k;
        entries.push([lean,1.39+k*.49,.04*Math.sin(k*2.1+time),r,.91-k*.07,r*.93,.035*Math.sin(k+time),k*.52+time,-.04,pals[k]]);}
      treeBranches(live,rootSegments);leafBatch(live,coniferGeo,entries,'pine');
    }else{
      // Three branching canopy silhouettes: a broad spreading oak, an asymmetrical orchard
      // tree and a taller clustered birch-like tree. Fruit trees remain visually recognizable.
      const variant=i%3===0?1:i%4===0?2:0;
      const shape=variant===1?
        [[-.69,2.25,.09,.75,.66,.72],[.64,2.37,-.10,.82,.72,.72],[-.12,2.85,.30,.78,.70,.70],[.08,2.84,-.63,.65,.59,.63],[.11,3.21,-.08,.61,.60,.59],[.83,2.58,.42,.49,.43,.48]]:
        variant===2?
        [[-.35,2.07,.27,.64,.65,.59],[.54,2.46,.06,.58,.68,.62],[-.28,2.87,-.39,.69,.70,.62],[.25,3.24,.14,.67,.67,.59],[-.15,3.51,-.08,.53,.52,.52],[.56,2.80,-.48,.46,.53,.44]]:
        [[-.83,2.30,-.04,.85,.67,.73],[.70,2.36,.14,.88,.72,.81],[.14,2.68,-.63,.84,.71,.67],[-.39,2.88,.28,.84,.75,.72],[.31,3.14,-.02,.73,.60,.69],[-.8,2.60,.53,.53,.50,.52],[.90,2.66,-.41,.57,.53,.51]];
      const pal=i%3===0?[0x83a85e,0x719b58,0xacc579,0x92b46e,0xadc47e]:[0x659864,0x79a96c,0x97be77,0x6da269,0x9cbd77];
      const main=shape.map((s,j)=>{const a=j*.91+time;return[s[0],s[1]+.045*Math.sin(a),s[2],s[3],s[4],s[5],.15*Math.sin(a),a,.13*Math.cos(a*1.2),pal[(j*3+i)%pal.length]];});
      for(let j=0;j<4;j++){const b=shape[j];rootSegments.push([[.025,1.14+j*.13,-.025],[b[0]*.91,b[1]-.30,b[2]*.94],.79+j*.055,j%2?0xa07a55:0x886b4c]);}
      treeBranches(live,rootSegments);leafBatch(live,oakGeo,main,'leaf');
      const tufts=[];
      for(let j=0;j<shape.length;j++){const a=j*2.37+time,c=shape[j],r=.25+.07*Math.sin(a*2);
        // Uneven scalloped silhouettes and smaller sunlit clumps atop wandering boughs.
        tufts.push([c[0]+Math.sin(a)*c[3]*.71,c[1]+c[4]*.55,c[2]+Math.cos(a)*c[5]*.61,r*1.2,r*.92,r,.22,a,.16,pal[(j+2)%pal.length]]);
        if(j%2===0)tufts.push([c[0]+Math.cos(a)*c[3]*.56,c[1]-.28,c[2]+Math.sin(a)*c[5]*.66,r*.95,r*.82,r,.14,a,.21,pal[j%pal.length]]);
      }
      leafBatch(live,tuftGeo,tufts,'leaf');
      if(i%3===0){
        const fruit=new THREE.InstancedMesh(geometry('sphere',.10,9,6),material(0xffffff),9),d=new THREE.Object3D();
        for(let j=0;j<9;j++){const a=j*TAU/9+.15;d.position.set(Math.sin(a)*(1.00+.06*Math.sin(j)),2.15+.25*(j%3),Math.cos(a)*(.92+.10*Math.sin(j*3)));d.scale.set(.94,1.12,.96);d.rotation.set(.1,a,.18);d.updateMatrix();fruit.setMatrixAt(j,d.matrix);fruit.setColorAt(j,new THREE.Color(j%2?0xecaa5f:0xd77969));}live.add(fruit);
      }
    }
    register('tree:'+i,p,x,z,1.08,.58);resourceMeshes.set('tree:'+i,{live,spent:stump});stump.visible=false;
  });
  ROCK_POINTS.forEach(([x,z],i)=>{
    const p=group(scene,x,0,z);shadow(p,0,0,.72,.68);const live=group(p);
    for(let j=0;j<3;j++){const s=.54-j*.14,r=ico(live,s,[0x9eaead,0xc1c5b5,0xadbbb1][j],j*.25-.16,s*.51,(j%2)*.23,1);r.scale.set(1.30,.72,.84);r.rotation.y=i*.4+j;}
    const moss=sphere(live,.21,0x87b27e,-.33,.27,.12,9,6);moss.scale.set(1.23,.25,.83);
    const spent=group(p);ico(spent,.12,0xa1a993,.1,.075,.05);spent.visible=false;
    register('rock:'+i,p,x,z,.68,.40);resourceMeshes.set('rock:'+i,{live,spent});
  });
  const forages=[[-12.6,4.5],[-14,-3],[-19.2,-6.8],[-19,15],[-14.8,11.8],[-18,-14.9],[-8.5,-15],[-2.2,15.2],[11.3,12.5],[17.6,17.1],[12.1,-3.6],[15.4,-16.1]];
  forages.forEach(([x,z],i)=>{
    const p=group(scene,x,0,z),live=group(p),spent=group(p);shadow(p,0,0,.46,.74);
    for(let j=0;j<4;j++){const a=j*TAU/4;
      if(i%3===1){const stem=cyl(live,.05,.07,.20,0xe4d2ae,Math.sin(a)*.19,.13,Math.cos(a)*.18,8);const cap=sphere(live,.13,0xd58b69,stem.position.x,.28,stem.position.z,9,6);cap.scale.set(1,.42,1);}
      else{const leaf=sphere(live,.19,0x76ad69,Math.sin(a)*.13,.19,Math.cos(a)*.14,9,6);leaf.scale.set(.65,1.22,.75);leaf.rotation.z=Math.sin(a)*.40;if(i%3===2)sphere(live,.075,0xbe6c88,Math.sin(a)*.22,.27,Math.cos(a)*.21,8,5);}
    }
    spent.visible=false;register('forage:'+i,p,x,z,.48);resourceMeshes.set('forage:'+i,{live,spent});
  });
  // Workshop and eastern jetty interaction points.
  const workshop=house(-12.3,-11.5,0xdec89c,0x9b8270,'Мастерская / инструменты','craft');
  const sawBench=group(workshop,2.02,0,1.07);box(sawBench,1.03,.14,.56,0xc5a172,0,.64,0);
  for(const s of [-1,1])box(sawBench,.13,.54,.13,0x8f6e4b,s*.34,.28,.18);
  for(let i=0;i<3;i++){const log=cyl(sawBench,.12,.12,.83,0x9a714c,0,.78+i*.11,-.16+i*.18,9);log.rotation.z=Math.PI/2;}
  const dock=group(scene,22.3,0,11.05);box(dock,.13,1.18,.13,0x9d7553,0,.65,0);box(dock,.74,.34,.11,0xf1dfb2,0,1.12,0);label(dock,'Причал · Рыбалка',1.57,'#436877','#ecf6df',.89);register('pond:1',dock,22.3,11.05,.8);
  // Street lanterns, benches, flower beds. Per-object handful of simple geometry.
  const lanterns=[];
  function lantern(x,z){
    cyl(scene,.075,.14,1.36,0x6d5943,x,.68,z);box(scene,.36,.32,.36,0x6e594c,x,1.45,z);
    const bulb=box(scene,.25,.24,.25,0xffdfa0,x,1.47,z);
    bulb.material=material(0xffe2a2,{emissive:0xd79538,emissiveIntensity:.3});lanterns.push(bulb);
    cone(scene,.28,.16,0x695b46,x,1.72,z,4).rotation.y=Math.PI/4;
  }
  lantern(-2.2,-.8);lantern(2.2,-.8);lantern(-6.2,-4.3);
  const bench=group(scene,2.85,0,3.72);bench.rotation.y=-.38;
  box(bench,1.48,.13,.47,0x9b6c48,0,.46,0);box(bench,1.48,.31,.13,0xb28057,0,.81,-.22);
  for(const s of [-1,1]){box(bench,.13,.5,.13,0x77604a,s*.51,.25,.09);box(bench,.13,.76,.13,0x77604a,s*.51,.38,-.20);}
  // Original landscape and landmarks built in batched geometry.
  const scenery=decorateIsland({scene,geometry,material,geometries,materials,textures,mesh,group,box,sphere,cone,cyl,ico,shadow,label});
  for(const item of scenery.obstacles)blockers.push(item);
  // Articulated cel-shaded cast: all model construction is isolated from
  // simulation, navigation, tools and the mobile scene renderer.
  const character=createCastFactory({geometries,materials,textures,shadow});
  // A player has its own resources so changing style leaves all six NPCs,
  // their routes and the shared shadow texture untouched.
  let avatar,avatarResources;
  function updateAppearance(appearance){
    const resources={geometries:new Map(),materials:new Map(),textures:[],shadow};
    const next=createCastFactory(resources)(scene,{player:true,appearance});
    if(avatar){
      next.group.position.copy(avatar.group.position);
      next.group.quaternion.copy(avatar.group.quaternion);
      next.arms[1].add(tool);
      scene.remove(avatar.group);
      disposeAvatar();
    }
    avatar=next;avatarResources=resources;
  }
  function disposeAvatar(){
    for(const resource of [...avatarResources.geometries.values(),...avatarResources.materials.values(),...avatarResources.textures])resource.dispose();
  }
  updateAppearance(hooks.appearance);
  // Tool feedback: hoe strikes, a watering can tips, and low-poly particles mark work.
  const tool=group(avatar.arms[1],0,-.53,.04);const hoe=group(tool);
  cyl(hoe,.038,.045,.85,0xc0a276,0,-.30,0,8);box(hoe,.30,.055,.18,0x8eaaa8,0,-.73,.05);hoe.rotation.x=-1.05;
  const can=group(tool);cyl(can,.13,.16,.28,0x80b5b4,0,-.1,.07,10);const spout=cyl(can,.039,.065,.37,0x80b5b4,0,-.035,.25,8);spout.rotation.x=Math.PI*.30;sphere(can,.08,0xb0dace,0,.14,.08,9,6);can.visible=false;tool.visible=false;
  const axe=group(tool);cyl(axe,.042,.049,.76,0xb38a5f,0,-.29,0,8);box(axe,.29,.26,.085,0x91a7a5,.10,-.62,0);axe.rotation.x=-.8;axe.visible=false;
  const pick=group(tool);cyl(pick,.042,.049,.78,0xb38a5f,0,-.30,0,8);box(pick,.40,.09,.11,0x899f9c,0,-.66,0);pick.rotation.x=-.9;pick.visible=false;
  const rod=group(tool);cyl(rod,.017,.041,1.3,0x967447,0,.55,0,7);cyl(rod,.055,.055,.33,0x624f42,0,-.05,0,8);sphere(rod,.053,0xe4c194,.07,.07,0,8,5);rod.rotation.x=.8;rod.visible=false;
  const burst=new THREE.InstancedMesh(geometry('ico',.07,0),material(0xffffff),14);burst.visible=false;burst.frustumCulled=false;scene.add(burst);const burstDummy=new THREE.Object3D();let actionAnim=null;
  avatar.group.position.set(0,0,0);
  const npcActors=[];
  for(const npc of NPCS){
    const c=character(scene,npc);c.group.position.set(npc.x,0,npc.z);c.group.rotation.y=Math.atan2(18-npc.x,25-npc.z);
    const role={mira:'Семена',rowan:'Инструменты',oren:'Удочки',luna:'Травы',iris:'Еда',finn:'Карты'}[npc.id];
    const labelHeight=npc.id==='iris'?2.96:npc.id==='mira'||npc.id==='oren'?2.75:npc.id==='finn'?2.62:2.49;
    c.workTag=label(c.group,npc.name+' · '+role,labelHeight,'#413e34','#f8e9be',.90);c.nameTag=label(c.group,npc.name,labelHeight,'#413e34','#fff5dc',.72);if(c.nameTag)c.nameTag.visible=false;
    const id='npc:'+npc.id;register(id,c.group,npc.x,npc.z,.50,.40);
    c.id=id;c.config=npc;c.target=targets.get(id);c.collider=blockers.find(b=>b.id===id);c.status=null;c.route=[];c.goal=null;c.walkCycle=0;c.retryAt=0;npcActors.push(c);
  }
  // Point indicator for click-to-walk.
  const cornersGeo=new THREE.BufferGeometry();const cp=[];for(const [a,b] of [[-1,-1],[-1,1],[1,-1],[1,1]]){cp.push(a*.80,.058,b*.51,a*.80,.058,b*.80,a*.80,.058,b*.80,a*.51,.058,b*.80);}cornersGeo.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));geometries.set('farm-corners',cornersGeo);const cornerMat=new THREE.LineBasicMaterial({color:0xfff3bd,transparent:true,opacity:.85,depthWrite:false});materials.set('farm-corners',cornerMat);const farmFocus=new THREE.LineSegments(cornersGeo,cornerMat);farmFocus.visible=false;scene.add(farmFocus);
  const marker=new THREE.Mesh(new THREE.RingGeometry(.19,.28,22),new THREE.MeshBasicMaterial({color:0xfff5cc,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.y=.065;marker.visible=false;scene.add(marker);geometries.set('marker',marker.geometry);materials.set('marker',marker.material);

  let position={x:0,z:0},initial=true,frame=0,last=performance.now(),lastNotify=0,elapsed=0,disposed=false,minute=480,waypoints=[],destination=null,pendingAction=null,heading=0,walkCycle=0;
  let lastReported={x:0,z:0},lastRender=0,paused=false,occluded=false,zoom=1,quality='medium',weather='sunny',season='spring',lastPan=0,scheduleDay=null,scheduleMinute=null;
  const panOffset=new THREE.Vector3();
  const keys=new Set(),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.035),point=new THREE.Vector3();
  const cameraFocus=new THREE.Vector3(0,0,0),cameraOffset=new THREE.Vector3(17,21,28);
  const temp=new THREE.Vector3();
  const blocked=(x,z,ignoreId=null)=>{
    if(!inPolygon(x,z)||Math.abs(x)>25.48||Math.abs(z)>22.55||waterBlocked(x,z))return true;
    return blockers.some(b=>b.id!==ignoreId&&targets.get(b.id)?.enabled!==false&&dist(x,z,b.x,b.z)<b.r+.25);
  };
  const canStep=(x,z)=>!blocked(x,z);
  function nudge(x,z,ignoreId=null) {
    const can=(a,b)=>!blocked(a,b,ignoreId);x=clamp(x,-25.4,25.4);z=clamp(z,-22.5,22.5);
    if(can(x,z))return {x,z};
    let best=null,dd=Infinity;
    for(let r=.35;r<=3;r+=.35)for(let k=0;k<16;k++){
      const a=k*TAU/16,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
      if(can(px,pz)){let d=dist(px,pz,x,z);if(d<dd){best={x:px,z:pz};dd=d;}}
    }
    return best;
  }
  function directClear(a,b,ignoreId=null){
    const n=Math.max(1,Math.ceil(dist(a.x,a.z,b.x,b.z)/.22));
    for(let i=1;i<=n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,ignoreId))return false;
    return true;
  }
  // A small 32×32 A* nav grid prevents tap paths from getting stuck behind trees or houses.
  function pathTo(target,fromPosition=position,ignoreId=null) {
    if(directClear(fromPosition,target,ignoreId))return [target];
    const step=.72,off=-26,N=74,toNode=(x,z)=>[clamp(Math.round((x-off)/step),0,N-1),clamp(Math.round((z-off)/step),0,N-1)],coord=(i,j)=>({x:off+i*step,z:off+j*step}),id=(i,j)=>i+j*N;
    function nearNode(p){let best=null,d=Infinity;const [cx,cz]=toNode(p.x,p.z);for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
      const i=cx+a,j=cz+b;if(i<0||j<0||i>=N||j>=N)continue;const q=coord(i,j);
      if(!blocked(q.x,q.z,ignoreId)&&directClear(p,q,ignoreId)){const nd=dist(q.x,q.z,p.x,p.z);if(nd<d){best={i,j};d=nd;}}
    }return best;}
    const start=nearNode(fromPosition),goal=nearNode(target);if(!start||!goal)return [];
    const startId=id(start.i,start.j),endId=id(goal.i,goal.j),open=[{...start,c:0,f:0}],cost=new Map([[startId,0]]),parent=new Map(),closed=new Set();let found=false;
    while(open.length&&closed.size<5500){
      open.sort((a,b)=>a.f-b.f);const node=open.shift(),k=id(node.i,node.j);if(closed.has(k))continue;closed.add(k);
      if(k===endId){found=true;break;}
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
        if(!dx&&!dz)continue;const i=node.i+dx,j=node.j+dz;if(i<0||j<0||i>=N||j>=N)continue;
        const q=coord(i,j),from=coord(node.i,node.j),nk=id(i,j);if(closed.has(nk)||blocked(q.x,q.z,ignoreId)||!directClear(from,q,ignoreId))continue;
        const c=node.c+Math.hypot(dx,dz);if(c>=(cost.get(nk)??Infinity))continue;cost.set(nk,c);parent.set(nk,k);open.push({i,j,c,f:c+Math.hypot(i-goal.i,j-goal.j)});
      }
    }
    if(!found)return [];
    const path=[target];let k=endId;
    while(k!==startId&&parent.has(k)){path.unshift(coord(k%N,Math.floor(k/N)));k=parent.get(k);}
    const relaxed=[];let from=fromPosition;
    while(path.length){let i=path.length-1;while(i>0&&!directClear(from,path[i],ignoreId))i--;from=path[i];relaxed.push(from);path.splice(0,i+1);}
    return relaxed;
  }
  function setNpcPosition(actor,x,z){
    actor.group.position.set(x,0,z);actor.target.x=x;actor.target.z=z;
    actor.collider.x=x;actor.collider.z=z;
  }
  function getNpcLocations(){
    return npcActors.map(a=>({id:a.id,key:a.config.id,name:a.config.name,x:Number(a.group.position.x.toFixed(2)),z:Number(a.group.position.z.toFixed(2)),visible:a.status!=='home'&&a.group.visible,status:a.status??'work'}));
  }
  function routeNpc(actor){
    const from={x:actor.group.position.x,z:actor.group.position.z};
    const goal=nudge(actor.goal.x,actor.goal.z,actor.id);
    actor.route=goal?pathTo(goal,from,actor.id):[];
    actor.retryAt=elapsed+1.5;
    return actor.route.length>0;
  }
  function updateNpcSchedules(day,nextMinute){
    if(scheduleDay===day&&scheduleMinute===nextMinute)return;
    const jump=scheduleDay===null||scheduleDay!==day||scheduleMinute===null||nextMinute<scheduleMinute||nextMinute-scheduleMinute>30;
    scheduleDay=day;scheduleMinute=nextMinute;
    for(const actor of npcActors){
      const next=scheduleFor(actor.config,nextMinute),previous=actor.status;
      if(previous===next.status&&!jump)continue;
      actor.status=next.status;actor.target.status=next.status;actor.target.enabled=next.visible;actor.group.visible=next.visible;
      actor.route=[];actor.goal=null;
      if(!next.visible){
        setNpcPosition(actor,next.x,next.z);if(pendingAction?.id===actor.id)clearDestination();continue;
      }
      actor.goal={x:next.x,z:next.z};
      if(jump||previous===null||previous==='home'){
        const safe=nudge(next.x,next.z,actor.id)??{x:next.x,z:next.z};
        setNpcPosition(actor,safe.x,safe.z);actor.goal=null;actor.group.rotation.y=Math.atan2(18-safe.x,25-safe.z);
      }else if(!routeNpc(actor)){
        // A temporarily blocked path is retried at most twice a second, never teleported through scenery.
        actor.retryAt=elapsed+1.5;
      }
    }
  }
  function tickNpcSchedules(dt){
    npcActors.forEach((a,i)=>{
      if(!a.group.visible)return;
      let walking=false;
      if(!paused&&a.goal){
        if(!a.route.length&&elapsed>=a.retryAt)routeNpc(a);
        if(a.route.length){
          const p=a.group.position,next=a.route[0],dx=next.x-p.x,dz=next.z-p.z,len=Math.hypot(dx,dz);
          if(len<.08){a.route.shift();if(!a.route.length)a.goal=null;}
          else{
            const speed=Math.min(len,dt*2.35),x=p.x+dx/len*speed,z=p.z+dz/len*speed;
            // Actors cannot cross collidable scenery, other actors, or the player.
            if(!blocked(x,z,a.id)&&dist(position.x,position.z,x,z)>.48){
              setNpcPosition(a,x,z);const heading=Math.atan2(dx,dz),angle=Math.atan2(Math.sin(heading-a.group.rotation.y),Math.cos(heading-a.group.rotation.y));
              a.group.rotation.y+=angle*Math.min(1,dt*10);walking=true;
            }else if(elapsed>=a.retryAt){routeNpc(a);}
          }
        }
      }
      if(!walking){const px=position.x-a.group.position.x,pz=position.z-a.group.position.z,near=Math.hypot(px,pz)<3.15,targetAngle=near?Math.atan2(px,pz):Math.atan2(17,28);const d=Math.atan2(Math.sin(targetAngle-a.group.rotation.y),Math.cos(targetAngle-a.group.rotation.y));a.group.rotation.y+=d*Math.min(1,dt*2.7);}
      a.walkCycle+=walking?dt*10:0;a.body.position.y=walking?Math.abs(Math.sin(a.walkCycle))*.048:Math.sin(elapsed*2+i*1.7)*.018;
      a.head.rotation.z=Math.sin(elapsed*.95+i)*.035;
      for(let j=0;j<2;j++){const step=walking?Math.sin(a.walkCycle+j*Math.PI)*.45:0;
        a.legs[j].rotation.x+=(step-a.legs[j].rotation.x)*Math.min(1,dt*12);
        a.arms[j].rotation.x+=((walking?-step*.54:Math.sin(elapsed*.85+i+j*Math.PI)*.075)-a.arms[j].rotation.x)*Math.min(1,dt*12);
      }
      const show=dist(position.x,position.z,a.group.position.x,a.group.position.z)<14/zoom;
      if(a.nameTag)a.nameTag.visible=show&&a.status==='leisure';
      if(a.workTag)a.workTag.visible=show&&a.status==='work';
    });
  }
  function notify(force=false){
    const now=performance.now();if(force||now-lastNotify>130){
      if(dist(position.x,position.z,lastReported.x,lastReported.z)>.008||force){
        lastNotify=now;lastReported={...position};hooks.onMove?.(Number(position.x.toFixed(3)),Number(position.z.toFixed(3)));
      }
    }
  }
  function moveInternal(dx,dz) {
    if(paused||!Number.isFinite(dx)||!Number.isFinite(dz))return false;
    const old={...position};let x=position.x+dx,z=position.z+dz;
    if(canStep(x,z)){position.x=x;position.z=z;}
    else {if(canStep(x,position.z))position.x=x;if(canStep(position.x,z))position.z=z;}
    const mx=position.x-old.x,mz=position.z-old.z;
    if(Math.hypot(mx,mz)>.0001){heading=Math.atan2(mx,mz);notify();return true;}return false;
  }
  const clearDestination=()=>{waypoints=[];destination=null;pendingAction=null;marker.visible=false;};
  function interactNow(item){
    if(!item?.enabled){clearDestination();return false;}
    clearDestination();notify(true);
    heading=Math.atan2(item.x-position.x,item.z-position.z);hooks.onInteract?.(item.id);return true;
  }
  function approach(item){
    if(paused||!item||!item.enabled)return;
    if(dist(position.x,position.z,item.x,item.z)<=item.r+1.15){interactNow(item);return;}
    let options=[];
    // Aim at an accessible point near the target rather than entering its collision sphere.
    for(let k=0;k<16;k++){
      const angle=k*TAU/16,rad=item.r+.38;
      const p={x:item.x+Math.sin(angle)*rad,z:item.z+Math.cos(angle)*rad};
      if(canStep(p.x,p.z))options.push({...p,d:dist(position.x,position.z,p.x,p.z)});
    }
    options.sort((a,b)=>a.d-b.d);clearDestination();
    for(const option of options){const path=pathTo(option);if(path.length){waypoints=path;destination=option;pendingAction=item;marker.position.set(option.x,.065,option.z);marker.visible=true;break;}}
  }
  function goto(x,z){if(paused)return;const target=nudge(x,z);clearDestination();if(!target)return;const path=pathTo(target);if(path.length){waypoints=path;destination=target;marker.position.set(target.x,.065,target.z);marker.visible=true;}}
  function getNearest(){
    let best=null,bestDist=Infinity;
    for(const item of targets.values()){const d=dist(position.x,position.z,item.x,item.z);if(item.enabled&&d<=item.r+1.1&&d<bestDist){best=item;bestDist=d;}}
    return best?{id:best.id,distance:bestDist}:null;
  }
  function nearest(){if(paused)return false;const hit=getNearest();if(!hit)return false;interactNow(targets.get(hit.id));return true;}
  function playAction(kind,id){
    const target=targets.get(id);if(!target)return false;
    if(kind==='gather')kind=id.startsWith('tree:')?'chop':id.startsWith('rock:')?'mine':'forage';
    if(!['till','restore','plant','water','harvest','chop','mine','forage','fish'].includes(kind))return false;
    actionAnim={kind,x:target.x,z:target.z,start:elapsed};heading=Math.atan2(target.x-position.x,target.z-position.z);
    hoe.visible=kind==='till'||kind==='restore';can.visible=kind==='water';axe.visible=kind==='chop';pick.visible=kind==='mine';rod.visible=kind==='fish';tool.visible=hoe.visible||can.visible||axe.visible||pick.visible||rod.visible;
    const color=kind==='water'||kind==='fish'?0xc6f3f4:kind==='harvest'||kind==='forage'?0xe6d789:kind==='mine'?0xb9c6c5:0xb88b63;
    for(let i=0;i<14;i++)burst.setColorAt(i,new THREE.Color(color));burst.instanceColor.needsUpdate=true;return true;
  }
  let down=null,pinchDistance=null,didPinch=false;const pointers=new Map();
  function setPaused(value){paused=!!value;if(paused){keys.clear();clearDestination();pointers.clear();down=null;notify(true);}}
  function setOccluded(value){const next=!!value;if(next===occluded)return;occluded=next;last=performance.now();if(!occluded)lastRender=0;}
  function adjustZoom(delta){if(Number.isFinite(delta)){zoom=clamp(zoom*Math.pow(1.18,delta),.62,1.9);resize();}}
  function wheel(e){if(paused)return;e.preventDefault();adjustZoom(-Math.sign(e.deltaY)*.65);}
  function setQuality(value){if(!['low','medium','high'].includes(value))return;quality=value;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,value==='low'?1:value==='high'?1.65:1.25));resize();}
  function onDown(e){
    if(paused||(e.button!==undefined&&e.button!==0))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{dom.setPointerCapture(e.pointerId);}catch{}
    if(pointers.size===1){down={x:e.clientX,y:e.clientY};didPinch=false;}else if(pointers.size===2){const [a,b]=[...pointers.values()];pinchDistance=dist(a.x,a.y,b.x,b.y);didPinch=true;down=null;clearDestination();}
  }
  function onPointerMove(e){
    if(!pointers.has(e.pointerId)||paused)return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){const [a,b]=[...pointers.values()],d=dist(a.x,a.y,b.x,b.y);if(pinchDistance>4){zoom=clamp(zoom*d/pinchDistance,.62,1.9);resize();}pinchDistance=d;return;}
    if(didPinch||!down||dist(down.x,down.y,e.clientX,e.clientY)<12)return;
    const rect=dom.getBoundingClientRect(),unit=(camera.top-camera.bottom)/Math.max(1,rect.height),dx=(e.clientX-old.x)*unit,dz=(e.clientY-old.y)*unit;
    panOffset.x=clamp(panOffset.x-dx*.855-dz*.518,-6,6);panOffset.z=clamp(panOffset.z+dx*.518-dz*.855,-6,6);lastPan=elapsed;clearDestination();
  }
  function cancelPointer(e){pointers.delete(e.pointerId);if(!pointers.size){down=null;pinchDistance=null;didPinch=false;}}
  function onUp(e){
    if(!pointers.has(e.pointerId))return;const canTap=!paused&&!didPinch&&pointers.size===1&&down&&dist(e.clientX,e.clientY,down.x,down.y)<=13;cancelPointer(e);if(!canTap)return;
    const rect=dom.getBoundingClientRect();if(!rect.width||!rect.height)return;
    pointer.set((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(pickables.filter(o=>targets.get(o.userData.action)?.enabled!==false),true);
    for(const hit of hits){let node=hit.object,visible=true;while(node&&!node.userData.action){if(!node.visible)visible=false;node=node.parent;}if(node&&node.visible&&visible&&targets.has(node.userData.action)){approach(targets.get(node.userData.action));return;}}
    if(raycaster.ray.intersectPlane(ground,point)&&inPolygon(point.x,point.z))goto(point.x,point.z);
  }
  const directionKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','ц','ф','ы','в'];
  function isTyping(e){const target=e.target;return target&&(['INPUT','TEXTAREA','SELECT','BUTTON'].includes(target.tagName)||target.isContentEditable);}
  function onKey(e){
    if(paused||isTyping(e)||e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase();if(directionKeys.includes(k)){e.preventDefault();keys.add(k);clearDestination();}
    else if(k==='e'||k==='у'){e.preventDefault();if(!e.repeat)nearest();}
  }
  function onKeyUp(e){keys.delete(e.key.toLowerCase());}
  function blur(){keys.clear();}
  const dom=renderer.domElement;
  const contextLost=e=>{e.preventDefault();hooks.onError?.('Графический контекст WebGL потерян. Можно продолжить в текстовом режиме.');};
  dom.addEventListener('webglcontextlost',contextLost);dom.addEventListener('pointerdown',onDown);dom.addEventListener('pointermove',onPointerMove);dom.addEventListener('pointerup',onUp);dom.addEventListener('pointercancel',cancelPointer);dom.addEventListener('wheel',wheel,{passive:false});
  window.addEventListener('keydown',onKey);window.addEventListener('keyup',onKeyUp);window.addEventListener('blur',blur);
  function resize(){
    const width=Math.max(160,container.clientWidth),height=Math.max(160,container.clientHeight),aspect=width/height;
    // Keep at least a 12-unit view width on narrow phones.
    const view=Math.max(15.1,9.4/aspect)/zoom;camera.left=-view*aspect/2;camera.right=view*aspect/2;camera.top=view/2;camera.bottom=-view/2;camera.updateProjectionMatrix();renderer.setSize(width,height,false);
  }
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;observer?.observe(container);window.addEventListener('resize',resize);resize();
  function setPosition(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const p=nudge(x,z);if(!p)return;position=p;lastReported={...p};avatar.group.position.set(p.x,0,p.z);cameraFocus.set(p.x,0,p.z);clearDestination();
  }
  function setState(state){
    if(!state)return;
    if(Number.isFinite(state.minute))minute=((state.minute%1440)+1440)%1440;
    updateNpcSchedules(Number.isFinite(state.day)?state.day:1,minute);
    if(state.player&&Number.isFinite(state.player.x)&&Number.isFinite(state.player.z)){
      if(initial){setPosition(state.player.x,state.player.z);}
      initial=false;
    }
    weather=['sunny','cloudy','rain','snow'].includes(state.weather)?state.weather:'sunny';
    updateSeason(state.calendar?.season??'spring');
    for(let i=0;i<plots.length;i++){
      const s=state.plots?.[i];const obj=plots[i];obj.bed.visible=!!(s?.tilled||s?.crop);obj.soil.material=material(s?.watered?COLORS.wet:COLORS.soil);
      const crop=['turnip','carrot','berry','frostroot'].includes(s?.crop)?s.crop:null;if(obj.type!==crop){obj.crops.clear();if(crop)makeCrop(obj.crops,crop);obj.type=crop;}
      obj.crops.visible=!!crop;const growth=Number(s?.growth||0);const size=.42+clamp(growth/(crop==='turnip'||crop==='frostroot'?2:3),0,1)*.58;obj.crops.scale.set(size,size,size);
    }
    for(const [id,res] of resourceMeshes){
      const r=state.resources?.[id];
      const available=!(r===false||r===0||r==='depleted'||r?.available===false||r?.depleted===true||r?.remaining===0);
      res.live.visible=available;res.spent.visible=!available;
      // Stumps remain interactive to allow the engine to report regrowth while rocks no longer obstruct.
      const b=blockers.find(b=>b.id===id);if(b)b.r=available?(id.startsWith('tree')?.56:.4):0;
    }
  }
  const daySky=new THREE.Color(0xb7e1df),nightSky=new THREE.Color(0x596a92),sunset=new THREE.Color(0xf4c2b1),cloudSky=new THREE.Color(0xb5c6cf),lightGround=new THREE.Color(0xffe6c6),nightLight=new THREE.Color(0x9ca9de);
  function updateSeason(next){
    if(!['spring','summer','autumn','winter'].includes(next)||next===season)return;season=next;
    terrainArt.setSeason(season);scenery.setSeason(season);
    const palette={spring:{leaf:[0x70b56e,0],pine:[0x579b74,0],sky:0xb7e1df,light:0xffe6c6},summer:{leaf:[0x92ba66,.24],pine:[0x6da778,.14],sky:0xc2e4e1,light:0xffe7bb},autumn:{leaf:[0xdaa051,.83],pine:[0x9b9d65,.34],sky:0xd9d8c6,light:0xffd5a5},winter:{leaf:[0xc8dcd4,.76],pine:[0xbfd9d4,.66],sky:0xcbdfe7,light:0xe6ebf7}}[season];
    for(const entry of treeColorBatches){const[color,mix]=palette[entry.type],tint=new THREE.Color(color);for(let i=0;i<entry.colors.length;i++)entry.mesh.setColorAt(i,entry.colors[i].clone().lerp(tint,mix));entry.mesh.instanceColor.needsUpdate=true;}
    daySky.setHex(palette.sky);lightGround.setHex(palette.light);
  }
  const rainGeo=new THREE.BufferGeometry(),rainArray=new Float32Array(150*6),rainDrops=Array.from({length:150},()=>({x:random()*16-8,y:random()*9,z:random()*16-8}));
  rainGeo.setAttribute('position',new THREE.BufferAttribute(rainArray,3).setUsage(THREE.DynamicDrawUsage));geometries.set('rain',rainGeo);const rainMat=new THREE.LineBasicMaterial({color:0xbce7ee,opacity:.38,transparent:true,depthWrite:false});materials.set('rain',rainMat);
  const rain=new THREE.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;rain.visible=false;scene.add(rain);
  function updateRain(dt){for(let i=0;i<rainDrops.length;i++){const d=rainDrops[i];d.y-=dt*(weather==='snow'?2.0:7.7);if(d.y<0){d.y=8.5;d.x=random()*16-8;d.z=random()*16-8;}const j=i*6;rainArray[j]=position.x+d.x;rainArray[j+1]=d.y;rainArray[j+2]=position.z+d.z;rainArray[j+3]=position.x+d.x-.09;rainArray[j+4]=d.y+(weather==='snow'?.065:.53);rainArray[j+5]=position.z+d.z+.06;}rainGeo.attributes.position.needsUpdate=true;}
  function animate(now){
    if(disposed)return;frame=requestAnimationFrame(animate);
    if(occluded){last=now;return;}
    const interval=quality==='low'?42:quality==='high'?16:30;
    if(now-lastRender<interval)return;
    const dt=Math.min(.06,(now-last)/1000||0);last=now;elapsed+=dt;
    let moving=false;
    let dx=0,dz=0;
    if(keys.has('w')||keys.has('arrowup')||keys.has('ц'))dz-=1;
    if(keys.has('s')||keys.has('arrowdown')||keys.has('ы'))dz+=1;
    if(keys.has('a')||keys.has('arrowleft')||keys.has('ф'))dx-=1;
    if(keys.has('d')||keys.has('arrowright')||keys.has('в'))dx+=1;
    if(!paused&&(dx||dz)){
      const l=Math.hypot(dx,dz);dx/=l;dz/=l;
      moving=moveInternal((dx*.822+dz*.569)*dt*3.65,(-dx*.569+dz*.822)*dt*3.65);
    }else if(!paused&&waypoints.length){
      const next=waypoints[0],x=next.x-position.x,z=next.z-position.z,len=Math.hypot(x,z);
      if(len<.105){
        waypoints.shift();
        if(!waypoints.length){const action=pendingAction;clearDestination();notify(true);if(action?.enabled){if(dist(position.x,position.z,action.x,action.z)<=action.r+1.3)interactNow(action);else approach(action);}}
      }else {
        moving=moveInternal(x/len*Math.min(len,dt*3.65),z/len*Math.min(len,dt*3.65));
        if(!moving&&destination){if(pendingAction?.enabled&&pendingAction.id.startsWith('npc:'))approach(pendingAction);else{const retry=pathTo(destination);if(retry.length)waypoints=retry;else clearDestination();}}
      }
    }
    if(!moving&&!waypoints.length&&dist(position.x,position.z,lastReported.x,lastReported.z)>.008)notify();
    const walk= moving|| dist(avatar.group.position.x,avatar.group.position.z,position.x,position.z)>.03;
    const blend=Math.min(1,dt*18);
    avatar.group.position.x+=(position.x-avatar.group.position.x)*blend;
    avatar.group.position.z+=(position.z-avatar.group.position.z)*blend;
    const angle=Math.atan2(Math.sin(heading-avatar.group.rotation.y),Math.cos(heading-avatar.group.rotation.y));
    avatar.group.rotation.y+=angle*Math.min(1,dt*12);
    if(walk)walkCycle+=dt*13;
    else walkCycle*=Math.max(0,1-dt*7);
    avatar.body.position.y=walk?Math.abs(Math.sin(walkCycle))*.052:Math.sin(elapsed*2.6)*.012;
    for(let i=0;i<2;i++){
      const step=walk?Math.sin(walkCycle+i*Math.PI)*.52:0;
      avatar.legs[i].rotation.x+=(step-avatar.legs[i].rotation.x)*blend;
      avatar.arms[i].rotation.x+=(-step*.58-avatar.arms[i].rotation.x)*blend;
    }
    const nearby=getNearest();if(nearby?.id.startsWith('plot:')){const t=targets.get(nearby.id);farmFocus.position.set(t.x,0,t.z);farmFocus.visible=true;}else farmFocus.visible=false;
    if(actionAnim){const u=(elapsed-actionAnim.start)/.82;const hit=actionAnim.kind;if(u>=1){actionAnim=null;tool.visible=false;burst.visible=false;}else {
      avatar.arms[1].rotation.x=hit==='water'?-.8-Math.sin(u*Math.PI)*.65:hit==='fish'?-.4-Math.sin(u*Math.PI)*1.1:-.6-Math.sin(u*TAU)*.85;
      avatar.body.position.y+=Math.sin(u*Math.PI)*.05;
      const p=clamp((u-.35)/.65,0,1);burst.visible=u>.35;for(let i=0;i<14;i++){const a=i*TAU/14;burstDummy.position.set(actionAnim.x+Math.sin(a)*p*.89,.16+Math.sin(p*Math.PI)*(.19+i%3*.10),actionAnim.z+Math.cos(a)*p*.75);burstDummy.scale.setScalar(Math.max(.05,1-p));burstDummy.rotation.set(p*4,p*2+i,p*3);burstDummy.updateMatrix();burst.setMatrixAt(i,burstDummy.matrix);}burst.instanceMatrix.needsUpdate=true;}
    }
    tickNpcSchedules(dt);
    terrainArt.updateWaves(elapsed);scenery.update(elapsed);
    marker.scale.setScalar(1+Math.sin(elapsed*5)*.18);
    // Follow at walking pace and vary atmosphere from morning through late night.
    if(moving||elapsed-lastPan>3.5)panOffset.multiplyScalar(Math.max(0,1-dt*(moving?2.8:.70)));
    cameraFocus.lerp(temp.set(position.x+panOffset.x,0,position.z+panOffset.z),Math.min(1,dt*5));
    camera.position.copy(cameraFocus).add(cameraOffset);camera.lookAt(cameraFocus.x,0,cameraFocus.z);
    const daylight=minute>=300&&minute<=1140?clamp(.65+.45*Math.sin((minute-300)/840*Math.PI),.65,1):clamp(.14+.51*Math.max(0,1-Math.min(Math.abs(minute-300),Math.abs(minute-1140))/180),.14,.65);
    const evening=minute>1000&&minute<1210?Math.sin((minute-1000)/210*Math.PI)*.42:minute>=300&&minute<=450?.10:0,cloud=weather==='rain'||weather==='snow'?.52:weather==='cloudy'?.25:0;
    scene.background.copy(nightSky).lerp(daySky,daylight).lerp(sunset,evening).lerp(cloudSky,cloud);scene.fog.color.copy(scene.background);
    sun.color.copy(nightLight).lerp(lightGround,daylight);sun.intensity=(.45+daylight*1.8)*(1-cloud*.62);hemi.intensity=.85+daylight*1.40;
    rain.visible=weather==='rain'||weather==='snow';if(rain.visible)updateRain(dt);
    for(const l of lanterns)l.material.emissiveIntensity=.2+(1-daylight)*.68;
    if(now-lastRender>=(quality==='low'?42:quality==='high'?16:30)){lastRender=now;renderer.render(scene,camera);}
  }
  requestAnimationFrame(animate);
  return {
    updateAppearance,setState,setPosition,adjustZoom,setQuality,getNearest,interactNearest:nearest,setPaused,setOccluded,playAction,getNpcLocations,
    getPosition:()=>({...position}),
    move(dx,dz){if(paused)return;clearDestination();moveInternal(dx,dz);},
    dispose(){
      if(disposed)return;disposed=true;cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('keydown',onKey);window.removeEventListener('keyup',onKeyUp);window.removeEventListener('blur',blur);
      dom.removeEventListener('pointerdown',onDown);dom.removeEventListener('pointerup',onUp);dom.removeEventListener('pointermove',onPointerMove);dom.removeEventListener('pointercancel',cancelPointer);dom.removeEventListener('wheel',wheel);dom.removeEventListener('webglcontextlost',contextLost);
      disposeAvatar();for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();for(const t of textures)t.dispose();renderer.dispose();dom.remove();
    }
  };
}

