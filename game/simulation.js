// RiskOrAlive v2: deterministic, immutable local-world simulation.
// Only fictional, non-purchasable coins exist. A duel reserves the stake;
// win pays 2x, draw/cancel returns it, loss spends it. Interrupted matches
// are refunded once on save migration/loading, then pendingDuel is cleared.
import {normalizeAppearance} from './appearance.js';
const VERSION = 3;
const MAX_STAT = 100;
const DAWN = 6 * 60;
const HUNGER_PERIOD = 30;
const PLOT_COUNT = 18;
const XP_STEP = 25;
const SKILL_STEP = 20;
const SEASONS = {spring:{label:'Весна'},summer:{label:'Лето'},autumn:{label:'Осень'},winter:{label:'Зима'}};
const SEASON_IDS=Object.keys(SEASONS);
const SKILLS={farming:{label:'Фермерство'},mining:{label:'Добыча'},gathering:{label:'Собирательство'},fishing:{label:'Рыбалка'}};
const TOOLS={
  hoe:{label:'Мотыга',shop:'rowan',price:14,upgradePrice:45,upgradeMaterials:{wood:4,stone:4}},
  wateringCan:{label:'Лейка',shop:'rowan',price:16,upgradePrice:45,upgradeMaterials:{wood:4,stone:4}},
  axe:{label:'Топор',shop:'rowan',price:20,upgradePrice:45,upgradeMaterials:{wood:4,stone:4}},
  pickaxe:{label:'Кирка',shop:'rowan',price:20,upgradePrice:45,upgradeMaterials:{wood:4,stone:4}},
  fishingRod:{label:'Удочка',shop:'oren',price:25,upgradePrice:45,upgradeMaterials:{wood:4,stone:4}},
};
const SHOP_HOURS={mira:{open:360,close:1140},rowan:{open:360,close:1020},luna:{open:360,close:1080},iris:{open:360,close:1260},oren:{open:360,close:1080},finn:{open:360,close:1320}};
export function calendarForDay(day){const n=Math.max(0,Math.floor(Number.isFinite(day)?day:1)-1),seasonIndex=Math.floor(n/28)%4;return {year:Math.floor(n/112)+1,season:SEASON_IDS[seasonIndex],dayOfSeason:n%28+1,seasonIndex};}
const NPCS = ['mira','rowan','finn','luna','iris','oren'];
const INVENTORY = {
  seeds:0, turnips:0, carrotSeeds:0, carrots:0, berrySeeds:0,frostrootSeeds:0,frostroots:0,
  wood:0, stone:0, berries:2, herbs:0, fish:0, bait:0, meal:0, fieldKit:0,
};
const CROP_RULES = {
  turnip: {days:2,seasons:['spring','summer','autumn'], seed:'seeds', produce:'turnips', yield:2, label:'репа', plant:'Посадить репу', harvest:'Собрать репу', water:'Полить репу', seedLabel:'1 семя репы', detail:'2 дня ежедневного полива'},
  carrot: {days:3,seasons:['spring','autumn'], seed:'carrotSeeds', produce:'carrots', yield:3, label:'морковь', plant:'Посадить морковь', harvest:'Собрать морковь', water:'Полить морковь', seedLabel:'1 семя моркови', detail:'3 дня ежедневного полива, урожай 3 шт.'},
  berry: {days:3,seasons:['spring','summer'], seed:'berrySeeds', produce:'berries', yield:4, label:'ягодный куст', plant:'Посадить ягодный куст', harvest:'Собрать ягоды', water:'Полить ягодный куст', seedLabel:'1 семя куста', detail:'Полив лишь для укоренения, куст даёт урожай снова'},
  frostroot:{days:2,seasons:['winter'],seed:'frostrootSeeds',produce:'frostroots',yield:3,label:'морозник',plant:'Посадить морозник',harvest:'Собрать морозник',water:'Полить морозник',seedLabel:'1 семя морозника',detail:'Зимняя культура, 2 дня полива'},
};
const ITEM_NAMES = {
  seeds:'семена репы',turnips:'репа',carrotSeeds:'семена моркови',carrots:'морковь',berrySeeds:'семена куста',
  frostrootSeeds:'семена морозника',frostroots:'морозник',wood:'древесина',stone:'камень',berries:'ягоды',herbs:'травы',fish:'рыба',bait:'наживка',meal:'походная еда',fieldKit:'полевой набор',
};
const WEATHER_CYCLE = ['sunny','cloudy','sunny','rain','cloudy','sunny','rain','sunny','cloudy','rain'];
const WEATHER = {sunny:'Ясно',cloudy:'Облачно',rain:'Дождь'};
export function weatherForDay(day) { return WEATHER_CYCLE[(Math.max(1,Math.floor(Number(day)||1))-1)%WEATHER_CYCLE.length]; }

