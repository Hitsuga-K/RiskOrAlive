import * as T from 'three';
import {createCastFactory} from './characters.js';
import {normalizeAppearance,cuts,dyes,outfits,inks,MAX_POINTS,MAX_STROKES} from './appearance.js';
import {motifs} from './cast-catalog.js';

const cutPaths=[
 'M9 44L3 26L11 28L8 12Q50 -9 57 25L53 43L45 27L40 36L34 25L25 36L17 28Z',
 'M9 57Q-8 12 27 6Q68 1 54 56L47 36L47 23L35 34L37 21L18 40L18 28Z',
 'M4 54V30Q5 5 32 5Q60 6 60 30V54L47 50L46 31H34L31 24L28 31H16L15 50Z',
 'M6 41Q2 24 22 16C8 -4 57 -4 42 16Q61 22 57 43L46 33L29 25L20 33L15 30Z'
];
function items(list,html){return list.map(html).join('')}
function pointer(el,down,move,end=()=>{}){
 let id=null;
 el.onpointerdown=e=>{
  if(id!==null||e.button!==0)return;
  e.preventDefault();id=e.pointerId;el.setPointerCapture(id);down(e);
 };
 el.onpointermove=e=>{if(e.pointerId===id)move(e)};
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
  if(e.pointerId===id){id=null;end()}
 };
}

