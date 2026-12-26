import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame,normalizeSave,getActions,perform,tick,settleCards,rules,weatherForDay,calendarForDay,failFishing,
} from '../game/simulation.js';
const starter=()=>{const s=newGame();s.coins=60;s.inventory.seeds=6;s.inventory.carrotSeeds=2;s.inventory.berrySeeds=1;s.tools={hoe:1,wateringCan:1,axe:1,pickaxe:1,fishingRod:1};s.water={current:12,capacity:12};return s;};
const act=(s,a)=>perform(s,a).state;
const ids=(prefix,count)=>Array.from({length:count},(_,i)=>prefix+':'+i);
const has=(s,id,action)=>getActions(s,id).some(a=>a.action===action&&!a.disabled);

test('all world targets expose actions; interactions remain immutable',()=>{
  const s=starter();
  assert.equal(s.version,3);assert.equal(s.plots.length,18);
  const targets=['home','inventory','pond','pond:1','craft',
    ...['mira','rowan','finn','luna','iris','oren'].map(n=>'npc:'+n),
    ...ids('plot',18),...ids('tree',24),...ids('rock',12),...ids('forage',12)];
  for(const id of targets)assert.ok(getActions(s,id).length,id);
  const old=JSON.stringify(s);assert.equal(act(s,'plant:0'),s);
  assert.deepEqual(s.plots[0],{tilled:false,crop:null,watered:false,growth:0});
  const tilled=act(s,'till:0'),next=act(tilled,'plant:0');
  assert.equal(JSON.stringify(s),old);assert.equal(next.inventory.seeds,s.inventory.seeds-1);
  assert.equal(next.plots[0].crop,'turnip');assert.equal(act(next,'plant:0'),next);
  assert.equal(act(s,'plant:99'),s);assert.equal(act(s,'plant:0:garbage'),s);
  assert.equal(act(s,'gather:tree:24'),s);assert.equal(act(s,'craft:invalid'),s);
  assert.equal(act(s,'__proto__'),s);assert.equal(act(s,null),s);
});

test('three crops: turnips and carrots need water; established bushes regrow',()=>{
  let s=starter();
  for(const i of [0,1,17])s=act(s,'till:'+i);
  s=act(s,'plant:0');s=act(s,'plant:1:carrot');s=act(s,'plant:17:berry');
  assert.equal(s.inventory.carrotSeeds,1);assert.equal(s.inventory.berrySeeds,0);
  s=act(s,'sleep');assert.equal(s.plots[0].growth,0);
  assert.equal(s.plots[1].growth,0);assert.equal(s.plots[17].growth,0);
  s=act(s,'farm:waterAll');
  assert.ok([0,1,17].every(i=>s.plots[i].watered));
  s=act(s,'sleep');assert.equal(s.plots[0].growth,1);
  assert.equal(s.plots[1].growth,1);assert.equal(s.plots[17].growth,1);
  const energy=s.energy;s=act(s,'water:17');assert.equal(s.energy,energy);
  s=act(s,'farm:waterAll');s=act(s,'sleep');
  assert.equal(s.weather,'rain');assert.equal(s.plots[0].growth,2);assert.equal(s.plots[1].growth,2);
  assert.equal(s.plots[17].growth,2);assert.equal(s.plots[1].watered,true);
  s=act(s,'harvest:0');assert.equal(s.inventory.turnips,2);assert.equal(s.plots[0].crop,null);assert.equal(s.plots[0].tilled,true);
  s=act(s,'sleep');assert.equal(s.plots[1].growth,3);assert.equal(s.plots[17].growth,3);
  const berries=s.inventory.berries;s=act(s,'farm:harvestAll');
  assert.ok(s.inventory.carrots>=3);assert.ok(s.inventory.berries>=berries+4);
  assert.equal(s.plots[1].crop,null);assert.equal(s.plots[17].crop,'berry');
  assert.equal(s.plots[17].growth,1);
  s=act(s,'sleep');s=act(s,'sleep');assert.equal(s.plots[17].growth,3);
  const old=s.coins;s=act(s,'sell:turnips');assert.equal(s.coins,old+10);
});