const QUESTS = {
  rowan: {name:'Мост через ручей', required:{wood:4,stone:2}, reward:{coins:35,items:{seeds:3}}, intro:'Роуэн просит материалы для старого моста.', complete:'Соседи починили мост. Теперь тропа снова открыта!'},
  luna: {name:'Гербарий острова', required:{herbs:4,berries:2}, reward:{coins:30,items:{berrySeeds:2,carrotSeeds:2}}, intro:'Луне нужны свежие травы и ягоды для гербария.', complete:'Луна закончила гербарий и поделилась редкими семенами.'},
  iris: {name:'Общий ужин', required:{meal:2}, reward:{coins:45,items:{carrotSeeds:3,meal:1}}, intro:'Ирис хочет накрыть стол для всего посёлка. Приготовь две порции еды у мастерской.', complete:'На площади состоялся общий ужин. Все сыты и очень рады.'},
  oren: {name:'Секрет тихой воды', required:{fish:3,wood:2}, reward:{coins:40,items:{bait:3}}, intro:'Орен учит рыбачить, а пока просит три рыбы и древесину для снастей.', complete:'Орен починил снасти и поделился своей любимой наживкой.'},
};
const RECIPES = {
  meal: {label:'Приготовить рыбный обед ×2', required:{fish:1,turnips:1,herbs:1}, product:'meal', amount:2, energy:3, time:10, note:'Восстанавливает сытость, силы и здоровье'},
  stew: {label:'Приготовить ягодное рагу ×2', required:{berries:2,carrots:1,herbs:1}, product:'meal', amount:2, energy:3, time:10, note:'Растительный вариант походного обеда'},
  bait: {label:'Сделать наживку ×2', required:{berries:1,herbs:1}, product:'bait', amount:2, energy:1, time:5, note:'Удваивает обычный улов; в дождь +1 рыба'},
  fieldKit: {label:'Собрать полевой набор',required:{wood:4,stone:4},product:'fieldKit',amount:1,energy:5,time:15,note:'Постоянно снижает расход энергии при работе на 1'},
};
const BUY = {
  seeds:{price:12,amount:3,label:'Купить семена репы ×3'},
  carrotSeeds:{price:16,amount:3,label:'Купить семена моркови ×3'},
  berrySeeds:{price:18,amount:1,label:'Купить семя ягодного куста'},
  frostrootSeeds:{price:12,amount:3,label:'Купить семена морозника ×3'},
  berries:{price:8,amount:2,label:'Купить ягоды ×2'},
  herbs:{price:16,amount:2,label:'Купить травы ×2'},
  meal:{price:30,amount:1,label:'Купить походную еду'},
  bait:{price:8,amount:2,label:'Купить наживку ×2'},
};
const SELL = {turnips:10,carrots:12,frostroots:10,berries:3,fish:16,wood:3,stone:4,herbs:6,meal:22};
const FOOD = {
  berries:{label:'Съесть ягоды',hunger:20,health:5,energy:2},
  turnips:{label:'Съесть репу',hunger:30,health:10,energy:5},
  carrots:{label:'Съесть морковь',hunger:35,health:7,energy:8},
  frostroots:{label:'Съесть морозник',hunger:32,health:9,energy:6},
  fish:{label:'Приготовить рыбу',hunger:40,health:15,energy:8},
  meal:{label:'Съесть походный обед',hunger:55,health:18,energy:25},
};
const TRADES = {
  'luna:berrySeeds':{label:'Обменять травы на семена куста ×2',required:{herbs:3},reward:{berrySeeds:2}},
  'iris:meal':{label:'Обменять овощи на обед',required:{turnips:1,carrots:1},reward:{meal:1}},
  'oren:bait':{label:'Обменять рыбу на наживку ×3',required:{fish:1},reward:{bait:3}},
};
const STATS = {harvested:0,fishCaught:0,crafted:0,duelsWon:0,foraged:0,questsCompleted:0};
const MILESTONES = {
  firstHarvest:{label:'Первый урожай',stat:'harvested',target:2,reward:3},
  harvestFestival:{label:'Сад острова',stat:'harvested',target:20,reward:8},
  forager:{label:'Знаток троп',stat:'foraged',target:12,reward:5},
  angler:{label:'Хранитель ручья',stat:'fishCaught',target:8,reward:5},
  craftsman:{label:'Умелые руки',stat:'crafted',target:4,reward:5},
  goodNeighbor:{label:'Добрый сосед',stat:'questsCompleted',target:2,reward:6},
  islandFriend:{label:'Сердце посёлка',stat:'questsCompleted',target:4,reward:10},
  cardChampion:{label:'Мастер карт',stat:'duelsWon',target:3,reward:8},
};

const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const int=(v,fallback,lo=0,hi=99999)=>typeof v==='number' && Number.isFinite(v)?clamp(Math.round(v),lo,hi):fallback;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const statusOf=(x)=>['available','active','completed'].includes(x)?x:'available';
const freshPlot=()=>({tilled:false,crop:null,watered:false,growth:0});
const emptyTilledPlot=()=>({tilled:true,crop:null,watered:false,growth:0});
const freshResources=()=>Object.fromEntries([
  ...Array.from({length:24},(_,i)=>['tree:'+i,true]),
  ...Array.from({length:12},(_,i)=>['rock:'+i,true]),
  ...Array.from({length:12},(_,i)=>['forage:'+i,true]),
  ['pond',true],['pond:1',true],
]);
const freshTalk=()=>Object.fromEntries(NPCS.map(n=>[n,false]));
const copy=s=>({
  ...s,player:{...s.player},inventory:{...s.inventory},relationship:{...s.relationship},
  talkedToday:{...s.talkedToday},quest:{...s.quest},
  quests:Object.fromEntries(Object.entries(s.quests).map(([k,v])=>[k,{...v}])),
  plots:s.plots.map(p=>({...p})),resources:{...s.resources},upgrades:{...s.upgrades},
  stats:{...s.stats},milestones:{...s.milestones},calendar:{...s.calendar},tools:{...s.tools},water:{...s.water},skills:Object.fromEntries(Object.entries(s.skills).map(([k,v])=>[k,{...v}])),
  pendingDuel:s.pendingDuel?{...s.pendingDuel}:null,
});
const output=(state,message='',extra={})=>({state,message,...extra});
const option=(label,action,detail,disabled=false)=>({label,action,detail,disabled:!!disabled});
const cost=(s,n,tool)=>Math.max(1,n-(s.upgrades.fieldKit?1:0)-(tool&&s.tools[tool]===2?1:0));
const toolOwned=(s,k)=>s.tools[k]>0;
const toolMissing=(s,k)=>!toolOwned(s,k)?' · нужна '+TOOLS[k].label.toLowerCase()+' (у '+(TOOLS[k].shop==='oren'?'Орена':'Роуэна')+')':'';
const skillBonus=(s,k)=>s.skills[k].level>=3?1:0;
const waterCap=level=>level===2?24:level===1?12:0;
const growingSeason=(s,p)=>CROP_RULES[p.crop].seasons.includes(s.calendar.season);
const shopOpen=(s,n)=>s.minute>=SHOP_HOURS[n].open&&s.minute<SHOP_HOURS[n].close;
const shopNote=(s,n)=>shopOpen(s,n)?'':n==='finn'?' · Таверна закрыта до 06:00':' · Лавка закрыта до 06:00';
const seasonNames=c=>c.seasons.map(k=>SEASONS[k].label).join(', ');
function addSkill(s,k,xp){const entry=s.skills[k],before=entry.level;entry.xp=clamp(entry.xp+xp,0,999999);entry.level=1+Math.floor(entry.xp/SKILL_STEP);return entry.level>before?SKILLS[k].label+': уровень '+entry.level+(entry.level===3?' — +1 к добыче!':'.'):'';}
const enough=(s,c)=>s.energy>=c && s.hunger>0 && s.health>0;
const add=(s,k,n)=>{s.inventory[k]=clamp(s.inventory[k]+n,0,99999);};
const spend=(s,n)=>{s.energy=clamp(s.energy-n,0,MAX_STAT);};
const addCoins=(s,n)=>{s.coins=clamp(s.coins+n,0,999999);};
const have=(s,items)=>Object.entries(items).every(([k,n])=>s.inventory[k]>=n);
const take=(s,items)=>Object.entries(items).forEach(([k,n])=>add(s,k,-n));
const give=(s,items)=>Object.entries(items).forEach(([k,n])=>add(s,k,n));
const words=items=>Object.entries(items).map(([k,n])=>ITEM_NAMES[k]+' ×'+n).join(', ');
const levelOf=xp=>1+Math.floor(xp/XP_STEP);
const needsWater=p=>p.tilled===true && p.crop!==null && p.growth<CROP_RULES[p.crop].days && !(p.crop==='berry' && p.growth>0);
const ready=p=>p.tilled===true && p.crop!==null && p.growth>=CROP_RULES[p.crop].days;
const plantCost=s=>cost(s,3), waterCost=s=>cost(s,2,'wateringCan'), harvestCost=s=>cost(s,3), tillCost=s=>cost(s,2,'hoe'), restoreCost=s=>cost(s,1,'hoe');
const rawWeather=w=>own(WEATHER,w)?w:null;

