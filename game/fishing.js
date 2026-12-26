/**
 * Willowwater Catch — original, self-contained fishing minigame.
 * The UI owns only the temporary skill challenge. It never grants items,
 * changes inventory, rolls rewards, or charges currency. The caller settles
 * caught/failed outcomes against the authoritative world state.
 */
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const WEATHERS=Object.freeze(['sunny','cloudy','rain']);
const WEATHER_LABELS=Object.freeze({sunny:'Ясное небо',cloudy:'Переменная облачность',rain:'Дождь'});
const finite=(x,fallback)=>typeof x==='number'&&Number.isFinite(x)?x:fallback;

/** Normalize equipment and create a fresh challenge. No random or external state. */
export function createFishingState({level=1,weather='sunny',bait=false}={}){
  const rod=clamp(Math.floor(finite(Number(level),1)),1,5);
  const sky=WEATHERS.includes(weather)?weather:'sunny';
  const hasBait=Boolean(bait);
  const zoneHalf=clamp(.115+(rod-1)*.025+(hasBait?.025:0),.115,.24);
  const required=clamp(4.5-(rod-1)*.34-(hasBait?.45:0),2.5,4.5);
  const limit=17+(rod-1)*1.25+(hasBait?1:0);
  return {level:rod,weather:sky,bait:hasBait,zoneHalf,required,limit,time:0,zone:.52,velocity:0,fish:.52,inside:true,secured:0,progress:0,result:null};
}

/** Predictable but lively fish movement: gentle dives plus quicker turns. */
export function fishPosition(time,{weather='sunny',bait=false}={}){
  const weatherSpeed=weather==='rain'?1.12:weather==='cloudy'?.91:1;
  const t=Math.max(0,finite(time,0))*weatherSpeed*(bait?.86:1);
  const amplitude=bait?.78:1;
  return clamp(.52+amplitude*(.213*Math.sin(t*1.14)+.087*Math.sin(t*2.83)+.044*Math.sin(t*.43)),.12,.88);
}

/**
 * Advance an immutable challenge by seconds. Holding the reel pulls the
 * control zone upward; release lowers it. In zone: gain catch progress.
 * Outside the zone: a little progress slips away. No frame-rate-dependent
 * random draws. Long pause deltas are capped to avoid background-app losses.
 */
export function stepFishing(state,{reel=false}={},dt=1/60){
  if (!state || typeof state!=='object') throw new TypeError('Fishing state required.');
  if (state.result!==null) return state;
  const elapsed=clamp(finite(dt,0),0,.1);
  if (!elapsed) return state;
  const time=Math.min(state.limit,state.time+elapsed);
  const delta=time-state.time;
  const target=reel?.59:-.51;
  let velocity=state.velocity+(target-state.velocity)*(1-Math.exp(-delta*6.2));
  const unconstrained=state.zone+velocity*delta;
  const zone=clamp(unconstrained,state.zoneHalf,1-state.zoneHalf);
  if (zone!==unconstrained) velocity=0;
  const fish=fishPosition(time,state);
  const inside=Math.abs(fish-zone)<=state.zoneHalf;
  const secured=clamp(state.secured+delta*(inside?1:-.39),0,state.required);
  const progress=clamp(secured/state.required,0,1);
  const caught=secured>=state.required-1e-8;
  const result=caught?'caught':time>=state.limit-1e-8?'escaped':null;
  return {...state,time,zone,velocity,fish,inside,secured:caught?state.required:secured,progress:caught?1:progress,result};
}