test('rain makes planting immediately watered, fishing yields more; forecast works',()=>{
  let s=starter();s=act(s,'sleep');s=act(s,'sleep');s=act(s,'sleep');
  assert.equal(s.day,4);assert.equal(s.weather,'rain');assert.equal(weatherForDay(4),'rain');
  assert.equal(s.plots[3].watered,false);assert.equal(s.plots[3].tilled,false);
  s=act(s,'till:2');assert.equal(s.plots[2].watered,false);
  s=act(s,'plant:2:carrot');assert.equal(s.plots[2].watered,true);
  assert.equal(act(s,'water:2'),s);
  s=act(s,'fish');assert.equal(s.inventory.fish,2);
  assert.equal(s.resources.pond,false);assert.equal(act(s,'fish'),s);
  s={...s,inventory:{...s.inventory,bait:1}};
  s=act(s,'fish:bait:pond:1');assert.equal(s.inventory.fish,5);assert.equal(s.inventory.bait,0);
  assert.equal(s.resources['pond:1'],false);
  s=act(s,'sleep');assert.equal(s.plots[2].growth,1);
  assert.equal(s.resources.pond,true);assert.equal(s.resources['pond:1'],true);
});

test('resources deplete per target, daily reset; forage and fish count accurately',()=>{
  let s=starter();s=act(s,'gather:tree:0');assert.equal(s.inventory.berries,5);
  assert.equal(s.resources['tree:0'],false);assert.equal(act(s,'gather:tree:0'),s);
  s=act(s,'gather:tree:23');assert.equal(s.inventory.wood,2);
  s=act(s,'gather:rock:11');assert.equal(s.inventory.stone,2);
  s=act(s,'gather:forage:1');assert.equal(s.inventory.herbs,3);
  s=act(s,'gather:forage:11');assert.equal(s.inventory.herbs,5);
  assert.equal(s.stats.foraged,5);assert.equal(s.resources['forage:11'],false);
  s=act(s,'fish:pond:1');assert.equal(s.stats.fishCaught,1);
  s=act(s,'sleep');for(const v of Object.values(s.resources))assert.equal(v,true);
});
test('field kit is permanent; camp meals and rest restore strength; bait crafting',()=>{
  let s=starter();
  assert.equal(act(s,'craft:fieldKit'),s);
  s=act(s,'gather:tree:1');s=act(s,'gather:tree:2');
  s=act(s,'gather:rock:0');s=act(s,'gather:rock:1');
  s=act(s,'craft:fieldKit');assert.equal(s.inventory.fieldKit,1);
  assert.equal(s.upgrades.fieldKit,true);assert.equal(s.inventory.wood,0);assert.equal(s.inventory.stone,0);
  assert.equal(act(s,'craft:fieldKit'),s);
  const e=s.energy;s=act(s,'gather:tree:4');assert.equal(s.energy,e-4);
  assert.equal(normalizeSave(s).upgrades.fieldKit,true);
  s=act(s,'gather:forage:1');s=act(s,'craft:bait');assert.equal(s.inventory.bait,2);
  s=act(s,'fish:bait:pond');assert.equal(s.inventory.fish,2);assert.equal(s.inventory.bait,1);
  s={...s,inventory:{...s.inventory,turnips:1}};
  s=act(s,'craft:meal');assert.equal(s.inventory.meal,2);assert.equal(s.inventory.turnips,0);
  s={...s,hunger:20,energy:20,health:70};
  s=act(s,'eat:meal');assert.ok(s.hunger>70);assert.ok(s.energy>=45);assert.ok(s.health>=88);
  assert.equal(s.inventory.meal,1);assert.ok(s.stats.crafted>=3);
  const energy=s.energy;s=act(s,'rest');assert.equal(s.energy,energy+25);
});