function gainXP(s,n) {
  const prior=s.level;
  s.xp=clamp(s.xp+n,0,999999);
  const unlocked=[];
  for(const [id,m] of Object.entries(MILESTONES)) {
    if(!s.milestones[id] && s.stats[m.stat]>=m.target) {
      s.milestones[id]=true;
      s.xp=clamp(s.xp+m.reward,0,999999);
      unlocked.push('Достижение: «'+m.label+'».');
    }
  }
  s.level=levelOf(s.xp);
  if(s.level>prior) unlocked.push('Новый уровень: '+s.level+(prior<3&&s.level>=3?'! Теперь урожай даёт дополнительный плод.':'.'));
  return unlocked.join(' ');
}
const count=(s,k,n)=>{s.stats[k]=clamp(s.stats[k]+n,0,999999);};

export function newGame() {
  return {
    version:VERSION,appearance:normalizeAppearance(),day:1,minute:DAWN,player:{x:0,z:0},weather:'sunny',
    energy:100,hunger:90,health:100,coins:145,inventory:{...INVENTORY},calendar:calendarForDay(1),
    tools:Object.fromEntries(Object.keys(TOOLS).map(k=>[k,0])),water:{current:0,capacity:0},
    skills:Object.fromEntries(Object.keys(SKILLS).map(k=>[k,{xp:0,level:1}])),
    relationship:Object.fromEntries(NPCS.map(n=>[n,0])),talkedToday:freshTalk(),
    quest:{status:'available'},quests:{luna:{status:'available'},iris:{status:'available'},oren:{status:'available'}},
    plots:Array.from({length:PLOT_COUNT},freshPlot),resources:freshResources(),
    metabolism:0,pendingDuel:null,nextDuelId:1,upgrades:{fieldKit:false},
    stats:{...STATS},milestones:Object.fromEntries(Object.keys(MILESTONES).map(k=>[k,false])),level:1,xp:0,
  };
}

// Read legacy v1 and v2 saves without mutating caller data. The original nine
// plot indices stay the same; new ones are appended. Bad values are clamped.
export function normalizeSave(raw) {
  const d=newGame();
  if(typeof raw==='string') {try {raw=JSON.parse(raw);} catch {return d;}}
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return d;
  d.appearance=normalizeAppearance(raw.appearance);
  d.day=int(raw.day,d.day,1,999999);d.minute=int(raw.minute,d.minute,0,1439);
  d.weather=rawWeather(raw.weather)||weatherForDay(d.day);d.calendar=calendarForDay(d.day);
  const legacy=(!raw.tools || typeof raw.tools!=='object') && int(raw.version,1,1,VERSION)<3;
  for(const k of Object.keys(TOOLS))d.tools[k]=legacy?1:int(raw.tools?.[k],0,0,2);
  d.water.capacity=waterCap(d.tools.wateringCan);d.water.current=legacy?d.water.capacity:int(raw.water?.current,d.water.capacity,0,d.water.capacity);
  for(const k of Object.keys(SKILLS)){const xp=int(raw.skills?.[k]?.xp,0,0,999999);d.skills[k]={xp,level:1+Math.floor(xp/SKILL_STEP)};}
  for(const k of ['energy','hunger','health']) d[k]=int(raw[k],d[k],0,100);
  d.coins=int(raw.coins,d.coins,0,999999);
  d.metabolism=int(raw.metabolism,0,0,HUNGER_PERIOD-1);
  if(raw.player&&typeof raw.player==='object') for(const k of ['x','z']) {
    if(typeof raw.player[k]==='number'&&Number.isFinite(raw.player[k])) d.player[k]=clamp(raw.player[k],-30,30);
  }
  for(const k of Object.keys(INVENTORY)) d.inventory[k]=int(raw.inventory?.[k],d.inventory[k],0,99999);
  for(const k of NPCS) {
    d.relationship[k]=int(raw.relationship?.[k],0,0,100);
    d.talkedToday[k]=raw.talkedToday?.[k]===true;
  }
  d.quest.status=statusOf(raw.quest?.status);
  for(const id of ['luna','iris','oren']) d.quests[id].status=statusOf(raw.quests?.[id]?.status);
  d.plots=Array.from({length:PLOT_COUNT},(_,i)=>{
    const p=Array.isArray(raw.plots)?raw.plots[i]:null;
    return p&&own(CROP_RULES,p.crop)
      ? {tilled:true,crop:p.crop,watered:p.watered===true,growth:int(p.growth,0,0,CROP_RULES[p.crop].days)}
      : p?.tilled===true ? emptyTilledPlot() : freshPlot();
  });
  for(const k of Object.keys(d.resources)) d.resources[k]=raw.resources?.[k]!==false;
  d.upgrades.fieldKit=raw.upgrades?.fieldKit===true||d.inventory.fieldKit>0;
  d.inventory.fieldKit=d.upgrades.fieldKit?1:0;
  for(const k of Object.keys(STATS)) d.stats[k]=int(raw.stats?.[k],0,0,999999);
  const completed=[d.quest,...Object.values(d.quests)].filter(q=>q.status==='completed').length;
  d.stats.questsCompleted=Math.max(completed,d.stats.questsCompleted);
  for(const k of Object.keys(MILESTONES)) d.milestones[k]=raw.milestones?.[k]===true;
  d.xp=int(raw.xp,0,0,999999);
  d.level=levelOf(d.xp);
  d.nextDuelId=int(raw.nextDuelId,1,1,Number.MAX_SAFE_INTEGER-1);
  const pd=raw.pendingDuel;
  if(pd&&typeof pd==='object'&&[10,25].includes(pd.stake)&&Number.isSafeInteger(pd.id)&&pd.id>0&&pd.id<d.nextDuelId) addCoins(d,pd.stake);
  if(!d.health){d.health=50;d.energy=Math.max(d.energy,20);d.hunger=Math.max(d.hunger,20);}
  return d;
}