// Preview uses the same factory and editable atlas as the avatar in world.js.
// Render on invalidation only. One geometry rebuild per cut, dye or outfit.
function studio(stage,draft){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,60);
 const light=new T.DirectionalLight(0xffe8cb,2.1);light.position.set(-16,25,11);
 scene.add(new T.HemisphereLight(0xfff7df,0x8eab9b,2.1),light);
 stage.append(renderer.domElement);
 let actor,resources,pose=0,drag,close=false,raf,disposed=false;
 const disposeActor=()=>{
  if(!actor)return;
  scene.remove(actor.group);
  for(const item of [...resources.geometries.values(),...resources.materials.values(),...resources.textures])item.dispose();
 };
 function render(){
  raf=0;if(!actor||disposed)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h)renderer.setSize(w,h);
  const size=close?Math.max(1.53,1.31*h/w):Math.max(3.12,1.3*h/w);
  camera.top=size/2;camera.bottom=-size/2;camera.right=size*w/h/2;camera.left=-camera.right;
  const y=close?2.13:1.37;camera.position.set(0,y+.45,9);camera.lookAt(0,y,0);camera.updateProjectionMatrix();
  actor.group.rotation.y=pose;renderer.render(scene,camera);
 }
 const request=()=>{if(!raf&&!disposed)raf=requestAnimationFrame(render)};
 const rebuild=()=>{
  disposeActor();resources={geometries:new Map(),materials:new Map(),textures:[]};
  actor=createCastFactory(resources)(scene,{player:true,preview:true,appearance:draft});
  const map=resources.textures[0];
  map.userData.ready.then(()=>{
   if(disposed||map!==resources.textures[0])return;
   for(const key of ['face','fringe'])map.userData.paint(draft,key);
   request();
  });
 };
 const observer=new ResizeObserver(request);observer.observe(stage);
 pointer(stage,e=>{drag=e.clientX},e=>{pose+=(e.clientX-drag)*.017;drag=e.clientX;request()});
 rebuild();
 return {
  rebuild,turn:d=>{pose+=d;request()},
  zoom:on=>{close=on;pose=0;request()},
  paint:key=>{resources.textures[0].userData.paint?.(draft,key);request()},
  sample:(g,key)=>{
   const map=resources.textures[0],box=key==='face'?[48,77,224,225]:[475,81,138,230];
   g.drawImage(map.image,...box,0,0,256,256);
  },
  ready:fn=>resources.textures[0].userData.ready.then(()=>{if(!disposed)fn()}),
  dispose(){disposed=true;observer.disconnect();cancelAnimationFrame(raf);disposeActor();renderer.dispose();renderer.forceContextLoss()}
 };
}
export function editAppearance(initial,first,finish){
 const draft=normalizeAppearance(initial);
 const root=document.createElement('section');
 root.id='atelier';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Внешность героя');
 root.innerHTML=`<div class="atelier-window">
  <header><div><small>ДОЛИНА ТЕРНОВНИКА</small><h1>Твой герой</h1></div>
   <button id="look-cancel">${first?'По умолчанию':'Отмена'}</button>
   <button id="look-apply">${first?'Начать игру':'Сохранить'}</button></header>
  <div class="atelier-main"><div class="look-view">
   <div id="look-stage" aria-label="Поверни героя пальцем"></div>
   <div class="look-spin"><button aria-label="Повернуть влево">↶</button><button id="look-zoom">Крупнее</button><button aria-label="Повернуть вправо">↷</button></div>
  </div>
  <div class="look-tools"><nav>${items(['Волосы','Чёлка','Лицо','Одежда'],(name,i)=>'<button data-tab="'+i+'">'+name+'</button>')}</nav>
  <div id="look-panel"></div></div></div></div>`;
 document.body.append(root);
 const q=s=>root.querySelector(s),panel=q('#look-panel');
 let view;
 try{view=studio(q('#look-stage'),draft)}
 catch(e){console.error(e);root.remove();finish(first?normalizeAppearance():null);return}
 let tab=0,near=false,ink=0,size=7;
 const history={face:[],fringe:[]};
 function exit(look){view.dispose();root.remove();finish(look)}
 q('#look-apply').onclick=()=>exit(normalizeAppearance(draft));
 q('#look-cancel').onclick=()=>exit(first?normalizeAppearance():null);
 q('.look-spin button:first-child').onclick=()=>view.turn(-Math.PI/4);
 q('.look-spin button:last-child').onclick=()=>view.turn(Math.PI/4);
 function zoom(value){near=value;view.zoom(value);q('#look-zoom').textContent=near?'Во весь рост':'Крупнее'}
 q('#look-zoom').onclick=()=>zoom(!near);
 function select(key,value){draft[key]=value;view.rebuild();show()}
 function mark(name,index){
  root.querySelectorAll('[data-'+name+']').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset[name])===index));
 }
 function wire(name,fn){
  root.querySelectorAll('[data-'+name+']').forEach(b=>b.onclick=()=>fn(Number(b.dataset[name])));
 }
 function switchTab(i){tab=i;zoom(i===1||i===2);show()}
 function show(){
  mark('tab',tab);panel.scrollTop=0;
  if(tab===0){
   panel.innerHTML=`<h3>Причёска</h3><div class="look-cuts">${items(cuts,(n,i)=>`<button data-cut="${i}"><svg viewBox="0 0 64 61"><path fill="#f7d39b" d="M12 32Q32 1 52 32L48 48L32 59L16 48Z"/><path fill="${dyes[draft.dye][1]}" stroke="${dyes[draft.dye][3]}" d="${cutPaths[i]}"/></svg>${n}</button>`)}</div>
    <h3>Цвет волос <span>${dyes[draft.dye][0]}</span></h3><div class="look-dyes">${items(dyes,([n,c],i)=>`<button aria-label="${n}" data-dye="${i}" style="--dye:${c}"></button>`)}</div>`;
   for(const k of ['cut','dye']){mark(k,draft[k]);wire(k,i=>select(k,i))}
  }else if(tab===3){
   panel.innerHTML=`<div class="look-catalog">${items(outfits,([n,c,t,a],i)=>`<button data-outfit="${i}"><svg viewBox="0 0 100 90">
   <path fill="${t}" stroke="#302330" stroke-width="2" d="M33 6L15 15L2 68L19 73L28 42V82H72V42L81 73L98 68L85 15L67 6Z"/>
   <path fill="${c}" d="M33 6Q50 23 67 6L72 31V79H28V31Z"/><path fill="${a}" d="M5 57L21 61L20 66L4 62ZM95 57L79 61L80 66L96 62Z"/>
   <path transform="translate(50 43) scale(.39)" fill="${a}" fill-rule="evenodd" d="${motifs[i]}"/></svg>${n}</button>`)}</div>`;
   mark('outfit',draft.outfit);wire('outfit',i=>select('outfit',i));
  }else paintPanel(tab===1?'fringe':'face');
 }
 function paintPanel(key){
  const stack=history[key];
  panel.innerHTML=`<div class="look-draw"><canvas id="look-pad" width="256" height="256" aria-label="${key==='face'?'Рисовать лицо':'Рисовать чёлку'}"></canvas>
  <div class="look-pens"><div class="look-palette">${items(inks,(c,i)=>`<button aria-label="Цвет ${i+1}" data-ink="${i}" style="--dye:${c}"></button>`)}</div>
  <label>Толщина <output>${size}</output><input aria-label="Толщина кисти" type="range" min="2" max="40" value="${size}"></label>
  <div class="look-row"><button id="look-brush">Кисть</button><button id="look-erase">Ластик</button></div>
  <div class="look-row"><button id="look-undo">Отменить</button><button id="look-clear">Очистить</button></div>
  <button id="look-reset">Вернуть исходное</button></div></div><small id="look-hint">Рисуй пальцем на поле. ${key==='face'?'Очисти его, чтобы начать с нуля.':'Узор ляжет поверх волос.'}</small>`;
  const pad=q('#look-pad'),g=pad.getContext('2d'),undo=q('#look-undo');
  function refresh(){
   view.paint(key);view.sample(g,key);undo.disabled=!stack.length;
  }
  view.ready(refresh);refresh();
  function choose(i){
   ink=i;mark('ink',ink);
   q('#look-erase').setAttribute('aria-pressed',ink<0);q('#look-brush').setAttribute('aria-pressed',ink>=0);
  }
  wire('ink',choose);choose(ink);
  q('#look-brush').onclick=()=>choose(Math.max(0,ink));q('#look-erase').onclick=()=>choose(-1);
  q('input').oninput=e=>{size=Number(e.target.value);q('output').textContent=size};
  function remember(){
   stack.push({...draft[key],strokes:[...draft[key].strokes]});
   if(stack.length>40)stack.shift();
  }
  undo.onclick=()=>{if(stack.length){draft[key]=stack.pop();refresh()}};
  for(const action of ['clear','reset'])q('#look-'+action).onclick=()=>{
   remember();draft[key]={blank:action==='clear',strokes:[]};refresh();
  };
  let stroke=null,remaining;
  function add(e){
   if(!stroke||remaining<=0)return;
   const b=pad.getBoundingClientRect();
   const pos=n=>Math.max(0,Math.min(255,Math.round(n*255)));
   const x=pos((e.clientX-b.left)/b.width),y=pos((e.clientY-b.top)/b.height);
   if(x===stroke.xy.at(-2)&&y===stroke.xy.at(-1))return;
   remaining--;stroke.xy.push(x,y);refresh();
  }
  pointer(pad,e=>{
   const list=draft[key].strokes;
   remaining=MAX_POINTS-list.reduce((n,s)=>n+s.xy.length/2,0);
   if(list.length>=MAX_STROKES||remaining<=0){q('#look-hint').textContent='Поле заполнено. Отмени штрихи или очисти поле.';return}
   remember();stroke={ink,size,xy:[]};list.push(stroke);add(e);
  },add,()=>{stroke=null});
 }
 wire('tab',switchTab);show();
}