test('four quest paths are independent, rewards only once, trades use resources',()=>{
  let s=starter();s=act(s,'quest:accept');assert.equal(s.quest.status,'active');
  assert.equal(act(s,'quest:complete'),s);
  s=act(s,'gather:tree:1');s=act(s,'gather:tree:2');s=act(s,'gather:rock:0');
  let coins=s.coins;s=act(s,'quest:complete');assert.equal(s.quest.status,'completed');
  assert.equal(s.coins,coins+35);assert.equal(s.inventory.wood,0);assert.equal(act(s,'quest:complete'),s);
  for(const npc of ['luna','iris','oren'])s=act(s,'quest:'+npc+':accept');
  assert.ok(Object.values(s.quests).every(q=>q.status==='active'));
  s=act(s,'gather:forage:1');s=act(s,'gather:forage:2');
  coins=s.coins;s=act(s,'quest:luna:complete');assert.equal(s.coins,coins+30);
  assert.equal(s.quests.luna.status,'completed');assert.equal(act(s,'quest:luna:complete'),s);
  assert.equal(s.quests.iris.status,'active');assert.equal(s.quests.oren.status,'active');
  // Simulate gathered harvest and fish for the next pair of delivery quests.
  s={...s,inventory:{...s.inventory,herbs:6,berries:5,carrots:1,turnips:1,fish:5,wood:3}};
  s=act(s,'craft:meal');assert.equal(s.inventory.meal,2);
  coins=s.coins;s=act(s,'quest:iris:complete');assert.equal(s.coins,coins+45);
  assert.equal(s.inventory.meal,1);assert.equal(s.quests.iris.status,'completed');
  coins=s.coins;s=act(s,'quest:oren:complete');assert.equal(s.coins,coins+40);
  assert.equal(s.quests.oren.status,'completed');assert.equal(s.stats.questsCompleted,4);
  assert.equal(s.milestones.goodNeighbor,true);assert.equal(s.milestones.islandFriend,true);
  const old=s.inventory.berrySeeds;s=act(s,'trade:luna:berrySeeds');assert.equal(s.inventory.berrySeeds,old+2);
  const bait=s.inventory.bait;s=act(s,'trade:oren:bait');assert.equal(s.inventory.bait,bait+3);
  assert.equal(act(s,'trade:oren:bait'),s);
});

test('shop prices cannot yield direct arbitrage, old actions retain semantics',()=>{
  let s=starter(),coins=s.coins,seeds=s.inventory.seeds;
  s=act(s,'buy:seeds');assert.equal(s.coins,coins-12);assert.equal(s.inventory.seeds,seeds+3);
  s={...s,coins:100,inventory:{...s.inventory,berries:0}};
  const before=s.coins;
  s=act(s,'buy:berries');s=act(s,'sell:berries');s=act(s,'sell:berries');
  assert.ok(s.coins<before);assert.equal(s.inventory.berries,0);
  assert.equal(act(s,'sell:berries'),s);
  assert.ok(has(s,'npc:mira','buy:carrotSeeds'));assert.ok(has(s,'npc:mira','buy:berrySeeds'));
  assert.ok(has(s,'npc:iris','buy:meal'));assert.ok(has(s,'npc:oren','buy:bait'));
});
test('six villagers remember friendship once per day; dialogue reflects weather',()=>{
  let s=starter();
  for(const npc of ['mira','rowan','finn','luna','iris','oren']) {
    s=act(s,'talk:'+npc);assert.equal(s.relationship[npc],1);
    s=act(s,'talk:'+npc);assert.equal(s.relationship[npc],1);
  }
  s=act(s,'sleep');const next=perform(s,'talk:luna');assert.equal(next.state.relationship.luna,2);
  const rain=perform({...s,weather:'rain'},'talk:luna');
  assert.notEqual(next.message,rain.message);
});
test('clock hunger is gentler, late sleep and rescue are safe',()=>{
  let s=starter();assert.equal(tick(s,0).state,s);s=tick(s,29).state;assert.equal(s.hunger,90);
  s=tick(s,1).state;assert.equal(s.hunger,89);
  const allDay=tick(starter(),18*60-1).state;assert.ok(allDay.hunger>=50);
  s={...s,minute:1439,metabolism:0};s=tick(s,1).state;
  assert.equal(s.day,2);assert.equal(s.minute,360);assert.equal(s.energy,80);
  s={...s,hunger:0,health:1,metabolism:29};s=tick(s,1).state;
  assert.equal(s.day,3);assert.ok(s.health>=50);assert.ok(s.hunger>=25);
});

test('currency reserve, draw, refund, payout and idempotent settlement',()=>{
  const start=starter();
  const {state:reserved,cardStake,cardDuelId}=perform(start,'duel:25');
  assert.equal(cardStake,25);assert.equal(reserved.coins,35);
  assert.equal(act(reserved,'duel:10'),reserved);assert.equal(tick(reserved,100).state,reserved);
  const win=settleCards(reserved,25,{won:true,duelId:cardDuelId}).state;
  assert.equal(win.coins,85);assert.equal(win.pendingDuel,null);assert.equal(win.stats.duelsWon,1);
  assert.equal(settleCards(win,25,{won:true}).state,win);
  assert.equal(settleCards(reserved,10,{won:true}).state,reserved);
  assert.equal(settleCards(reserved,25,{won:true,duelId:999}).state,reserved);
  assert.equal(settleCards(reserved,25,{won:false}).state.coins,35);
  assert.equal(settleCards(reserved,25,{draw:true}).state.coins,60);
  assert.equal(settleCards(reserved,25,{cancelled:true}).state.coins,60);
  assert.equal(perform({...start,coins:5},'duel:10').cardStake,undefined);
});