function nextDay(s,recovery='sleep') {
  // Growth applies to the day just ended, then next morning's rainfall
  // waters every new or established crop automatically.
  for(const p of s.plots) if(p.tilled&&p.crop) {
    const crop=CROP_RULES[p.crop];
    if(growingSeason(s,p)&&p.growth<crop.days&&(p.watered||s.weather==='rain'||(p.crop==='berry'&&p.growth>0))) p.growth+=1;
    p.watered=false;
  }
  s.day+=1;s.minute=DAWN;s.metabolism=0;s.weather=weatherForDay(s.day);s.calendar=calendarForDay(s.day);
  s.energy=recovery==='late'?80:100;
  s.hunger=clamp(s.hunger-6,0,100);
  s.health=clamp(s.health+(s.hunger>0?20:-5),0,100);
  if(s.health<=0||recovery==='rescue') {
    s.health=Math.max(50,s.health);s.hunger=Math.max(25,s.hunger);s.energy=Math.max(60,s.energy);
  }
  if(s.weather==='rain') for(const p of s.plots) if(p.tilled&&p.crop&&!ready(p)&&growingSeason(s,p)) p.watered=true;
  s.resources=freshResources();s.talkedToday=freshTalk();
}

function advance(s,elapsed) {
  let remain=elapsed,notes='';
  while(remain>0) {
    const chunk=Math.min(remain,1440-s.minute,HUNGER_PERIOD-s.metabolism);
    s.minute+=chunk;s.metabolism+=chunk;remain-=chunk;
    if(s.metabolism>=HUNGER_PERIOD) {
      s.metabolism=0;s.hunger=Math.max(0,s.hunger-1);
      if(!s.hunger) s.health=Math.max(0,s.health-4);
    }
    if(!s.health) {
      nextDay(s,'rescue');
      notes='Ты слишком устал. Соседи помогли добраться домой и накормили. День '+s.day+'.';break;
    }
    if(s.minute>=1440) {
      nextDay(s,'late');notes='Ночь прошла. День '+s.day+' · '+WEATHER[s.weather]+'.';
    }
  }
  return notes;
}
export function tick(state,minutes=1) {
  const elapsed=int(minutes,0,0,1440);
  if(!elapsed||state.pendingDuel)return output(state);
  const s=copy(state);return output(s,advance(s,elapsed));
}

