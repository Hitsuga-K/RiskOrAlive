import {editAppearance} from './editor.js';
import {createWorld} from './world.js';
import {newGame,normalizeSave,getActions,perform,tick,settleCards,failFishing,rules} from './simulation.js';
import {openCards} from './cards.js';
import {openFishing} from './fishing.js';

const $=id=>document.getElementById(id);
const by=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const SAVE='riskoralive:save:v1',PREF='riskoralive:preferences:v2';
const native=!!window.ReactNativeWebView;
if(native)document.documentElement.dataset.native='true';
window.riskSetSafeArea=(area)=>{for(const key of ['top','right','bottom','left'])document.documentElement.style.setProperty('--safe-'+key,Math.max(0,Number(area?.[key])||0)+'px')};
let state=newGame(),world=null,ready=false,activePanel=null,cardCleanup=null,duelOpen=false,toastTimer,saveTimer,regionTimer,lastRegion='';
let toolMode='inspect';const toolModes={inspect:['✦','Осмотр'],till:['⚒','Мотыга'],water:['💧','Лейка'],axe:['🪓','Топор'],pickaxe:['⛏','Кирка'],rod:['🎣','Удочка'],baitRod:['🪱','С наживкой'],forage:['✋','Руки'],turnip:['🌱','Репа'],carrot:['🥕','Морковь'],berry:['🫐','Ягоды'],frostroot:['❄','Морозник'],harvest:['🌾','Сбор']};let preferences={quality:'medium',scenic:false};try{preferences={...preferences,...JSON.parse(localStorage.getItem(PREF)||'{}')}}catch{}
const npc={
  mira:{name:'Мира',role:'Торговка',icon:'🌼',description:'Добро пожаловать! У меня сезонные семена, товары и еда. Приноси урожай, рыбу и материалы — обменяемся.',location:'Лавка, центральная площадь'},
  rowan:{name:'Роуэн',role:'Мастер инструментов',icon:'🪵',description:'У меня есть мотыги, лейки, топоры и кирки. Инструменты можно улучшить за материалы и монеты.',location:'Северо-запад от площади'},
  finn:{name:'Финн',role:'Карточный мастер',icon:'✦',description:'Сыграем в «Лесные печати»? Собери отряд, брось стихийные дайсы и переиграй противника. Ставки — только вымышленные монеты игры.',location:'Южная часть площади'},
  luna:{name:'Луна',role:'Травница',icon:'🌿',description:'В лесу растут редкие травы и ягоды. Соберём настоящий гербарий?',location:'Сумеречный лес'},
  iris:{name:'Ирис',role:'Повар',icon:'🥣',description:'Тёплый обед делает даже дождливый день лучше. Здесь всегда ждут друзей.',location:'Рыночный квартал'},
  oren:{name:'Орен',role:'Рыбак',icon:'🐟',description:'У тихой воды время течёт медленнее. Купи удочку и попробуй поймать рыбу.',location:'Восточная пристань'}
};
const items={seeds:['🌱','Семена репы'],turnips:['🥕','Репа'],frostrootSeeds:['❄','Семена морозника'],frostroots:['❄','Морозник'],carrotSeeds:['🌾','Семена моркови'],carrots:['🥕','Морковь'],berrySeeds:['🌱','Семена ягод'],wood:['🪵','Дерево'],stone:['🪨','Камни'],berries:['🫐','Ягоды'],herbs:['🌿','Травы'],fish:['🐟','Рыба'],meal:['🥣','Обед'],fieldKit:['🧰','Набор'],bait:['🪱','Наживка']};
const weather={sunny:['Ясно','sun'],cloudy:['Облачно','cloud'],rain:['Дождь','rain']};
const cropNames={turnip:'Репа',carrot:'Морковь',berry:'Ягодный куст',frostroot:'Морозник'};
function prefSave(){try{localStorage.setItem(PREF,JSON.stringify(preferences))}catch{}}
function showToast(message){if(!message)return;$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200)}
function regionName(x,z){if(x<-10&&z<-7)return 'Сумеречный лес';if(x>10&&z<-5)return 'Рыночный квартал';if(x>12&&z>=-5)return 'Восточная пристань';if(z>10&&x<-2)return 'Цветочная долина';if(z>10)return 'Южный луг';return 'Площадь поселения'}
function showRegion(force=false){const region=regionName(state.player.x,state.player.z);if(region===lastRegion&&!force)return;lastRegion=region;$('region-name').textContent=region;$('region').classList.add('show');clearTimeout(regionTimer);regionTimer=setTimeout(()=>$('region').classList.remove('show'),2500)}
function saveNow(silent=true){if(!ready)return;clearTimeout(saveTimer);try{if(native)window.ReactNativeWebView.postMessage(JSON.stringify({type:'save',state}));else localStorage.setItem(SAVE,JSON.stringify(state));if(!silent)showToast('Прогресс сохранён.')}catch{if(!silent)showToast('Сохранить не удалось. Не закрывай игру.')}}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveNow(true),1600)}
const seasonName=()=>rules.seasons?.[state.calendar?.season]?.label||'Весна';
const clockText=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function renderHUD(){
 $('clock').textContent=seasonName()+' '+(state.calendar?.dayOfSeason||state.day)+' · '+clockText(state.minute);
 const [weatherName,weatherIcon]=weather[state.weather]||weather.sunny;
 $('weather-label').textContent=weatherName;
 $('weather-use').setAttribute('href','#ico-'+(state.minute>1200||state.minute<330?'moon':weatherIcon));
 $('coins').textContent=String(state.coins);
 for(const key of ['health','energy','hunger']){const value=Math.max(0,Math.min(100,state[key]??0));$(key+'-bar').style.width=value+'%';$(key+'-num').textContent=String(value)}
}
function refresh(){renderHUD();world?.setState(state)}
function syncPause(){world?.setPaused?.(Boolean(activePanel||duelOpen||!$('menu').hidden||!$('tools').hidden));world?.setOccluded?.(duelOpen||activePanel==='appearance');}
function apply(result,updateModal=true){
 if(!result?.state)return;
 const oldDay=state.day,oldLevel=state.level??1;
 state=result.state;refresh();saveNow(true);showToast(result.message);
 if(state.day!==oldDay)showRegion(true);
 if((state.level??1)>oldLevel)showToast('Новый уровень '+state.level+'! '+(result.message||''));
 if(updateModal&&activePanel)renderPanel(activePanel,result.message);
}
function closeMenu(){const menu=$('menu');menu.hidden=true;$('menu-button').setAttribute('aria-expanded','false');syncPause()}
function toggleMenu(){if(!ready||duelOpen||activePanel)return;closeTools();const menu=$('menu');menu.hidden=!menu.hidden;$('menu-button').setAttribute('aria-expanded',String(!menu.hidden));syncPause()}
function closePanel(){activePanel=null;$('modal').hidden=true;$('modal').classList.remove('wide');$('modal-content').replaceChildren();syncPause()}
function openPanel(id){if(duelOpen||!ready)return;if(id.startsWith('npc:')&&npcLocation(id.slice(4))?.visible===false){showToast('Житель сейчас дома. Приходи утром после 06:00.');return}closeTools();closeMenu();activePanel=id;renderPanel(id);$('modal').classList.toggle('wide',['map','help'].includes(id));$('modal').hidden=false;syncPause()}
function header(k,t,d){$('modal-kicker').textContent=k;$('modal-title').textContent=t;$('modal-description').textContent=d||''}
function actionButton(label,action,detail='',disabled=false,secondary=false){
 const button=by('button','action'+(secondary?' sub-action':''),label);
 if(detail)button.append(by('small','',detail));button.disabled=!!disabled;button.addEventListener('click',action);return button;
}
function listActions(content,id){
 const actions=getActions(state,id),stack=by('div','actions');
 for(const opt of actions){const b=actionButton(opt.label,()=>choose(opt.action),opt.detail,opt.disabled);b.dataset.actionId=opt.action;stack.append(b)}
 if(!actions.length)stack.append(by('p','','Сейчас здесь нечего делать.'));
 content.append(stack);
}
const itemName=k=>rules.itemNames?.[k]||items[k]?.[1]||k;
function inventory(content){
 if(state.tools){const toolBox=by('div','owned-tools');for(const [key,level]of Object.entries(state.tools)){const meta=rules.tools?.[key];const chip=by('span','tag',(meta?.label||key)+' · '+(level?'ур. '+level:'нет'));if(!level)chip.classList.add('not-owned');toolBox.append(chip)}if(state.water)toolBox.append(by('span','tag','Лейка: '+state.water.current+'/'+state.water.capacity));content.append(toolBox)}
 const grid=by('div','inventory-grid');
 for(const [key,value]of Object.entries(state.inventory)){
   const [glyph,label]=items[key]||['◈',itemName(key)];
   const card=by('div','inventory-item'+(!value?' empty':''));
   card.append(by('span','',glyph),by('b','',String(value)),document.createTextNode(label));grid.append(card)
 }
 content.append(grid);listActions(content,'inventory');
}
const questStatus=id=>id==='rowan'?state.quest?.status:state.quests?.[id]?.status;
function questRows(){
 return Object.entries(rules.quests||{}).map(([id,q])=>({id,q,status:questStatus(id)||'available'}));
}
function makeJournal(content){
 const active=questRows().filter(q=>q.status==='active'),done=questRows().filter(q=>q.status==='completed'),available=questRows().filter(q=>q.status==='available');
 const group=by('div','guide');
 const title=by('div','');title.append(by('strong','','Хозяйство · '+seasonName()+' '+(state.calendar?.dayOfSeason||state.day)+' · год '+(state.calendar?.year||1)));title.append(by('br'));title.append(document.createTextNode('Грядки '+state.plots.filter(p=>p.crop).length+'/'+state.plots.length+' · полито '+state.plots.filter(p=>p.watered).length+' · уровень '+(state.level||1)));group.append(title);
 if(state.tools&&(!state.tools.hoe||!state.tools.wateringCan||(!state.inventory.seeds&&!state.plots.some(p=>p.crop))))group.append(by('div','','Начало пути: купи мотыгу и лейку у Роуэна, а сезонные семена у Миры. Используй инструменты, чтобы вспахать землю и посадить урожай.'));
 for(const {id,q} of active){const row=by('article','');row.append(by('strong','',q.name),by('br'));row.append(document.createTextNode(Object.entries(q.required).map(([k,n])=>itemName(k)+' '+Math.min(state.inventory[k]||0,n)+'/'+n).join(' · ')));row.append(by('br'),document.createTextNode('Вернись к '+npc[id]?.name+'. Награда: '+q.reward.coins+' монет.'));group.append(row);}
 for(const {id,q} of available)group.append(by('div','',npc[id]?.name+' · '+q.name+' — поговори с жителем.'));
 for(const {q} of done)group.append(by('div','','✓ '+q.name+' — выполнено'));
 if(!active.length&&!available.length)group.append(by('div','','Все поручения выполнены! Собирай урожай, исследуй долину и играй с Финном.'));
 content.append(group);
 if(rules.milestones){const milestones=by('div','guide');milestones.append(by('strong','','Достижения'));for(const [key,m] of Object.entries(rules.milestones))milestones.append(by('div','',(state.milestones?.[key]?'✓ ':'')+m.label+' · '+Math.min(state.stats?.[m.stat]||0,m.target)+'/'+m.target));content.append(milestones)}
}
const mapPoints=[
 ['Дом',-7.3,-7],['Семена',4.6,-5.5],['Инструменты',-12.3,-11.5],['Таверна',6,5],['Лес',-18,-16],['Рынок',15,-9],['Пристань',22,11],['Пруд',8.35,.1],['Ферма',-4,9]];