test('v1 save migration retains progress, plot indices and pending refund once',()=>{
  const legacy={version:1,day:7,minute:812,player:{x:4.25,z:-5.5},
    energy:72,hunger:51,health:80,coins:31,
    inventory:{seeds:4,turnips:3,wood:8,stone:2,berries:5,fish:1},
    relationship:{mira:4,rowan:8,finn:2},talkedToday:{mira:true,rowan:false,finn:true},
    quest:{status:'completed'},plots:Array.from({length:9},(_,i)=>({crop:i===0?'turnip':null,watered:i===0,growth:i===0?1:0})),
    resources:{'tree:0':false,'rock:3':false,pond:false},
    metabolism:12,pendingDuel:{id:5,stake:25},nextDuelId:6};
  const old=JSON.stringify(legacy),s=normalizeSave(legacy);
  assert.equal(JSON.stringify(legacy),old);assert.equal(s.version,3);assert.equal(s.coins,56);
  assert.deepEqual(s.player,legacy.player);assert.equal(s.day,7);assert.equal(s.minute,812);
  assert.equal(s.inventory.turnips,3);assert.equal(s.inventory.wood,8);
  assert.equal(s.relationship.rowan,8);assert.equal(s.talkedToday.finn,true);
  assert.equal(s.quest.status,'completed');assert.equal(s.stats.questsCompleted,1);
  assert.equal(s.plots.length,18);assert.deepEqual(s.plots[0],{...legacy.plots[0],tilled:true});
  assert.equal(s.plots[1].tilled,false);assert.equal(s.plots[17].tilled,false);assert.equal(s.plots[17].crop,null);assert.equal(s.resources['tree:0'],false);
  assert.equal(s.resources['tree:23'],true);assert.equal(s.resources['pond:1'],true);
  assert.equal(s.pendingDuel,null);assert.equal(normalizeSave(s).coins,56);
  assert.equal(normalizeSave(JSON.stringify(s)).inventory.carrotSeeds,0);
});
test('v2 save validation, progression, milestones survive reload',()=>{
  let s=starter();s={...s,stats:{...s.stats,harvested:19},xp:46,level:2,
    plots:s.plots.map((p,i)=>i===0?{tilled:true,crop:'carrot',growth:3,watered:true}:p)};
  s=act(s,'harvest:0');assert.ok(s.level>=3);assert.equal(s.milestones.harvestFestival,true);
  const restored=normalizeSave(JSON.stringify(s));assert.equal(restored.level,s.level);
  assert.equal(restored.xp,s.xp);assert.deepEqual(restored.milestones,s.milestones);
  assert.equal(restored.stats.harvested,s.stats.harvested);
  const invalid=normalizeSave({coins:-1,hunger:500,health:-7,day:NaN,weather:'storm',
    plots:[{crop:'invalid',growth:999},{crop:'berry',growth:999}],inventory:{wood:-42},
    pendingDuel:{id:99,stake:25},player:{x:999,z:-999}});
  assert.equal(invalid.coins,0);assert.equal(invalid.hunger,100);assert.equal(invalid.health,50);
  assert.equal(invalid.day,1);assert.equal(invalid.weather,'sunny');assert.equal(invalid.plots[0].crop,null);
  assert.equal(invalid.plots[1].growth,3);assert.equal(invalid.inventory.wood,0);
  assert.deepEqual(invalid.player,{x:30,z:-30});
  assert.equal(normalizeSave('broken JSON').day,1);assert.equal(rules.cropDays,2);
});