const plotIds=/^plot:(?:[0-9]|1[0-7])$/;
const treeIds=/^tree:(?:[0-9]|1[0-9]|2[0-3])$/;
const rockIds=/^rock:(?:[0-9]|1[01])$/;
const forageIds=/^forage:(?:[0-9]|1[01])$/;
const isPond=id=>id==='pond'||id==='pond:1';
const hasFood=(s,k)=>s.inventory[k]>0&&(s.hunger<100||s.health<100||s.energy<100);
const questState=(s,id)=>id==='rowan'?s.quest:s.quests[id];
function foodOptions(s) {
  return Object.entries(FOOD).map(([id,f])=>option(f.label,'eat:'+id,
    '+'+f.hunger+' сытости · +'+f.health+' здоровья · +'+f.energy+' сил',!hasFood(s,id)));
}
function buyShop(k){return k==='meal'?'iris':k==='bait'?'oren':k==='herbs'?'luna':'mira';}
function sellShop(k){return k==='herbs'?'luna':k==='meal'?'iris':k==='fish'?'oren':k==='wood'||k==='stone'?'rowan':'mira';}
function buyOption(s,k){const b=BUY[k],shop=buyShop(k);return option(b.label,'buy:'+k,b.price+' монет'+shopNote(s,shop),s.coins<b.price||!shopOpen(s,shop));}
function sellOption(s,k){const shop=sellShop(k);return option('Продать: '+ITEM_NAMES[k],'sell:'+k,'+'+SELL[k]+' монет за 1 шт.'+shopNote(s,shop),!s.inventory[k]||!shopOpen(s,shop));}
function toolOption(s,k,upgrade=false){const t=TOOLS[k],shop=upgrade?'rowan':t.shop;return upgrade?option('Улучшить: '+t.label,'tool:upgrade:'+k,t.upgradePrice+' монет · '+words(t.upgradeMaterials)+' · уровень 2'+shopNote(s,shop),s.tools[k]!==1||s.coins<t.upgradePrice||!have(s,t.upgradeMaterials)||!shopOpen(s,shop)):option('Купить: '+t.label,'tool:buy:'+k,t.price+' монет · уровень 1'+shopNote(s,shop),s.tools[k]>0||s.coins<t.price||!shopOpen(s,shop));}
function talkOption(s,id,label) {return option('Поговорить '+label,'talk:'+id,s.talkedToday[id]?'Беседа сегодня уже повысила дружбу':'+1 дружба');}
function questOption(s,id) {
  const q=QUESTS[id],status=questState(s,id).status;
  const prefix=id==='rowan'?'quest:':'quest:'+id+':';
  if(status==='available')return option('Принять: '+q.name,prefix+'accept',q.intro+' '+words(q.required));
  if(status==='active')return option('Завершить: '+q.name,prefix+'complete',Object.entries(q.required).map(([k,n])=>ITEM_NAMES[k]+': '+Math.min(s.inventory[k],n)+'/'+n).join(' · ')+' · Награда '+q.reward.coins+' монет',!have(s,q.required));
  return option('Выполнено: '+q.name,prefix+'complete','Награда получена',true);
}
function tradeOption(s,id) {const t=TRADES[id];const shop=id.split(':')[0];return option(t.label,'trade:'+id,words(t.required)+' → '+words(t.reward)+shopNote(s,shop),!have(s,t.required)||!shopOpen(s,shop));}
function recipeOption(s,id) {
  const r=RECIPES[id];
  const made=id==='fieldKit'&&s.upgrades.fieldKit;
  return option(made?'Полевой набор готов':r.label,'craft:'+id,words(r.required)+' · '+r.energy+' энергии · '+r.note,made||!have(s,r.required)||!enough(s,r.energy));
}
function resourceInfo(id) {
  const i=Number(id.split(':')[1]);
  if(treeIds.test(id))return i%3===0?{label:'Собрать ягоды',items:{berries:3},energy:3,skill:'gathering'}:{label:'Срубить сухие ветки',items:{wood:2},energy:5,tool:'axe',skill:'gathering'};
  if(rockIds.test(id))return {label:'Добыть камень',items:{stone:2},energy:5,tool:'pickaxe',skill:'mining'};
  if(forageIds.test(id)) {
    // All herb patches and berry shrubs are reusable the following morning.
    return i%3===0?{label:'Собрать лесные ягоды',items:{berries:3},energy:2,skill:'gathering'}:
      i%3===1?{label:'Собрать ароматные травы',items:{herbs:3},energy:2,skill:'gathering'}:
      {label:'Собрать дары поляны',items:{herbs:2,berries:1},energy:2,skill:'gathering'};
  }
  return null;
}
function resourceYield(s,r){return Object.fromEntries(Object.entries(r.items).map(([k,n])=>[k,n+skillBonus(s,r.skill)+(r.tool&&s.tools[r.tool]===2?1:0)]));}
function fishYield(s,baited){return (s.weather==='rain'?2:1)+(baited?1:0)+skillBonus(s,'fishing')+(s.tools.fishingRod===2?1:0);}
function fishAction(id,baited) {
  return baited?'fish:bait:'+id:id==='pond'?'fish':'fish:'+id;
}
function farmReady(s,fn) {return s.plots.reduce((a,p,i)=>fn(p)?[...a,i]:a,[]);}
function bulkOptions(s) {
  const dry=farmReady(s,p=>needsWater(p)&&growingSeason(s,p)&&!p.watered&&s.weather!=='rain'),ripe=farmReady(s,ready);
  const opts=[];
  if(dry.length>1)opts.push(option('Полить все грядки','farm:waterAll',dry.length+' грядок · '+waterCost(s)*dry.length+' энергии · '+dry.length+' воды'+toolMissing(s,'wateringCan'),!toolOwned(s,'wateringCan')||!enough(s,waterCost(s)*dry.length)||s.water.current<dry.length));
  if(ripe.length>1)opts.push(option('Собрать весь урожай','farm:harvestAll',ripe.length+' грядок · '+harvestCost(s)*ripe.length+' энергии',!enough(s,harvestCost(s)*ripe.length)));
  return opts;
}
export function getActions(s,id) {
  if(s.pendingDuel||typeof id!=='string')return [];
  if(plotIds.test(id)) {
    const n=Number(id.split(':')[1]),p=s.plots[n];
    const bulk=bulkOptions(s);
    if(!p.tilled)return [option('Вспахать землю','till:'+n,'Свободная земля · '+tillCost(s)+' энергии · 3 минуты'+toolMissing(s,'hoe'),!toolOwned(s,'hoe')||!enough(s,tillCost(s))),...bulk];
    if(!p.crop)return [...Object.entries(CROP_RULES).map(([k,c])=>option(c.plant,'plant:'+n+(k==='turnip'?'':':'+k),
      c.seedLabel+' · '+plantCost(s)+' энергии · '+c.detail+' · Сезон: '+seasonNames(c),!c.seasons.includes(s.calendar.season)||!s.inventory[c.seed]||!enough(s,plantCost(s)))),
      option('Разровнять землю','restore:'+n,'Убрать пустую грядку · '+restoreCost(s)+' энергии'+toolMissing(s,'hoe'),!toolOwned(s,'hoe')||!enough(s,restoreCost(s))),...bulk];
    const c=CROP_RULES[p.crop];
    if(ready(p)) return [option(c.harvest,'harvest:'+n,(c.yield+(s.level>=3?1:0)+skillBonus(s,'farming'))+' шт. · '+harvestCost(s)+' энергии'+(p.crop==='berry'?' · куст останется':''),
      !enough(s,harvestCost(s))),...bulk];
    if(!growingSeason(s,p))return [option('Культура в спячке','water:'+n,'Возобновит рост в сезон: '+seasonNames(c),true),...bulk];
    return [option(!needsWater(p)?'Куст укоренился':p.watered||s.weather==='rain'?'Уже полито':c.water,'water:'+n,
      'Рост: '+p.growth+'/'+c.days+' · '+(!needsWater(p)?'после укоренения кусту полив не нужен':waterCost(s)+' энергии · 1 вода'+toolMissing(s,'wateringCan')+(s.water.current===0?' · лейка пуста, наполни у пруда':'')),
      !needsWater(p)||p.watered||s.weather==='rain'||!toolOwned(s,'wateringCan')||!s.water.current||!enough(s,waterCost(s))),...bulk];
  }
  const resource=resourceInfo(id);
  if(resource)return [option(resource.label,'gather:'+id,words(resourceYield(s,resource))+' · '+cost(s,resource.energy,resource.tool)+' энергии'+(resource.tool?toolMissing(s,resource.tool):'')+(!s.resources[id]?' · восстановится завтра':''),
    !s.resources[id]||(resource.tool&&!toolOwned(s,resource.tool))||!enough(s,cost(s,resource.energy,resource.tool)))];
  if(isPond(id)) {
    const energy=cost(s,7,'fishingRod'),missing=toolMissing(s,'fishingRod');
    return [
      option('Поймать рыбу',fishAction(id,false),'+'+fishYield(s,false)+' рыб · '+energy+' энергии'+(s.weather==='rain'?' · в дождь клюёт лучше':'')+missing,!s.resources[id]||!toolOwned(s,'fishingRod')||!enough(s,energy)),
      option('Рыбалка с наживкой',fishAction(id,true),'1 наживка · +'+fishYield(s,true)+' рыб · '+energy+' энергии'+missing,!s.resources[id]||!toolOwned(s,'fishingRod')||!s.inventory.bait||!enough(s,energy)),
      option('Наполнить лейку','refill:'+id,'Вода '+s.water.current+'/'+s.water.capacity+toolMissing(s,'wateringCan'),!toolOwned(s,'wateringCan')||s.water.current>=s.water.capacity),
    ];
  }
  if(id==='home')return [
    option('Поспать до утра','sleep','Новый день · завтра: '+WEATHER[weatherForDay(s.day+1)]),
    option('Отдохнуть у дома','rest','+25 сил · 30 минут',s.energy>=100||!s.hunger),
    ...foodOptions(s),...bulkOptions(s),
  ];
  if(id==='inventory')return foodOptions(s);
  if(id==='farm')return bulkOptions(s);
  if(id==='craft')return Object.keys(RECIPES).map(k=>recipeOption(s,k));
  if(id==='npc:mira'||id==='shop')return [
    ...(id==='npc:mira'?[talkOption(s,'mira','с Мирой')]:[]),...['seeds','carrotSeeds','berrySeeds','frostrootSeeds','berries'].map(k=>buyOption(s,k)),
    ...['turnips','carrots','frostroots','berries'].map(k=>sellOption(s,k)),
  ];
  if(id==='npc:rowan')return [talkOption(s,'rowan','с Роуэном'),questOption(s,'rowan'),...Object.keys(TOOLS).filter(k=>TOOLS[k].shop==='rowan'&&!s.tools[k]).map(k=>toolOption(s,k)),...Object.keys(TOOLS).filter(k=>s.tools[k]===1).map(k=>toolOption(s,k,true)),sellOption(s,'wood'),sellOption(s,'stone')];
  if(id==='npc:luna')return [talkOption(s,'luna','с Луной'),questOption(s,'luna'),tradeOption(s,'luna:berrySeeds'),buyOption(s,'herbs'),sellOption(s,'herbs')];
  if(id==='npc:iris')return [talkOption(s,'iris','с Ирис'),questOption(s,'iris'),buyOption(s,'meal'),sellOption(s,'meal'),tradeOption(s,'iris:meal')];
  if(id==='npc:oren')return [talkOption(s,'oren','с Ореном'),questOption(s,'oren'),...(!s.tools.fishingRod?[toolOption(s,'fishingRod')]:[]),buyOption(s,'bait'),tradeOption(s,'oren:bait'),sellOption(s,'fish')];
  if(id==='npc:finn')return [
    talkOption(s,'finn','с Финном'),
    option('Карточная дуэль — 10 монет','duel:10','Ставка 10 игровых монет'+shopNote(s,'finn'),s.coins<10||!shopOpen(s,'finn')),
    option('Карточная дуэль — 25 монет','duel:25','Ставка 25 игровых монет'+shopNote(s,'finn'),s.coins<25||!shopOpen(s,'finn')),
  ];
  return [];
}