function npcLocations(){const raw=world?.getNpcLocations?.()||[];return (Array.isArray(raw)?raw:Object.entries(raw).map(([id,value])=>({id,...value}))).map(n=>({...n,id:String(n.id||'').replace(/^npc:/,'')}))}
function npcLocation(key){return npcLocations().find(n=>n.id===key)}
function npcScheduleText(key){const n=npcLocation(key),hours=rules.shopHours?.[key],clock=hours?clockText(hours.open)+'–'+clockText(hours.close):'';if(n?.visible===false||n?.status==='home')return 'Дома · недоступен';if(n?.status==='leisure')return 'Гуляет · '+regionName(n.x,n.z);if(n?.status==='work')return 'На работе · '+clock;return npc[key]?.location+(clock?' · '+clock:'')}
const mapX=x=>300+x*9.5,mapY=z=>224+z*8.15;
function mapMarkup(){
 const p=(x,z)=>mapX(x)+','+mapY(z);
 const circle=(x,z,r,fill)=>'<circle cx="'+mapX(x)+'" cy="'+mapY(z)+'" r="'+r+'" fill="'+fill+'"/>';
 const dynamic=npcLocations().filter(n=>n.visible!==false&&n.status!=='home'&&Number.isFinite(n.x)&&Number.isFinite(n.z));
 const places=mapPoints.map(([label,x,z],i)=>'<g>'+circle(x,z,3,'#53694b')+'<text x="'+mapX(x)+'" y="'+(mapY(z)+(i%2===0?-10:14))+'" font-size="14" font-weight="700" fill="#1b4336" text-anchor="middle" paint-order="stroke" stroke="#e9e9c9" stroke-width="3">'+label+'</text></g>').join('');
 const markers=dynamic.map(n=>{const number=Object.keys(npc).indexOf(n.id)+1;return '<g><circle cx="'+mapX(n.x)+'" cy="'+mapY(n.z)+'" r="9" fill="'+(n.status==='work'?'#345e43':'#397d81')+'" stroke="#fff0c1" stroke-width="2"/><text x="'+mapX(n.x)+'" y="'+(mapY(n.z)+4)+'" font-size="12" font-weight="800" text-anchor="middle" fill="#fff5d5">'+number+'</text></g>'}).join('');
 const trees=Array.from({length:42},(_,i)=>{const angle=i*2.39996,x=-16+Math.cos(angle)*(1+i%8),z=-13+Math.sin(angle)*(2+i%8);return circle(x,z,3+i%3,'#46734d')}).join('');
 return '<svg viewBox="0 0 600 450" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема долины и позиция персонажа"><defs><pattern id="map-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#416c5d" opacity=".14"/></pattern></defs><rect width="600" height="450" fill="#91bdba"/><path d="M44 76Q66 27 161 36L262 23Q322 12 390 35L505 64 556 145 552 290 523 380 441 412 305 431 160 416 61 378 27 293 29 174Z" fill="#b9d1a2" stroke="#e8e4ba" stroke-width="11"/><path d="M44 76Q66 27 161 36L262 23Q322 12 390 35L505 64 556 145 552 290 523 380 441 412 305 431 160 416 61 378 27 293 29 174Z" fill="url(#map-grid)"/><path d="M463 40Q442 105 473 148T462 241Q439 300 488 361L505 411" fill="none" stroke="#81b7b9" stroke-width="27" stroke-linecap="round"/><path d="M'+p(-16,-13)+' Q'+p(-8,-5)+' '+p(0,0)+' T'+p(15,-9)+' M'+p(-12,-11)+' Q'+p(-5,-4)+' '+p(0,0)+' Q'+p(8,3)+' '+p(22,11)+' M'+p(0,0)+' Q'+p(-5,7)+' '+p(-7,15)+'" fill="none" stroke="#e7d4a0" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>'+trees+'<g fill="#927c53" opacity=".9">'+Array.from({length:9},(_,i)=>'<rect x="'+(mapX(-5)+(i%3)*12-7)+'" y="'+(mapY(4)+Math.floor(i/3)*10)+'" width="10" height="8" rx="1"/>').join('')+'</g>'+places+markers+'<circle cx="'+mapX(state.player.x)+'" cy="'+mapY(state.player.z)+'" r="11" fill="#f3cb73" opacity=".7"/><circle cx="'+mapX(state.player.x)+'" cy="'+mapY(state.player.z)+'" r="5" fill="#fff5c3" stroke="#244b3b" stroke-width="2"/><g transform="translate(550 42)" fill="#325c4a" text-anchor="middle"><path d="M0-15 6 6 0 2-6 6Z" fill="#325c4a"/><text y="17" font-size="10">С</text></g><text x="20" y="431" fill="#315849" font-size="12" font-weight="700">СХЕМА ДОЛИНЫ · НЕ В МАСШТАБЕ</text></svg>';
}
function renderPanel(id,lastMessage=''){
 const content=$('modal-content');content.replaceChildren();
 if(id==='inventory'){header('МОИ ВЕЩИ','Рюкзак',lastMessage||'Еда, урожай и материалы. Нажми на доступное действие, чтобы подкрепиться.');inventory(content);return;}
 if(id==='status'){
  header('МОЙ ПЕРСОНАЖ','Уровень '+(state.level||1),'Опыт '+(state.xp||0)+' · новые возможности открываются по мере развития.');
  for(const [key,label]of [['health','Здоровье'],['energy','Энергия'],['hunger','Сытость']]){
   const row=by('div','stat-detail '+key);const meter=by('div','detail-bar');const bar=by('i');bar.style.width=state[key]+'%';meter.append(bar);row.append(by('span','',label),meter,by('b','',state[key]+'/100'));content.append(row)
  }
  const info=by('div','guide');for(const t of ['Монеты: '+state.coins,'Урожай: '+(state.stats?.harvested||0)+' · рыба: '+(state.stats?.fishCaught||0),'Создано предметов: '+(state.stats?.crafted||0)+' · победы в дуэлях: '+(state.stats?.duelsWon||0)])info.append(by('div','',t));content.append(info);if(state.skills){const skillBox=by('div','guide');skillBox.append(by('strong','','Навыки'));for(const [key,skill]of Object.entries(state.skills))skillBox.append(by('div','',(rules.skills?.[key]?.label||key)+' · ур. '+skill.level+' · опыт '+skill.xp));content.append(skillBox)}return;
 }
 if(id==='villagers'){
  header('ДОЛИНА ТЕРНОВНИКА','Жители','У каждого жителя свой характер и дела. Найди их на карте и поговори в мире.');
  for(const [key,n]of Object.entries(npc)){
   const row=by('article','character-info'),bio=by('div');bio.append(by('strong','',n.name+' · '+n.role),by('small','',npcScheduleText(key)));row.append(by('div','character-avatar',n.icon),bio,by('div','friend','♥ '+(state.relationship[key]||0)+'/100'));content.append(row)
  }return;
 }
 if(id==='journal'){header('ДЕЛА НА СЕГОДНЯ','Дневник',lastMessage||'Поручения жителей, хозяйство и достижения.');makeJournal(content);return;}
 if(id==='map'){
  header('ИССЛЕДУЙ И НАЙДИ СВОЁ МЕСТО','Карта долины','Золотая точка — твоё местоположение. Иди по дорожкам, чтобы открыть новые места.');
  const card=by('div','map-card');card.innerHTML=mapMarkup();const legend=by('div','map-legend');Object.entries(npc).forEach(([id,n],i)=>{const location=npcLocation(id);const row=by('div','map-legend-row '+(location?.status==='home'?'at-home':location?.status==='leisure'?'at-leisure':'at-work'));const number=by('b','map-number',String(i+1));const info=by('span');info.append(by('strong','',n.name),by('small','',location?.status==='home'?'Дома':location?.status==='leisure'?'Гуляет':location?.status==='work'?'На работе':n.role));row.append(number,info);legend.append(row)});card.append(legend);content.append(card);
  const caption=by('div','map-caption');caption.append(by('b','',lastRegion||regionName(state.player.x,state.player.z)),by('span','','Лес · деревня · рынок · пристань · цветочный луг'));content.append(caption);return;
 }
 if(id==='settings'){
  header('ПОДСТРОЙ МИР ПОД СЕБЯ','Настройки','Компактный интерфейс, управление и визуальные параметры.');
  const row=by('div','settings-row');row.append(by('span','','Качество 3D'));
  const select=by('select');select.setAttribute('aria-label','Качество графики');for(const [k,label]of [['low','Низкое'],['medium','Сбалансированное'],['high','Высокое']]){const opt=by('option','',label);opt.value=k;opt.selected=preferences.quality===k;select.append(opt)}select.onchange=()=>{preferences.quality=select.value;world?.setQuality?.(select.value);prefSave();showToast('Качество графики изменено.')};row.append(select);content.append(row);
  const zoom=by('div','settings-row');zoom.append(by('span','','Камера'));const controls=by('span');for(const [label,delta]of [['−',-1],['+',1]]){const b=by('button','',label);b.setAttribute('aria-label',delta>0?'Приблизить':'Отдалить');b.onclick=()=>world?.adjustZoom?.(delta);controls.append(b)}zoom.append(controls);content.append(zoom);
  const scenic=by('div','settings-row');scenic.append(by('span','','Режим без интерфейса'));const sb=by('button','','Включить');sb.onclick=()=>{closePanel();setScenic(true)};scenic.append(sb);content.append(scenic);return;
 }
 if(id==='help'){
  header('РИСКУЙ · ИССЛЕДУЙ · ЖИВИ','Добро пожаловать в долину','Тихое поселение на берегу реки стало твоим домом. Начни с 145 монет, познакомься с жителями и обустрой своё хозяйство.');
  const g=by('div','guide');
  for(const t of ['Движение: джойстик, WASD, стрелки или касание земли. Коснись объекта, чтобы подойти к нему, или нажми кнопку руки (E) рядом.','Ферма: купи мотыгу и лейку у Роуэна, семена у Миры. Выбери инструмент, вспаши землю, посади семя и полей. Наполняй лейку у пруда. Сезоны меняются каждые 28 дней. Собирай репу, морковь и ягоды.','Исследование: лес, рынок, пристань и луг. Мира торгует, Роуэн чинит, Луна знает травы, Ирис готовит, Орен ловит рыбу.','Орен продаёт удочку и наживку. Лови рыбу в отдельной мини-игре, улучшай инструменты у Роуэна, готовь еду и развивай навыки.','Финн: «Лесные печати», оригинальная карточная дуэль со стихийными дайсами и виртуальными монетами.','Меню ⋯: карта, дневник, настройки. Прогресс автоматически сохраняется. Щипок или колесо мыши меняют масштаб.'])g.append(by('div','',t));
  content.append(g,actionButton('Выйти в долину',closePanel));return;
 }
 if(id.startsWith('npc:')){
  const who=id.split(':')[1],n=npc[who];if(!n){closePanel();return}
  header(n.role.toUpperCase(),n.icon+' '+n.name,lastMessage||n.description);
  const friend=by('span','tag','♥ Дружба '+(state.relationship[who]||0)+'/100');content.append(friend);const hours=rules.shopHours?.[who];if(hours&&Array.isArray(hours))content.append(by('span','tag','Лавка '+clockText(hours[0])+'–'+clockText(hours[1])));else if(hours&&typeof hours==='object'){const open=hours.open??hours.start,close=hours.close??hours.end;if(Number.isFinite(open)&&Number.isFinite(close))content.append(by('span','tag','Лавка '+clockText(open)+'–'+clockText(close)))}
  listActions(content,id);return;
 }
 if(id.startsWith('plot:')){
  const idx=Number(id.split(':')[1]),p=state.plots[idx];if(!p){closePanel();return}
  const days=rules.crops?.[p.crop]?.days??2;
  header('ХОЗЯЙСТВО','Грядка № '+(idx+1),lastMessage||(!p.crop?(p.tilled?'Вспаханная земля. Выбери, что посадить.':'Невспаханная земля. Сначала обработай мотыгой.'):p.growth>=days?cropNames[p.crop]+' · урожай созрел!':cropNames[p.crop]+' · рост '+p.growth+'/'+days+' · '+(p.watered?'полита':'нужно полить')));
  listActions(content,id);return;
 }
 const views={home:['Мой дом','Отдохни до утра. Политые растения растут за ночь.'],pond:['Тихая вода','Попробуй поймать рыбу. Съешь её, приготовь или продай.'],tree:['Дерево','Ягодные деревья и ветки дают пищу и материал.'],rock:['Камень','Собирай камни для торговли, мастерской и поручений.'],forage:['Лесные травы','Собери дикорастущие травы и ягоды.'],shop:['Лавка Миры','Семена и урожай. Открыто с 06:00 до 19:00.'],craft:['Мастерская','Создавай полезные предметы из найденных ресурсов.']};
 const key=id.split(':')[0],v=views[key];if(!v){closePanel();return}
 header('ВЗАИМОДЕЙСТВИЕ',v[0],lastMessage||v[1]);listActions(content,id);
}
function actionAnimation(action){const parts=action.split(':');if(['till','plant','water','harvest','restore'].includes(parts[0])&&parts[1]!==undefined)world?.playAction?.(parts[0],'plot:'+parts[1]);else if(parts[0]==='gather')world?.playAction?.('gather',parts.slice(1).join(':'));}
function choose(action){
 if(action==='fish'||action.startsWith('fish:')){
  const option=getActions(state,action.includes('pond:1')?'pond:1':'pond').find(x=>x.action===action);
  if(!option||option.disabled){showToast(option?.detail||'Сейчас ловить рыбу нельзя.');return}
  closePanel();duelOpen=true;syncPause();let finished=false;
  const finish=outcome=>{if(finished)return;finished=true;duelOpen=false;if(typeof cardCleanup==='function')cardCleanup();cardCleanup=null;$('card-root').replaceChildren();if(outcome){const result=outcome.caught?perform(state,action):failFishing(state,action);apply(result,false);if(outcome.caught)world?.playAction?.('fish',action.includes('pond:1')?'pond:1':'pond')}syncPause()};
  try{cardCleanup=openFishing({container:$('card-root'),level:state.tools?.fishingRod||1,weather:state.weather,bait:action.includes('bait'),onFinish:finish,onCancel:()=>finish(null)})}catch(error){console.error(error);finish(null);showToast('Не удалось открыть рыбалку. Ресурсы сохранены.')}
  return;
 }
 const result=perform(state,action);
 if(result.cardStake){
  apply(result,false);closePanel();duelOpen=true;syncPause();
  const stake=result.cardStake,duelId=result.cardDuelId;let finished=false;
  const finish=outcome=>{if(finished)return;finished=true;const settled=settleCards(state,stake,{...outcome,duelId});duelOpen=false;if(typeof cardCleanup==='function')cardCleanup();cardCleanup=null;$('card-root').replaceChildren();apply(settled,false);syncPause()};
  try{cardCleanup=openCards({container:$('card-root'),stake,onFinish:finish,onCancel:()=>finish({cancelled:true})})}
  catch(error){console.error(error);finish({cancelled:true});showToast('Не удалось открыть карточную игру. Ставка возвращена.')}
  return;
 }
 const changed=result.state!==state;apply(result,true);if(changed)actionAnimation(action);
}
function closeTools(){const tray=$('tools');tray.hidden=true;$('tool-button').setAttribute('aria-expanded','false');syncPause()}
function toolBlock(mode){
 const tools=state.tools||{},inv=state.inventory||{};
 const key={till:'hoe',water:'wateringCan',axe:'axe',pickaxe:'pickaxe',rod:'fishingRod',baitRod:'fishingRod'}[mode];
 if(key&&!(tools[key]>0))return key==='fishingRod'?'У Орена':'У Роуэна';
 const seed={turnip:'seeds',carrot:'carrotSeeds',berry:'berrySeeds',frostroot:'frostrootSeeds'}[mode];
 if(seed&&!inv[seed])return 'Купить семена';
 if(mode==='baitRod'&&!inv.bait)return 'Нет наживки';
 return '';
}
function selectTool(mode){
 if(!toolModes[mode])return;const blocked=toolBlock(mode);if(blocked){showToast('Сначала приобрети: '+blocked);return;}
 toolMode=mode;const button=$('tool-button');button.classList.toggle('tool-active',mode!=='inspect');
 button.title=toolModes[mode][1];button.setAttribute('aria-label',toolModes[mode][1]);
 const glyph=$('tool-glyph');if(glyph){glyph.textContent=toolModes[mode][0];glyph.hidden=mode==='inspect';$('tool-ico').style.display=mode==='inspect'?'':'none'}
 closeTools();showToast(mode==='inspect'?'Осмотр объектов.':toolModes[mode][1]+' · коснись нужного объекта.');
}
function toggleTools(){
 if(!ready||activePanel||duelOpen)return;closeMenu();const tray=$('tools');if(!tray.hidden){closeTools();return}
 tray.replaceChildren();const title=by('div','menu-title');title.append(by('strong','','Инструменты'),by('small','','Работай прямо в мире'));tray.append(title);
 const grid=by('div','tool-grid');
 for(const [mode,[glyph,label]]of Object.entries(toolModes)){
  const blocked=toolBlock(mode);const b=by('button',(mode===toolMode?'selected ':'')+(blocked?'tool-locked':''));
  b.dataset.toolMode=mode;b.append(by('span','',glyph),document.createTextNode(label));
  if(blocked)b.append(by('small','',blocked));else if(mode==='water'&&state.water)b.append(by('small','',state.water.current+'/'+state.water.capacity));
  b.onclick=()=>selectTool(mode);grid.append(b)
 }tray.append(grid);tray.hidden=false;$('tool-button').setAttribute('aria-expanded','true');syncPause()
}
function interactWith(id){
 if(activePanel||duelOpen)return;
 if(toolMode==='inspect'){openPanel(id);return;}
 const actions=getActions(state,id);let wanted=null;
 if(id.startsWith('plot:')){
  const i=id.split(':')[1];
  wanted=toolMode==='till'?'till:'+i:toolMode==='turnip'?'plant:'+i:['carrot','berry','frostroot'].includes(toolMode)?'plant:'+i+':'+toolMode:toolMode==='water'||toolMode==='harvest'?toolMode+':'+i:null;
 }else if(id==='pond'||id==='pond:1'){
  if(toolMode==='water')wanted='refill:'+id;
  else if(toolMode==='rod'||toolMode==='baitRod')wanted=actions.find(a=>a.action.startsWith('fish')&&(toolMode==='baitRod')===a.action.includes('bait'))?.action;
 }else if(id.startsWith('tree:')&&toolMode==='axe'||id.startsWith('rock:')&&toolMode==='pickaxe'||(id.startsWith('forage:')||id.startsWith('tree:'))&&toolMode==='forage')wanted='gather:'+id;
 if(!wanted){openPanel(id);return;}
 const option=actions.find(a=>a.action===wanted);
 if(!option||option.disabled){showToast(option?.detail||'Этот инструмент сейчас нельзя применить. Выбери «Осмотр» для подробностей.');return}
 if(wanted==='fish'||wanted.startsWith('fish:')){choose(wanted);return}
 const result=perform(state,wanted),changed=result.state!==state;apply(result,false);if(changed)actionAnimation(wanted)
}
function showFallback(error){
 if($('world').querySelector('.fallback'))return;
 const wrapper=by('div','fallback'),inner=by('div','');inner.append(by('h2','','Мир недоступен на этом устройстве'),by('p','','3D-графика требует WebGL 2. Пока можно играть в текстовом режиме. '+String(error||'')));
 for(const[id,label]of [['home','Дом'],['npc:mira','Мира'],['npc:rowan','Роуэн'],['npc:finn','Финн'],['npc:luna','Луна'],['npc:iris','Ирис'],['npc:oren','Орен'],['craft','Мастерская'],['pond','Пруд'],['pond:1','Пристань'],['tree:0','Ягоды'],['tree:1','Дерево'],['rock:0','Камень'],['forage:0','Травы'],...Array.from({length:18},(_,i)=>['plot:'+i,'Грядка '+(i+1)])]){const b=by('button','',label);b.onclick=()=>openPanel(id);inner.append(b)}
 wrapper.append(inner);$('world').append(wrapper);
}
function openEditor(first=false){
 closeTools();closeMenu();activePanel='appearance';syncPause();
 editAppearance(state.appearance,first,look=>{
  if(look)state={...state,appearance:look};
  activePanel=null;
  if(first){startWorld();return}
  if(look){world?.updateAppearance?.(look);saveNow(false)}
  syncPause();
 });
}
function hydrate(raw){
 if(ready||activePanel==='appearance')return;
 state=normalizeSave(raw);
 if(!raw){openEditor(true);return}
 startWorld();
}
function startWorld(){
 ready=true;
 try{
  world=createWorld($('world'),{
   appearance:state.appearance,
   onMove(x,z){if(!Number.isFinite(x)||!Number.isFinite(z))return;state={...state,player:{x,z}};showRegion();scheduleSave()},
   onInteract(id){interactWith(id)},
   onError:showFallback
  });
  world?.setPosition(state.player.x,state.player.z);world?.setQuality?.(preferences.quality);
 }catch(error){console.error(error);showFallback(error.message)}
 refresh();saveNow(true);showRegion(true);

}
window.riskHydrate=hydrate;
if(native)window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));else{let raw=null;try{raw=localStorage.getItem(SAVE)}catch{}hydrate(raw)}
$('close').onclick=closePanel;$('modal').addEventListener('pointerdown',e=>{if(e.target===$('modal'))closePanel()});
$('menu-button').onclick=toggleMenu;$('tool-button').onclick=toggleTools;
for(const [button,panel]of [['bag','inventory'],['coin-chip','inventory'],['status-chip','status'],['clock-chip','journal'],['map','map'],['villagers','villagers'],['journal','journal'],['settings','settings'],['help','help']])$(button).onclick=()=>openPanel(panel);
$('appearance').onclick=()=>openEditor();
$('save').onclick=()=>{closeMenu();saveNow(false)};
$('interact').onclick=()=>{if(activePanel||duelOpen)return;closeTools();closeMenu();if(world?.interactNearest){if(world.interactNearest()===false)showToast('Подойди ближе к объекту.')}else showToast('Коснись объекта рядом.')};
const restore=by('button','restore-ui','Вернуть интерфейс');restore.id='restore-ui';restore.hidden=true;$('game').append(restore);restore.onclick=()=>setScenic(false);
function setScenic(enabled){$('game').classList.toggle('scenic',enabled);restore.hidden=!enabled;preferences.scenic=false;prefSave();if(enabled){toolMode='inspect';$('tool-button').classList.remove('tool-active');if($('tool-glyph')){$('tool-glyph').hidden=true;$('tool-ico').style.display=''}closeTools();showToast('Режим пейзажа.')}}
window.addEventListener('keydown',e=>{
 if(activePanel==='appearance'){e.stopImmediatePropagation();return}
 if(duelOpen)return;const k=e.key.toLowerCase();
 if(k==='escape'){if(activePanel)closePanel();else if(!$('tools').hidden)closeTools();else if(!$('menu').hidden)closeMenu();else if($('game').classList.contains('scenic'))setScenic(false);return}
 const shortcuts={i:'inventory','ш':'inventory',h:'help','р':'help',m:'map','ь':'map',j:'journal','о':'journal'};
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&shortcuts[k]){e.preventDefault();openPanel(shortcuts[k]);return}
 if((activePanel||!$('menu').hidden||!$('tools').hidden)&&['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','e','ц','ф','ы','в','у'].includes(k)){e.stopImmediatePropagation();e.preventDefault()}
},true);
let held=[0,0],activePointer=null,last=0;
const joystick=$('joystick'),knob=$('joy-knob');
function updateJoy(event){
 const rect=joystick.getBoundingClientRect(),radius=rect.width*.31;
 let x=(event.clientX-(rect.left+rect.width/2))/radius,z=(event.clientY-(rect.top+rect.height/2))/radius,len=Math.hypot(x,z);
 if(len>1){x/=len;z/=len;len=1}
 held=len<.13?[0,0]:[x,z];knob.style.transform='translate('+x*radius+'px,'+z*radius+'px)';
}
function stopJoy(){activePointer=null;held=[0,0];knob.style.transform='translate(0px,0px)';joystick.classList.remove('active')}
joystick.addEventListener('pointerdown',e=>{if(activePanel||duelOpen)return;closeTools();closeMenu();e.preventDefault();activePointer=e.pointerId;joystick.classList.add('active');try{joystick.setPointerCapture(e.pointerId)}catch{}updateJoy(e)});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===activePointer)updateJoy(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(type,stopJoy);
window.addEventListener('blur',stopJoy);
function movement(now){
 const delta=Math.min((now-last)/1000,.05)||0;last=now;
 if(world&&!activePanel&&!duelOpen&&$('menu').hidden&&$('tools').hidden&&(held[0]||held[1]))world.move((held[0]*.822+held[1]*.569)*delta*3.4,(-held[0]*.569+held[1]*.822)*delta*3.4);
 requestAnimationFrame(movement);
}
requestAnimationFrame(movement);
setInterval(()=>{if(ready&&!activePanel&&!duelOpen&&$('menu').hidden&&$('tools').hidden&&!document.hidden)apply(tick(state,2),false)},2200);
setInterval(()=>{if(world?.getNearest&&!activePanel&&!duelOpen){const nearest=world.getNearest();$('interact').classList.toggle('near',!!nearest);$('interact').setAttribute('aria-label',nearest?'Взаимодействовать с объектом рядом':'Взаимодействовать')}},500);
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveNow(true);stopJoy()}});
window.addEventListener('pagehide',()=>saveNow(true));