test('manual tilling is required, persists after harvest, and empty beds can be restored',()=>{
  let s=starter();
  assert.ok(s.plots.every(p=>!p.tilled && !p.watered && p.crop===null));
  assert.deepEqual(getActions(s,'plot:7').map(a=>a.action),['till:7']);
  for(const a of ['plant:7','plant:7:carrot','plant:7:berry','water:7','restore:7','harvest:7'])assert.equal(act(s,a),s,a);
  const old=JSON.stringify(s);const worked=act(s,'till:7');
  assert.equal(JSON.stringify(s),old);
  assert.equal(worked.energy,s.energy-2);assert.equal(worked.minute,s.minute+3);
  assert.deepEqual(worked.plots[7],{tilled:true,crop:null,watered:false,growth:0});
  assert.equal(act(worked,'till:7'),worked);
  assert.ok(getActions(worked,'plot:7').some(a=>a.action==='plant:7'&&!a.disabled));
  s=act(worked,'plant:7');assert.equal(s.plots[7].tilled,true);
  assert.equal(act(s,'restore:7'),s);
  s=act(s,'water:7');s=act(s,'sleep');s=act(s,'water:7');s=act(s,'sleep');
  s=act(s,'harvest:7');assert.equal(s.plots[7].tilled,true);assert.equal(s.plots[7].crop,null);
  assert.equal(normalizeSave(JSON.stringify(s)).plots[7].tilled,true);
  s=act(s,'restore:7');assert.equal(s.plots[7].tilled,false);assert.equal(act(s,'plant:7'),s);
});

test('v2 migration preserves planted crops, explicit tilled empty soil, and no rain on bare land',()=>{
  const legacy={...starter(),version:2,day:4,weather:'rain',plots:[
    {crop:'turnip',growth:1,watered:true},
    {crop:'carrot',growth:2,watered:false,tilled:false},
    {crop:'berry',growth:3,watered:false},
    {crop:null,growth:0,watered:true},
    {crop:null,growth:0,watered:true,tilled:true},
    {crop:null,growth:0,watered:false,tilled:false},
  ]};
  const s=normalizeSave(legacy);
  for(let i=0;i<3;i++){assert.equal(s.plots[i].tilled,true);assert.equal(s.plots[i].growth,legacy.plots[i].growth);assert.equal(s.plots[i].watered,legacy.plots[i].watered);}
  assert.deepEqual(s.plots[3],{tilled:false,crop:null,watered:false,growth:0});
  assert.deepEqual(s.plots[4],{tilled:true,crop:null,watered:false,growth:0});
  assert.equal(s.plots[5].tilled,false);assert.equal(s.plots[17].tilled,false);
  assert.equal(act(s,'plant:17'),s);
  let fresh=starter();fresh=act(fresh,'till:4');fresh=act(fresh,'plant:4');
  fresh=act(fresh,'sleep');fresh=act(fresh,'sleep');fresh=act(fresh,'sleep');
  assert.equal(fresh.weather,'rain');assert.equal(fresh.plots[4].watered,true);
  assert.equal(fresh.plots[3].tilled,false);assert.equal(fresh.plots[3].watered,false);
});