const actionTarget=action=>{
  const [type,arg,arg2]=action.split(':');
  if(['till','restore','plant','water','harvest'].includes(type))return 'plot:'+arg;
  if(type==='gather')return action.slice(7);
  if(type==='fish')return arg==='bait'?action.slice('fish:bait:'.length):arg?action.slice('fish:'.length):'pond';
  if(type==='sleep'||type==='rest')return 'home';
  if(type==='eat')return 'inventory';
  if(type==='buy')return 'npc:'+buyShop(arg);
  if(type==='sell')return 'npc:'+sellShop(arg);
  if(type==='tool')return arg==='upgrade'?'npc:rowan':'npc:'+TOOLS[arg2]?.shop;
  if(type==='refill')return action.slice('refill:'.length);
  if(type==='talk')return 'npc:'+arg;
  if(type==='quest')return 'npc:'+(arg2?arg:'rowan');
  if(type==='duel')return 'npc:finn';
  if(type==='craft')return 'craft';
  if(type==='trade')return 'npc:'+arg;
  if(type==='farm')return 'farm';
  return '';
};

const DIALOGUE = {
  mira:{name:'Мира',lines:[
    'Когда я впервые приехала сюда, на площади был только каменный колодец. Теперь посмотри, сколько цветов!',
    'Репа растёт быстро, а моркови нужно чуть больше времени. Ягодные кусты после укоренения почти не требуют ухода.',
    'Вечерние огни мастерской — мой любимый вид. Ирис обычно готовит что-нибудь для соседей.',
  ],rain:'Дождь сегодня сделает половину работы за тебя. Грядки будут политые, даже если ты решишь погулять.'},
  rowan:{name:'Роуэн',lines:[
    'Старый мост построил мой дед. Я хочу, чтобы по нему снова могли пройти наши соседи.',
    'На дальних полянах можно собрать травы. Не забывай оставлять природе время на отдых — утром всё восстановится.',
    'Полевой набор в мастерской пригодится всем, кто много работает руками.',
  ],rain:'После дождя дерево становится темнее. Не тревожься, сухие ветки всё равно соберём.'},
  finn:{name:'Финн',lines:[
    'Коллекция карт досталась мне от странствующего книжника. В каждой — своя история.',
    'В дуэли важно обдумывать следующий ход. Не спеши тратить энергию на первую попавшуюся карту.',
    'Монеты — часть нашей дружеской игры. Даже проиграв, ты можешь спокойно пойти собирать урожай.',
  ],rain:'Слышишь капли? В дождливый вечер лучше всего устроить партию под крышей.'},
  luna:{name:'Луна',lines:[
    'У каждой травы на острове свой запах. Я собираю их в гербарий — помоги мне узнать больше.',
    'Ягодный куст не нужно сажать заново после урожая. Почти как хорошая дружба: она продолжается.',
    'Травы можно обменять у меня на семена кустов или использовать в походном обеде.',
  ],rain:'В дождь аромат трав становится сильнее. Мне нравится ходить по мокрым тропам.'},
  iris:{name:'Ирис',lines:[
    'Когда кто-нибудь устаёт после работы, я готовлю сытное рагу. Еда объединяет наш остров.',
    'Для рыбного обеда принеси рыбу, репу и травы. Из них получится две порции.',
    'Мой любимый вечер — когда на столе стоят блюда из урожая всех соседей.',
  ],rain:'Сегодня хочется горячего супа и уютного света из окон. Не забудь поесть.'},
  oren:{name:'Орен',lines:[
    'Вода всегда рассказывает что-нибудь тому, кто умеет слушать. Попробуй рыбалку на втором пруду.',
    'Обычная рыбалка приносит одну рыбу, а с наживкой улов становится больше.',
    'Два пруда дают разный вид на остров. Я стараюсь навещать оба, пока солнце высоко.',
  ],rain:'Рыба любит дождь. Сегодня обычный улов вдвое больше — самое время порыбачить!'},
};
function dialogue(s,id) {
  const d=DIALOGUE[id];
  if(id==='rowan'&&s.quest.status==='completed')return 'Роуэн: Мост снова в порядке. Спасибо тебе!';
  if(s.weather==='rain')return d.name+': '+d.rain;
  return d.name+': '+d.lines[(s.day-1+NPCS.indexOf(id))%d.lines.length];
}
function harvestPlot(s,p) {
  const c=CROP_RULES[p.crop],units=c.yield+(s.level>=3?1:0)+skillBonus(s,'farming');
  add(s,c.produce,units);count(s,'harvested',units);
  // Established berry bushes keep producing: 2 days until next harvest.
  if(p.crop==='berry') {p.growth=1;p.watered=false;} else Object.assign(p,emptyTilledPlot());
  return units;
}