let serial=0;
function pondArt(id,weather){
  const rain=weather==='rain';
  const cloudy=weather==='cloudy';
  return '<svg class="roa-fish-pond-art" viewBox="0 0 640 330" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs><linearGradient id="'+id+'sky" x2="0" y2="1"><stop stop-color="'+(rain?'#63838a':cloudy?'#9eb7a7':'#d9dcb0')+'"/><stop offset="1" stop-color="#b3cfa9"/></linearGradient><linearGradient id="'+id+'water" x2="0" y2="1"><stop stop-color="#488d83"/><stop offset=".36" stop-color="#2e726d"/><stop offset="1" stop-color="#16484f"/></linearGradient><linearGradient id="'+id+'bed" x2="0" y2="1"><stop stop-color="#416c58"/><stop offset="1" stop-color="#284e49"/></linearGradient><radialGradient id="'+id+'light"><stop stop-color="#fbf4c2" stop-opacity=".85"/><stop offset="1" stop-color="#fbf4c2" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="640" height="100" fill="url(#'+id+'sky)"/><circle cx="480" cy="21" r="85" fill="url(#'+id+'light)"/>' +
    '<path d="M0 65Q65 15 122 56T239 61Q310 6 372 45T505 39Q580 2 640 56V100H0Z" fill="#6f9d79"/><path d="M0 70Q86 53 130 74T275 63Q364 58 429 70T640 62V100H0Z" fill="#527e68"/><path d="M0 82Q120 75 250 83T485 80T640 85V103H0Z" fill="#416956"/>' +
    '<rect y="93" width="640" height="237" fill="url(#'+id+'water)"/><g fill="none" stroke="#aadac2" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"><path d="M5 108Q44 103 83 108M100 115L142 115M218 108L260 108M366 107Q412 101 457 107M515 115L570 115M600 106L635 106"/><path d="M42 138L79 138M114 159L151 159M475 145L529 145M566 166L618 166" stroke-opacity=".25"/></g>' +
    '<g fill="#b9ddc9" opacity=".14"><path d="M389 96L427 96L506 292L453 292Z"/><path d="M445 96L463 96L601 330H564Z"/><path d="M374 96L387 96L407 246H385Z"/></g>' +
    '<path d="M0 302Q58 280 108 297T217 303T332 297T448 306T640 288V330H0Z" fill="url(#'+id+'bed)"/><g fill="#7c9580" stroke="#2b5b51" stroke-width="2"><ellipse cx="22" cy="302" rx="33" ry="12"/><ellipse cx="64" cy="308" rx="26" ry="12"/><ellipse cx="581" cy="301" rx="32" ry="15"/><ellipse cx="622" cy="313" rx="40" ry="14"/><ellipse cx="140" cy="317" rx="18" ry="8"/></g>' +
    '<g stroke="#86b176" stroke-width="3" stroke-linecap="round" fill="none"><path d="M12 302Q18 264 6 237M20 302Q23 259 40 242M29 301Q38 278 54 270M608 303Q602 260 590 241M618 305Q624 260 636 237M598 305Q593 285 576 278"/></g>' +
    '<g fill="#6f995e"><path d="M3 239Q-4 218 11 219Q17 233 3 239ZM37 246Q35 229 52 228Q53 241 37 246ZM587 243Q575 231 579 214Q597 227 587 243ZM633 241Q627 219 638 210Q649 228 633 241Z"/></g>' +
    '<g fill="#c4dec9" opacity=".4"><circle cx="85" cy="191" r="2"/><circle cx="94" cy="177" r="3" fill="none" stroke="#bce3cf"/><circle cx="553" cy="213" r="3"/><circle cx="548" cy="197" r="4" fill="none" stroke="#bce3cf"/><circle cx="499" cy="257" r="2"/><circle cx="136" cy="249" r="4" fill="none" stroke="#bce3cf"/></g>' +
    '<g stroke-linecap="round" stroke-linejoin="round"><path d="M-14 3Q67 7 110 35Q147 58 206 57" fill="none" stroke="#553e31" stroke-width="8"/><path d="M-14 1Q67 6 110 34Q146 56 206 55" fill="none" stroke="#e1c38b" stroke-width="3"/><path d="M205 55Q244 61 250 95" fill="none" stroke="#f8f2d6" stroke-width="1.4" opacity=".82"/></g>' +
    '<g class="roa-fish-bobber"><path d="M250 88V98" stroke="#f6e8cd" stroke-width="2" stroke-linecap="round"/><ellipse cx="250" cy="105" rx="8" ry="11" fill="#f3d9aa" stroke="#653d35" stroke-width="1.4"/><path d="M242 105Q250 92 258 105Z" fill="#cb7057"/><path d="M236 115Q250 119 264 115" stroke="#cae6c6" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>' +
    (rain?'<g class="roa-fish-rain" stroke="#e4f2dc" stroke-opacity=".38" stroke-width="1.5" stroke-linecap="round"><path d="M45 10l-8 15m55 8-8 15m48-40-8 15m97 7-8 15m65-38-8 15m105 12-8 15m67-43-8 15m86 4-8 15m63-35-8 15m64 11-8 15"/></g>':'')+'</svg>';
}
function fishArt(id){
  return '<svg viewBox="0 0 90 44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="'+id+'fishcolor" x2=".8" y2="1"><stop stop-color="#ffe4a3"/><stop offset=".48" stop-color="#e2aa62"/><stop offset="1" stop-color="#bb7650"/></linearGradient></defs><path d="M14 22L2 8L4 22L2 36L15 25" fill="#cf8b5a" stroke="#603f36" stroke-width="2" stroke-linejoin="round"/><path d="M34 10L45 2L58 11M39 34L49 42L59 32" fill="#d39a67" stroke="#603f36" stroke-width="2" stroke-linejoin="round"/><path d="M12 22Q29 5 54 7Q76 9 87 22Q76 35 54 37Q29 38 12 22Z" fill="url(#'+id+'fishcolor)" stroke="#603f36" stroke-width="2.2" stroke-linejoin="round"/><path d="M27 17Q45 13 61 16M27 27Q45 31 58 28" fill="none" stroke="#ffe0a2" stroke-width="1.7" stroke-opacity=".9"/><path d="M36 13L38 32M46 11L48 34" stroke="#c68355" stroke-width="1.1" opacity=".75"/><circle cx="68" cy="18" r="4" fill="#fff5cc" stroke="#7b4f39" stroke-width="1"/><circle cx="69" cy="18" r="2.2" fill="#233f38"/><path d="M79 25l5-2" stroke="#7b4f39" stroke-width="1.2" stroke-linecap="round"/></svg>';
}