test('new characters must buy tools from specialists and seeds separately; starter budget works',()=>{
  let s=newGame();assert.equal(s.coins,145);assert.ok(Object.values(s.tools).every(n=>n===0));
  for(const key of ['seeds','carrotSeeds','berrySeeds','frostrootSeeds'])assert.equal(s.inventory[key],0);
  assert.equal(act(s,'till:0'),s);assert.equal(act(s,'gather:tree:1'),s);assert.equal(act(s,'gather:rock:0'),s);assert.equal(act(s,'fish'),s);
  s=act(s,'gather:forage:1');assert.equal(s.inventory.herbs,3);
  assert.ok(has(s,'npc:rowan','tool:buy:hoe'));assert.ok(!has(s,'npc:mira','tool:buy:hoe'));
  for(const k of Object.keys(rules.tools))s=act(s,'tool:buy:'+k);
  assert.equal(s.coins,50);assert.equal(s.water.capacity,12);assert.equal(s.water.current,12);
  assert.ok(Object.values(s.tools).every(n=>n===1));assert.equal(act(s,'tool:buy:hoe'),s);
  assert.equal(act(s,'plant:0'),s);s=act(s,'till:0');assert.equal(act(s,'plant:0'),s);
  s=act(s,'buy:seeds');assert.equal(s.coins,38);s=act(s,'plant:0');s=act(s,'water:0');
  assert.equal(s.water.current,11);s=act(s,'refill:pond');assert.equal(s.water.current,12);
});
test('upgrading tools costs resources once, increases efficiency and watering capacity; old saves grant basic',()=>{
  let s=starter();s={...s,coins:100,inventory:{...s.inventory,wood:8,stone:8}};
  s=act(s,'tool:upgrade:wateringCan');assert.equal(s.tools.wateringCan,2);
  assert.equal(s.water.capacity,24);assert.equal(s.inventory.wood,4);assert.equal(s.coins,55);
  assert.equal(act(s,'tool:upgrade:wateringCan'),s);
  s=act(s,'tool:upgrade:pickaxe');assert.equal(s.tools.pickaxe,2);
  const energy=s.energy;s=act(s,'gather:rock:10');assert.equal(s.energy,energy-4);assert.equal(s.inventory.stone,3);
  const roundtrip=normalizeSave(s);assert.deepEqual(roundtrip.tools,s.tools);assert.equal(roundtrip.water.capacity,24);
  const legacy=normalizeSave({version:2,coins:17,inventory:{seeds:13},plots:[{crop:'turnip',growth:1,watered:true}]});
  assert.equal(legacy.coins,17);assert.equal(legacy.inventory.seeds,13);
  assert.ok(Object.values(legacy.tools).every(n=>n===1));assert.equal(legacy.water.current,12);assert.equal(legacy.plots[0].tilled,true);
});
test('shop hours prevent trades after close but villagers still talk; daytime classes open at dawn',()=>{
  let s=starter();
  for(const n of Object.keys(rules.shopHours))assert.equal(rules.shopHours[n].open,360);
  s={...s,minute:1100,tools:{...s.tools,hoe:0}};
  assert.equal(act(s,'tool:buy:hoe'),s);
  assert.ok(has(s,'npc:rowan','talk:rowan'));s=act(s,'talk:rowan');assert.equal(s.relationship.rowan,1);
  assert.ok(has(s,'npc:mira','buy:seeds'));s={...s,minute:1140};assert.equal(act(s,'buy:seeds'),s);
  assert.equal(act(s,'buy:bait'),s);assert.ok(has(s,'npc:iris','buy:meal'));
});
test('empty watering can prevents watering, refills even at depleted fishing spot; failed fishing costs cast only',()=>{
  let s=starter();s=act(s,'till:0');s=act(s,'plant:0');s={...s,water:{...s.water,current:0}};
  assert.equal(act(s,'water:0'),s);s={...s,resources:{...s.resources,pond:false}};
  s=act(s,'refill:pond');assert.equal(s.water.current,12);s=act(s,'water:0');assert.equal(s.water.current,11);
  s={...s,inventory:{...s.inventory,bait:1}};
  const energy=s.energy,fish=s.inventory.fish,minute=s.minute;
  const failed=failFishing(s,'fish:bait:pond:1').state;
  assert.equal(failed.inventory.bait,0);assert.equal(failed.inventory.fish,fish);
  assert.equal(failed.resources['pond:1'],true);assert.equal(failed.energy,energy-4);assert.equal(failed.minute,minute+8);
  assert.equal(failFishing(failed,'fish:bait:pond:1').state,failed);
  assert.equal(failFishing(failed,'fish').state,failed);
  assert.equal(failFishing(newGame(),'fish').state.tools.fishingRod,0);
});
test('calendar seasons roll over and out-of-season crops rest instead of dying; winter crop grows',()=>{
  assert.deepEqual(calendarForDay(1),{year:1,season:'spring',dayOfSeason:1,seasonIndex:0});
  assert.equal(calendarForDay(29).season,'summer');assert.equal(calendarForDay(57).season,'autumn');
  assert.equal(calendarForDay(85).season,'winter');assert.equal(calendarForDay(113).year,2);
  let s=starter();s={...s,day:28,calendar:calendarForDay(28),inventory:{...s.inventory,frostrootSeeds:2}};
  s=act(s,'till:0');assert.equal(act(s,'plant:0:frostroot'),s);s=act(s,'plant:0:carrot');
  s=act(s,'water:0');s=act(s,'sleep');assert.equal(s.calendar.season,'summer');assert.equal(s.plots[0].growth,1);
  s=act(s,'sleep');assert.equal(s.plots[0].growth,1);assert.equal(s.plots[0].crop,'carrot');
  s={...s,day:85,calendar:calendarForDay(85),weather:'cloudy'};
  s=act(s,'till:17');assert.equal(act(s,'plant:17'),s);s=act(s,'plant:17:frostroot');
  s=act(s,'water:17');s=act(s,'sleep');s=act(s,'water:17');s=act(s,'sleep');
  assert.equal(s.plots[17].growth,2);s=act(s,'harvest:17');assert.ok(s.inventory.frostroots>=3);
  assert.equal(s.plots[17].tilled,true);
});
test('skills independently progress and level 3 earns bonus; skill data saved',()=>{
  let s=starter();s={...s,skills:{...s.skills,mining:{xp:39,level:2},fishing:{xp:40,level:3}}};
  const info=perform(s,'gather:rock:0');s=info.state;
  assert.equal(s.skills.mining.level,3);assert.equal(s.skills.mining.xp,42);
  s=act(s,'gather:rock:1');assert.equal(s.inventory.stone,5);
  s=act(s,'fish');assert.equal(s.inventory.fish,2);
  assert.equal(s.skills.fishing.xp,44);assert.equal(s.skills.gathering.xp,0);
  assert.deepEqual(normalizeSave(s).skills,s.skills);
});