export function perform(state,action) {
  if(typeof action!=='string')return output(state,'Действие недоступно.');
  if(state.pendingDuel)return output(state,'Сначала закончи карточную дуэль.');
  const target=actionTarget(action),o=getActions(state,target).find(a=>a.action===action);
  if(!o)return output(state,'Действие недоступно.');
  if(o.disabled){const closed=o.detail?.match(/(Таверна|Лавка) закрыта до 06:00/);return output(state,closed?closed[0]+'.':'Сейчас это действие недоступно. '+(o.detail||'Проверь силы и ресурсы.'));}
  const s=copy(state),[type,arg,arg2]=action.split(':');
  let minutes=0,message='',xp=0,skill=null,skillXP=0;
  switch(type) {
    case 'till':
      s.plots[Number(arg)]=emptyTilledPlot();spend(s,tillCost(s));minutes=3;skill='farming';skillXP=1;message='Земля вспахана. Теперь можно посадить семена.';break;
    case 'restore':
      s.plots[Number(arg)]=freshPlot();spend(s,restoreCost(s));minutes=2;message='Пустая грядка разровнена.';break;
    case 'plant':{
      const k=arg2||'turnip',c=CROP_RULES[k];
      add(s,c.seed,-1);spend(s,plantCost(s));s.plots[Number(arg)]={tilled:true,crop:k,watered:s.weather==='rain',growth:0};
      minutes=5;xp=1;skill='farming';skillXP=2;message='Посажено: '+c.label+'. '+(s.weather==='rain'?'Дождь уже полил грядку.':'Не забудь полить!');break;
    }
    case 'water':s.plots[Number(arg)].watered=true;spend(s,waterCost(s));s.water.current-=1;minutes=5;skill='farming';skillXP=1;
      message='Грядка полита. Рост продолжится к утру.';break;
    case 'harvest':{
      const p=s.plots[Number(arg)],label=CROP_RULES[p.crop].label;
      const units=harvestPlot(s,p);spend(s,harvestCost(s));minutes=5;xp=4;skill='farming';skillXP=5;
      message='Урожай собран: '+label+' ×'+units+'.';break;
    }
    case 'farm':{
      if(arg==='waterAll') {
        const ids=farmReady(s,p=>needsWater(p)&&growingSeason(s,p)&&!p.watered&&s.weather!=='rain');
        ids.forEach(i=>{s.plots[i].watered=true;});
        spend(s,waterCost(s)*ids.length);s.water.current-=ids.length;skill='farming';skillXP=ids.length;minutes=2*ids.length;message='Полито грядок: '+ids.length+'.';
      } else {
        const ids=farmReady(s,ready);let units=0;
        ids.forEach(i=>{units+=harvestPlot(s,s.plots[i]);});spend(s,harvestCost(s)*ids.length);
        minutes=2*ids.length;xp=4*ids.length;skill='farming';skillXP=5*ids.length;message='Урожай с '+ids.length+' грядок: '+units+' плодов.';
      }break;
    }
    case 'gather':{
      const r=resourceInfo(target);
      const items=resourceYield(s,r);give(s,items);spend(s,cost(s,r.energy,r.tool));s.resources[target]=false;count(s,'foraged',1);skill=r.skill;skillXP=r.skill==='mining'?3:2;
      minutes=resourceInfo(target).energy<=2?5:10;xp=1;message='Собрано: '+words(items)+'.';break;
    }
    case 'fish':{
      const baited=arg==='bait',qty=fishYield(s,baited);if(baited)add(s,'bait',-1);
      add(s,'fish',qty);count(s,'fishCaught',qty);spend(s,cost(s,7,'fishingRod'));s.resources[target]=false;
      minutes=15;xp=3;skill='fishing';skillXP=4;message='Улов! Рыба ×'+qty+(baited?' (с наживкой)':'')+'.';break;
    }
    case 'refill':s.water.current=s.water.capacity;minutes=2;message='Лейка наполнена: '+s.water.current+'/'+s.water.capacity+'.';break;
    case 'tool':{const t=TOOLS[arg2];if(arg==='buy'){addCoins(s,-t.price);s.tools[arg2]=1;}else{addCoins(s,-t.upgradePrice);take(s,t.upgradeMaterials);s.tools[arg2]=2;}if(arg2==='wateringCan'){s.water.capacity=waterCap(s.tools.wateringCan);s.water.current=s.water.capacity;}message=t.label+' теперь уровня '+s.tools[arg2]+'.';break;}
    case 'sleep':nextDay(s);return output(s,'Доброе утро! День '+s.day+' · '+WEATHER[s.weather]+'. '+(s.weather==='rain'?'Дождь полил грядки.':'Силы восстановлены.'));
    case 'rest':s.energy=Math.min(100,s.energy+25);minutes=30;message='Отдых завершён. Силы '+s.energy+'/100.';break;
    case 'eat':{
      const f=FOOD[arg];add(s,arg,-1);s.hunger=clamp(s.hunger+f.hunger,0,100);
      s.health=clamp(s.health+f.health,0,100);s.energy=clamp(s.energy+f.energy,0,100);
      minutes=5;message='Ты подкрепился. Сытость '+s.hunger+'/100, силы '+s.energy+'/100.';break;
    }
    case 'buy':{const b=BUY[arg];addCoins(s,-b.price);add(s,arg,b.amount);message='Куплено: '+ITEM_NAMES[arg]+' ×'+b.amount+'.';break;}
    case 'sell':{const price=SELL[arg];add(s,arg,-1);addCoins(s,price);message='Продано! +'+price+' монет.';break;}
    case 'talk':
      if(!s.talkedToday[arg]){s.relationship[arg]=Math.min(100,s.relationship[arg]+1);s.talkedToday[arg]=true;xp=1;}
      message=dialogue(s,arg);break;
    case 'quest':{
      const id=arg2?arg:'rowan',verb=arg2||arg,q=QUESTS[id],qs=questState(s,id);
      if(verb==='accept'){qs.status='active';message='Поручение принято: '+q.name+'. '+q.intro;}
      else {qs.status='completed';take(s,q.required);give(s,q.reward.items);addCoins(s,q.reward.coins);
        s.relationship[id]=Math.min(100,s.relationship[id]+3);count(s,'questsCompleted',1);xp=12;
        message=q.complete+' Награда: '+q.reward.coins+' монет, '+words(q.reward.items)+'.';}
      break;
    }
    case 'craft':{
      const r=RECIPES[arg];take(s,r.required);add(s,r.product,r.amount);spend(s,r.energy);
      if(arg==='fieldKit'){s.upgrades.fieldKit=true;s.inventory.fieldKit=1;}
      count(s,'crafted',1);minutes=r.time;xp=3;message='Готово: '+ITEM_NAMES[r.product]+' ×'+r.amount+'. '+r.note+'.';break;
    }
    case 'trade':{const t=TRADES[arg+':'+arg2];take(s,t.required);give(s,t.reward);message='Обмен выполнен: '+words(t.reward)+'.';break;}
    case 'duel':{
      const stake=Number(arg),id=s.nextDuelId++;addCoins(s,-stake);s.pendingDuel={id,stake};
      return output(s,'Финн готов к дуэли! Зарезервировано '+stake+' игровых монет.',{cardStake:stake,cardDuelId:id});
    }
    default:return output(state,'Действие недоступно.');
  }
  const progress=xp?gainXP(s,xp):'',skillProgress=skill?addSkill(s,skill,skillXP):'',clock=minutes?advance(s,minutes):'';
  return output(s,[message,progress,skillProgress,clock].filter(Boolean).join(' '));
}