const STYLES=String.raw`
.roa-fish-overlay{position:fixed;inset:0;z-index:9999;isolation:isolate;display:grid;place-items:center;box-sizing:border-box;padding:calc(max(env(safe-area-inset-top),var(--safe-top,0px)) + 11px) calc(max(env(safe-area-inset-right),var(--safe-right,0px)) + 11px) calc(max(env(safe-area-inset-bottom),var(--safe-bottom,0px)) + 11px) calc(max(env(safe-area-inset-left),var(--safe-left,0px)) + 11px);background:radial-gradient(ellipse at 48% 28%,#345b49df,#142f2bf2 54%,#081d1cfa);color:#fff3d4;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overscroll-behavior:contain}
.roa-fish-overlay *{box-sizing:border-box}.roa-fish-overlay button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.roa-fish-overlay button:focus-visible{outline:2px solid #fff2ae;outline-offset:3px}.roa-fish-overlay [hidden]{display:none!important}
.roa-fish-dialog{width:min(760px,100%);max-height:100%;overflow:auto;scrollbar-width:thin;padding:19px;border-radius:22px;border:1px solid #ddc38a70;background:linear-gradient(145deg,#294b3efb,#183b32fd 65%,#102d28fd);box-shadow:0 18px 48px #071a1778,inset 0 0 0 5px #cbb77d13;position:relative;outline:none}
.roa-fish-dialog:before{content:"";position:absolute;inset:6px;border:1px solid #d5bd7534;border-radius:17px;pointer-events:none}
.roa-fish-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 3px;margin:0 0 12px}.roa-fish-kicker{font-size:10px;font-weight:800;letter-spacing:1.9px;color:#e3c88e;text-transform:uppercase}.roa-fish-head h2{font:700 clamp(25px,4vw,36px)/1.07 Georgia,"Times New Roman",serif;color:#fff0c1;margin:4px 0 0;letter-spacing:-.7px}.roa-fish-weather{font-size:11px;font-weight:650;color:#d7e8d0;background:#395c49;border:1px solid #b1c7a042;border-radius:18px;padding:7px 10px;white-space:nowrap}
.roa-fish-layout{display:grid;grid-template-columns:minmax(0,1.48fr) minmax(188px,1fr);gap:12px;align-items:stretch}
.roa-fish-scene{position:relative;isolation:isolate;border:1px solid #cae0b26b;border-radius:16px;overflow:hidden;height:clamp(220px,43vh,310px);background:#366c66;box-shadow:inset 0 0 0 4px #a9d0ad18,0 4px 12px #0f271e49;touch-action:none;user-select:none;cursor:default}
.roa-fish-scene.playing{cursor:pointer}.roa-fish-pond-art{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.roa-fish-bobber{animation:roa-bob 2.2s ease-in-out infinite;transform-origin:250px 105px}.roa-fish-rain{animation:roa-rain .65s linear infinite}
@keyframes roa-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(2.5px)}}@keyframes roa-rain{to{transform:translate(-9px,12px);opacity:.2}}
.roa-fish-track{position:absolute;left:50%;width:112px;top:24%;bottom:9%;translate:-50% 0;border-radius:16px;border:1px solid #c0e0b76b;background:repeating-linear-gradient(to bottom,#8fd9c323 0 1px,transparent 1px 19.8%),linear-gradient(90deg,#0b352fa3,#194b3ca0 65%,#0b352fa3);box-shadow:0 3px 8px #082c2a61,inset 0 0 12px #062e2a53;pointer-events:none}
.roa-fish-track:before,.roa-fish-track:after{position:absolute;right:-15px;font-size:12px;color:#daf0d4;text-shadow:0 1px 4px #113d36;font-weight:800;line-height:1}.roa-fish-track:before{content:"↑";top:4px}.roa-fish-track:after{content:"↓";bottom:4px}
.roa-fish-zone{position:absolute;left:4px;right:4px;top:48%;height:23%;border-radius:8px;transform:translateY(-50%);background:linear-gradient(90deg,#b7d9887b,#d9eca66f,#abcf818f);border:1.5px solid #ffebac;box-shadow:0 0 11px #dcecb07a,inset 0 0 0 2px #e1efba22;will-change:top,height;pointer-events:none}
.roa-fish-zone:before,.roa-fish-zone:after{content:"";position:absolute;width:4px;height:7px;top:50%;translate:0 -50%;background:#fff0b0;border-radius:2px}.roa-fish-zone:before{left:1px}.roa-fish-zone:after{right:1px}
.roa-fish-scene[data-inside="true"] .roa-fish-zone{background:linear-gradient(90deg,#a4d77eac,#cbef9e8c,#b3df85a1);border-color:#f7ffd0;box-shadow:0 0 16px #bde67c85,inset 0 0 0 2px #f4ffc232}
.roa-fish-marker{position:absolute;left:50%;top:48%;width:60px;height:30px;transform:translate(-50%,-50%);will-change:top;pointer-events:none;filter:drop-shadow(0 3px 2px #052a2c91)}.roa-fish-marker svg{width:100%;height:100%;display:block;overflow:visible}.roa-fish-scene[data-inside="true"] .roa-fish-marker{filter:drop-shadow(0 0 4px #fff1bba0) drop-shadow(0 3px 2px #052a2c91)}
.roa-fish-badge{position:absolute;left:8px;top:8px;display:flex;align-items:center;gap:6px;background:#1f463ba8;border:1px solid #d5e0b63b;border-radius:11px;padding:6px 8px;pointer-events:none;font-size:10px;font-weight:700;color:#eaf4d1}.roa-fish-badge:before{content:"";height:7px;width:7px;border-radius:50%;background:#d7c77d;box-shadow:0 0 7px #f6e49c8c}.roa-fish-scene[data-inside="true"] .roa-fish-badge:before{background:#bbec8d;box-shadow:0 0 7px #cdf4ac}
.roa-fish-preview-tip{position:absolute;bottom:8px;left:8px;right:8px;text-align:center;padding:7px 9px;border-radius:10px;background:#173f37bb;border:1px solid #a6caa04d;font-size:11px;line-height:1.3;color:#f2e7ca;pointer-events:none}
.roa-fish-side{display:flex;flex-direction:column;justify-content:center;gap:9px;padding:2px 0}.roa-fish-equipment{display:flex;flex-wrap:wrap;gap:5px}.roa-fish-tag{font-size:10px;font-weight:720;letter-spacing:.1px;padding:4px 8px;background:#3a604a;border:1px solid #c8d7a940;border-radius:12px;color:#d7e9bc}.roa-fish-side h3{font:700 19px/1.12 Georgia,serif;color:#ffebba;margin:1px 0}.roa-fish-side p{font-size:12px;line-height:1.35;color:#d0dfc8;margin:0}.roa-fish-controls{display:flex;flex-direction:column;gap:7px;margin-top:3px}.roa-fish-btn{min-height:43px;border-radius:11px;padding:7px 12px;background:#365d48;border:1px solid #d4cb9b58;color:#fff3ce;font-size:13px;font-weight:750;text-align:center}.roa-fish-btn:not(:disabled):hover{background:#477a59}.roa-fish-btn.primary{background:linear-gradient(145deg,#ffe6ac,#cda86d);border-color:#fff1b5;color:#284b39;box-shadow:inset 0 1px 0 #fff6cf;font-weight:840}.roa-fish-btn.primary:not(:disabled):hover{background:#ffedc5}.roa-fish-btn.link{min-height:30px;background:transparent;color:#d4dec0;border-color:transparent;font-size:11px}.roa-fish-btn:disabled{opacity:.55;cursor:default}.roa-fish-btn.reel{min-height:66px;display:grid;place-items:center;gap:2px;touch-action:none;user-select:none;transition:background .1s,box-shadow .1s;letter-spacing:.4px}.roa-fish-btn.primary.reel{background:linear-gradient(145deg,#ffe6ac,#d5af71);color:#163b2b;border-color:#fff1b5}.roa-fish-btn.primary.reel:hover{background:#ffdf9a;color:#173b2a}.roa-fish-btn.reel strong{font-size:17px;line-height:1.15}.roa-fish-btn.reel small{font-size:10px;font-weight:650;line-height:1.05;opacity:.86}.roa-fish-btn.reel[data-held="true"]{background:linear-gradient(145deg,#d9efa8,#91ba6a);box-shadow:inset 0 3px 8px #3f774773,0 0 13px #d5eda039;border-color:#e8ffca}
.roa-fish-metric{display:flex;flex-direction:column;gap:4px}.roa-fish-metric>div:first-child{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#f1e7c6;font-weight:740;font-size:11px}.roa-fish-metric b{font-variant-numeric:tabular-nums;color:#ffebac}.roa-fish-meter{height:9px;overflow:hidden;background:#0d2f28b0;border-radius:7px;border:1px solid #b6d6a033;box-shadow:inset 0 1px 3px #0b241e6e}.roa-fish-meter i{display:block;width:0;height:100%;border-radius:6px;background:linear-gradient(90deg,#80ba70,#d5ec9a);will-change:width}.roa-fish-meter.time i{background:linear-gradient(90deg,#c29455,#f4d18b);width:100%}.roa-fish-meter.time.urgent i{background:linear-gradient(90deg,#c66552,#f0ae74)}
.roa-fish-result{padding:10px 12px;border:1px solid #e7d4946e;border-radius:13px;background:#466d4a9e;box-shadow:0 3px 12px #102f2441}.roa-fish-result strong{display:block;font:700 23px/1.2 Georgia,serif;color:#fff0c1;margin-bottom:4px}.roa-fish-result p{font-size:12px}.roa-fish-scene[data-result="caught"] .roa-fish-marker{filter:drop-shadow(0 0 8px #fff0b1);animation:roa-catch .72s ease-out both}.roa-fish-scene[data-result="escaped"] .roa-fish-marker{animation:roa-escape .58s ease-in both}@keyframes roa-catch{0%{scale:1}50%{scale:1.17}100%{scale:1}}@keyframes roa-escape{to{opacity:.15;translate:37px -8px}}
@media(max-height:500px) and (orientation:landscape){.roa-fish-overlay{padding:calc(max(env(safe-area-inset-top),var(--safe-top,0px)) + 5px) calc(max(env(safe-area-inset-right),var(--safe-right,0px)) + 7px) calc(max(env(safe-area-inset-bottom),var(--safe-bottom,0px)) + 5px) calc(max(env(safe-area-inset-left),var(--safe-left,0px)) + 7px)}.roa-fish-dialog{width:min(700px,100%);padding:11px 14px;border-radius:15px}.roa-fish-dialog:before{border-radius:11px}.roa-fish-head{margin-bottom:8px;padding:0 2px}.roa-fish-head h2{font-size:25px;margin-top:2px}.roa-fish-kicker{font-size:9px;letter-spacing:1.6px}.roa-fish-weather{font-size:10px;padding:5px 8px}.roa-fish-layout{grid-template-columns:minmax(0,1.45fr) minmax(182px,1fr);gap:9px}.roa-fish-scene{height:clamp(155px,60vh,225px);border-radius:13px}.roa-fish-side{gap:6px;padding:0}.roa-fish-side h3{font-size:17px}.roa-fish-side p{font-size:11px}.roa-fish-tag{font-size:9px;padding:3px 7px}.roa-fish-controls{gap:5px;margin-top:1px}.roa-fish-btn{min-height:36px;font-size:12px;padding:6px 10px;border-radius:9px}.roa-fish-btn.reel{min-height:54px}.roa-fish-btn.reel strong{font-size:15px}.roa-fish-btn.reel small{font-size:9px}.roa-fish-btn.link{min-height:26px;font-size:10px}.roa-fish-track{width:91px}.roa-fish-marker{width:52px;height:26px}.roa-fish-meter{height:7px}.roa-fish-badge,.roa-fish-preview-tip{font-size:9px;padding:4px 6px}.roa-fish-result{padding:8px 9px}.roa-fish-result strong{font-size:20px}}
@media(max-width:550px) and (orientation:portrait){.roa-fish-dialog{padding:14px;border-radius:18px}.roa-fish-dialog:before{border-radius:13px}.roa-fish-head{margin-bottom:10px;gap:7px}.roa-fish-head h2{font-size:28px}.roa-fish-kicker{font-size:9px;letter-spacing:1.3px}.roa-fish-weather{font-size:10px;padding:6px 9px}.roa-fish-layout{grid-template-columns:1fr;gap:10px}.roa-fish-scene{height:clamp(177px,36vh,275px)}.roa-fish-side{gap:7px}.roa-fish-controls{gap:6px}.roa-fish-btn.reel{min-height:59px}}
@media(prefers-reduced-motion:reduce){.roa-fish-bobber,.roa-fish-rain,.roa-fish-marker{animation:none!important}.roa-fish-btn{transition:none!important}}
`;