test('each shop has an exclusive assortment and closing time; tavern closes without blocking settlement',()=>{
  let s=starter();
  s={...s,coins:300,tools:{...s.tools,hoe:0,fishingRod:0},inventory:{...s.inventory,wood:8,stone:8,fish:2,turnips:2,herbs:5,meal:2}};
  const at=minute=>({...s,minute});
  const action=(st,id,a)=>getActions(st,id).find(x=>x.action===a);
  const closed=(st,id,a)=>{const entry=action(st,id,a);assert.ok(entry?.disabled,a);assert.match(entry.detail,/закрыта до 06:00/);assert.equal(act(st,a),st);};
  assert.equal(rules.shopHours.finn.close,1320);
  assert.ok(has(s,'shop','buy:seeds'));assert.equal(action(s,'shop','talk:mira'),undefined);
  assert.ok(has(s,'npc:rowan','tool:buy:hoe'));assert.ok(has(s,'npc:rowan','tool:upgrade:axe'));
  assert.ok(has(s,'npc:oren','tool:buy:fishingRod'));assert.ok(has(s,'npc:oren','buy:bait'));
  assert.ok(has(s,'npc:luna','buy:herbs'));assert.ok(has(s,'npc:iris','buy:meal'));
  assert.equal(action(s,'npc:mira','tool:buy:hoe'),undefined);
  assert.equal(action(s,'npc:rowan','buy:seeds'),undefined);
  assert.equal(action(s,'npc:oren','buy:seeds'),undefined);
  assert.equal(action(s,'npc:mira','sell:fish'),undefined);
  assert.equal(action(s,'npc:iris','buy:herbs'),undefined);
  const evening=at(1020);
  closed(evening,'npc:rowan','tool:buy:hoe');closed(evening,'npc:rowan','tool:upgrade:axe');
  closed(evening,'npc:rowan','sell:wood');assert.ok(has(evening,'shop','buy:seeds'));
  assert.ok(has(evening,'npc:oren','buy:bait'));assert.ok(has(evening,'npc:luna','buy:herbs'));
  assert.ok(has(evening,'npc:rowan','talk:rowan'));
  const dusk=at(1080);
  closed(dusk,'npc:oren','tool:buy:fishingRod');closed(dusk,'npc:oren','buy:bait');
  closed(dusk,'npc:oren','sell:fish');closed(dusk,'npc:luna','buy:herbs');
  closed(dusk,'npc:luna','trade:luna:berrySeeds');assert.ok(has(dusk,'npc:mira','buy:seeds'));
  const night=at(1140);
  closed(night,'shop','buy:seeds');closed(night,'npc:mira','sell:turnips');
  assert.ok(has(night,'npc:iris','buy:meal'));assert.ok(has(night,'npc:finn','duel:25'));
  const late=at(1260);
  closed(late,'npc:iris','buy:meal');closed(late,'npc:iris','sell:meal');
  assert.ok(has(late,'npc:finn','duel:10'));
  const reserved=perform(at(1319),'duel:10');
  assert.equal(reserved.cardStake,10);
  const tavernClosed=at(1320);
  closed(tavernClosed,'npc:finn','duel:10');closed(tavernClosed,'npc:finn','duel:25');
  assert.match(perform(tavernClosed,'duel:10').message,/Таверна закрыта до 06:00/);
  assert.ok(has(tavernClosed,'npc:finn','talk:finn'));
  const settled=settleCards({...reserved.state,minute:1320},10,{won:true,duelId:reserved.cardDuelId});
  assert.equal(settled.state.pendingDuel,null);assert.equal(settled.state.coins,s.coins+10);
});