// A failed fishing mini-game costs only an attempted cast; the fish remains available.
export function failFishing(state,action){if(typeof action!=='string'||action.split(':')[0]!=='fish'||state.pendingDuel)return output(state,'Рыбалка недоступна.');const target=actionTarget(action),o=getActions(state,target).find(a=>a.action===action);if(!o||o.disabled)return output(state,'Рыбалка сейчас недоступна.');const s=copy(state);if(action.startsWith('fish:bait:'))add(s,'bait',-1);spend(s,Math.ceil(cost(s,7,'fishingRod')/2));const clock=advance(s,8);return output(s,'Рыба сорвалась! Попробуй снова.'+(clock?' '+clock:''));}

export function settleCards(state,stake,result) {
  const pending=state.pendingDuel;
  if(!pending||pending.stake!==stake||!result||(result.duelId!==undefined&&result.duelId!==pending.id))return output(state,'Эта дуэль уже завершена или не начата.');
  if(!result.draw&&!result.cancelled&&typeof result.won!=='boolean')return output(state,'Результат дуэли неизвестен.');
  const s=copy(state);s.pendingDuel=null;
  if(result.draw||result.cancelled){addCoins(s,stake);return output(s,result.cancelled?'Дуэль отменена. Ставка возвращена.':'Ничья. Ставка возвращена.');}
  if(result.won){addCoins(s,stake*2);count(s,'duelsWon',1);const progress=gainXP(s,5);
    return output(s,'Победа в дуэли! Чистый выигрыш: '+stake+' монет.'+(progress?' '+progress:''));}
  return output(s,'Поражение. Потеряно '+stake+' игровых монет. Попробуй другую тактику!');
}

export const rules=Object.freeze({
  version:VERSION,maxStat:MAX_STAT,cropDays:CROP_RULES.turnip.days,dawn:DAWN,plotCount:PLOT_COUNT,
  crops:Object.freeze(CROP_RULES),weather:Object.freeze(WEATHER),quests:Object.freeze(QUESTS),
  recipes:Object.freeze(RECIPES),milestones:Object.freeze(MILESTONES),itemNames:Object.freeze(ITEM_NAMES),xpStep:XP_STEP,
  seasons:Object.freeze(SEASONS),tools:Object.freeze(TOOLS),shopHours:Object.freeze(SHOP_HOURS),skills:Object.freeze(SKILLS),skillStep:SKILL_STEP,
});