/**
 * Self-contained DOM UI. Prep cancel invokes only onCancel. After starting,
 * abort/timeout settle caught:false; success settles caught:true. The result
 * callback occurs exactly once after a short result display or immediate press.
 * Returned cleanup tears down RAF, timers, event listeners & DOM, without
 * settling anything; useful if the app externally closes a modal.
 */
export function openFishing({container,level=1,weather='sunny',bait=false,onFinish,onCancel}={}){
  if(!container||typeof container.appendChild!=='function')throw new TypeError('Fishing requires a DOM container.');
  if(typeof onFinish!=='function')throw new TypeError('Fishing requires onFinish.');
  const doc=container.ownerDocument||document;
  const win=doc.defaultView||window;
  const prev=doc.activeElement;
  const id='roaFish'+(++serial);
  let state=createFishingState({level,weather,bait});
  let phase='prep',held=false,closed=false,frame=0,last=0,settleTimer=null,pointer=null;
  const overlay=doc.createElement('section');
  overlay.className='roa-fish-overlay';
  const style=doc.createElement('style');style.textContent=STYLES;overlay.appendChild(style);
  const dialog=doc.createElement('section');
  dialog.className='roa-fish-dialog';dialog.tabIndex=-1;
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby',id+'Title');
  dialog.innerHTML='<header class="roa-fish-head"><div><div class="roa-fish-kicker">Долина терновника · рыбалка</div><h2 id="'+id+'Title">Тихая заводь</h2></div><div class="roa-fish-weather">'+WEATHER_LABELS[state.weather]+'</div></header>'+
    '<div class="roa-fish-layout"><div class="roa-fish-scene" data-inside="true" aria-label="Зона ловли и движущаяся рыба">'+pondArt(id,state.weather)+'<div class="roa-fish-track"><div class="roa-fish-zone"></div><div class="roa-fish-marker">'+fishArt(id)+'</div></div><div class="roa-fish-badge">Рыба в зоне</div><div class="roa-fish-preview-tip">Совмещайте золотистую зону с рыбой</div></div>'+
    '<div class="roa-fish-side"><div class="roa-fish-equipment"><span class="roa-fish-tag">Удочка · ур. '+state.level+'</span><span class="roa-fish-tag">'+(state.bait?'С наживкой':'Без наживки')+'</span></div>'+
    '<div data-fish="intro"><h3>Забросьте удочку</h3><p>Удерживайте кнопку или пробел — зона поднимается. Отпустите — опускается. Держите рыбу внутри зоны до заполнения шкалы улова.</p></div>'+
    '<div class="roa-fish-metric" data-fish="progress" hidden><div><span>Улов</span><b data-fish="progress-label">0%</b></div><div class="roa-fish-meter" role="progressbar" aria-label="Прогресс улова" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>'+
    '<div class="roa-fish-metric" data-fish="time" hidden><div><span>Осталось времени</span><b data-fish="time-label">'+Math.ceil(state.limit)+' сек.</b></div><div class="roa-fish-meter time" role="progressbar" aria-label="Оставшееся время" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div></div>'+
    '<div class="roa-fish-result" data-fish="result" hidden role="status" aria-live="polite"><strong></strong><p></p></div>'+
    '<div class="roa-fish-controls"><button type="button" class="roa-fish-btn primary" data-fish="start">Забросить удочку</button><button type="button" class="roa-fish-btn link" data-fish="cancel">Отмена</button><button type="button" class="roa-fish-btn primary reel" data-fish="reel" aria-pressed="false" hidden><strong>УДЕРЖИВАТЬ</strong><small>Пробел или касание</small></button><button type="button" class="roa-fish-btn link" data-fish="abort" hidden>Прервать ловлю</button><button type="button" class="roa-fish-btn primary" data-fish="collect" hidden>Вернуться</button></div></div></div>';
  overlay.appendChild(dialog);container.appendChild(overlay);
  const $=name=>dialog.querySelector('[data-fish="'+name+'"]');
  const scene=dialog.querySelector('.roa-fish-scene'),zone=dialog.querySelector('.roa-fish-zone'),marker=dialog.querySelector('.roa-fish-marker'),badge=dialog.querySelector('.roa-fish-badge'),tip=dialog.querySelector('.roa-fish-preview-tip'),heading=dialog.querySelector('h2');
  const progressMeter=$('progress').querySelector('.roa-fish-meter'),timeMeter=$('time').querySelector('.roa-fish-meter'),progressFill=progressMeter.querySelector('i'),timeFill=timeMeter.querySelector('i');
  let lastInside=null,lastProgress=-1,lastTime=-1;
  function paint(){
    zone.style.top=((1-state.zone)*100).toFixed(3)+'%';
    zone.style.height=(state.zoneHalf*200).toFixed(2)+'%';
    marker.style.top=((1-state.fish)*100).toFixed(3)+'%';
    if(lastInside!==state.inside){
      lastInside=state.inside;scene.dataset.inside=String(state.inside);
      badge.textContent=state.inside?'Рыба в зоне':'Рыба уходит';
    }
    const percent=Math.round(state.progress*100);
    const remain=Math.max(0,state.limit-state.time),seconds=Math.ceil(remain),remainPercent=Math.round(remain/state.limit*100);
    progressFill.style.width=(state.progress*100).toFixed(2)+'%';
    timeFill.style.width=(remain/state.limit*100).toFixed(2)+'%';
    if(percent!==lastProgress){lastProgress=percent;$('progress-label').textContent=percent+'%';progressMeter.setAttribute('aria-valuenow',String(percent))}
    if(seconds!==lastTime){lastTime=seconds;$('time-label').textContent=seconds+' сек.'}
    timeMeter.setAttribute('aria-valuenow',String(remainPercent));
    timeMeter.classList.toggle('urgent',remain<5);
  }
  function setHeld(value){
    held=phase==='play'&&Boolean(value);
    $('reel').dataset.held=String(held);$('reel').setAttribute('aria-pressed',String(held));
  }
  function updateFocusables(){return [...dialog.querySelectorAll('button:not([hidden]):not(:disabled)')]}
  function cleanup(){
    if(closed)return;
    closed=true;setHeld(false);
    if(frame)win.cancelAnimationFrame(frame);
    if(settleTimer!==null)win.clearTimeout(settleTimer);
    doc.removeEventListener('keydown',onKeyDown,true);
    doc.removeEventListener('keyup',onKeyUp,true);
    doc.removeEventListener('visibilitychange',onVisibility);
    win.removeEventListener('blur',release);
    overlay.remove();
    if(prev&&prev.isConnected&&typeof prev.focus==='function')prev.focus({preventScroll:true});
  }
  function finishNow(caught){
    if(closed)return;
    cleanup();
    onFinish({caught:Boolean(caught)});
  }
  function cancel(){
    if(closed||phase!=='prep')return;
    cleanup();if(typeof onCancel==='function')onCancel();
  }
  function showResult(caught,aborted=false){
    if(closed||phase!=='play')return;
    phase='result';release();
    if(frame){win.cancelAnimationFrame(frame);frame=0}
    scene.classList.remove('playing');scene.dataset.result=caught?'caught':'escaped';
    heading.textContent=caught?'Отличный улов!':aborted?'Ловля прервана':'Рыба сорвалась';
    badge.textContent=caught?'Поймана':aborted?'Ловля завершена':'Сорвалась';
    $('reel').hidden=true;$('abort').hidden=true;
    $('result').hidden=false;
    $('result').querySelector('strong').textContent=caught?'Поймали!':aborted?'Удочка смотана':'Не в этот раз';
    $('result').querySelector('p').textContent=caught?'Улов ждёт вас у берега.':aborted?'Улов не получен.':'Рыба ушла. Попробуйте снова.';
    $('collect').hidden=false;
    $('collect').textContent=caught?'Забрать улов':'Вернуться';
    $('collect').focus({preventScroll:true});
    $('collect').onclick=()=>finishNow(caught);
    settleTimer=win.setTimeout(()=>finishNow(caught),caught?1250:1100);
  }
  function tick(ts){
    if(closed||phase!=='play')return;
    const dt=last?Math.max(0,(ts-last)/1000):0;last=ts;
    state=stepFishing(state,{reel:held},dt);paint();
    if(state.result!==null){frame=0;showResult(state.result==='caught');return;}
    frame=win.requestAnimationFrame(tick);
  }
  function start(){
    if(closed||phase!=='prep')return;
    phase='play';heading.textContent='Рыба клюёт!';
    $('intro').hidden=true;$('start').hidden=true;$('cancel').hidden=true;tip.hidden=true;
    $('progress').hidden=false;$('time').hidden=false;$('reel').hidden=false;$('abort').hidden=false;
    scene.classList.add('playing');
    paint();$('reel').focus({preventScroll:true});
    frame=win.requestAnimationFrame(tick);
  }
  function release(){pointer=null;setHeld(false)}
  function pointerDown(e){
    if(phase!=='play'||pointer!==null||e.button>0)return;
    e.preventDefault();pointer=e.pointerId;
    try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
    setHeld(true);
  }
  function pointerUp(e){if(pointer===e.pointerId)release()}
  function onKeyDown(e){
    if(closed)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(phase==='prep')cancel();else if(phase==='play')showResult(false,true);else $('collect').click();
    }else if(phase==='play'&&(e.code==='Space'||e.key===' ')){
      e.preventDefault();e.stopImmediatePropagation();setHeld(true);
    }else if(e.key==='Tab'){
      const all=updateFocusables(),first=all[0],lastButton=all[all.length-1];
      if(!first){e.preventDefault();dialog.focus();return;}
      if(!dialog.contains(doc.activeElement)||(!e.shiftKey&&doc.activeElement===lastButton)||(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog))){
        e.preventDefault();e.stopImmediatePropagation();(e.shiftKey?lastButton:first).focus({preventScroll:true});
      }
    }
  }
  function onKeyUp(e){if(phase==='play'&&(e.code==='Space'||e.key===' ')){e.preventDefault();e.stopImmediatePropagation();setHeld(false);}}
  function onVisibility(){if(doc.hidden)release();last=0;}
  $('start').addEventListener('click',start);$('cancel').addEventListener('click',cancel);$('abort').addEventListener('click',()=>showResult(false,true));
  for(const target of [scene,$('reel')]){
    target.addEventListener('pointerdown',pointerDown);
    target.addEventListener('pointerup',pointerUp);
    target.addEventListener('pointercancel',pointerUp);
    target.addEventListener('lostpointercapture',pointerUp);
  }
  $('reel').addEventListener('keydown',e=>{if(phase==='play'&&e.key==='Enter'){e.preventDefault();setHeld(true)}});
  $('reel').addEventListener('keyup',e=>{if(e.key==='Enter'){e.preventDefault();setHeld(false)}});
  $('reel').addEventListener('blur',release);
  doc.addEventListener('keydown',onKeyDown,true);doc.addEventListener('keyup',onKeyUp,true);
  doc.addEventListener('visibilitychange',onVisibility);win.addEventListener('blur',release);
  paint();dialog.focus({preventScroll:true});
  return cleanup;
}
