/**
 * Wildwood Sigils: an original, self-contained tactical card duel.
 * No external assets, no money or wallet logic. UI is a pure DOM overlay.
 */
import { cardPortrait, cardTrim, sigil } from './card-art.js';
import { openDiceRoll, renderDie } from './dice-art.js';

export const ELEMENTS = Object.freeze({
  ember: { label: 'Уголь', glyph: '✦', color: '#e98158' },
  tide: { label: 'Прилив', glyph: '≈', color: '#70c8d8' },
  grove: { label: 'Роща', glyph: '❋', color: '#a5cf74' },
  wild: { label: 'Джокер', glyph: '◇', color: '#f6d990' },
});
const TYPES = Object.freeze(['ember', 'tide', 'grove']);
const ROSTER = Object.freeze([
  { name: 'Страж Искры', rival: 'Чародейка Пепла', element: 'ember', role: 'Пламя и напор', art: 'fox', rivalArt: 'owl', spell: 'Искра', burst: 'Пламенный круг' },
  { name: 'Жрица Прилива', rival: 'Лунная ткачиха', element: 'tide', role: 'Волны и туман', art: 'otter', rivalArt: 'fish', spell: 'Волна', burst: 'Дикий прилив' },
  { name: 'Страж Рощи', rival: 'Каменный друид', element: 'grove', role: 'Корни и рост', art: 'stag', rivalArt: 'tortoise', spell: 'Шипы', burst: 'Дыхание леса' },
]);
const MAX_HP = 9;
const MAX_ENERGY = 3;
const MAX_ROUNDS = 12;
const COUNTS = Object.freeze({ ember: 0, tide: 0, grove: 0, wild: 0 });
const other = side => side === 'player' ? 'opponent' : 'player';
const alive = unit => unit.hp > 0;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function makeTeam(rival = false) {
  return ROSTER.map((character, i) => ({
    ...character, id: i, name: rival ? character.rival : character.name,
    art: rival ? character.rivalArt : character.art,
    hp: MAX_HP, energy: 0, aura: null,
  }));
}
export function rollDice(activeElement, rng = Math.random) {
  // A guaranteed matching pair and a flexible die avoid dead opening hands.
  const dice = { ...COUNTS, [activeElement]: 2, wild: 1 };
  for (let i = 0; i < 4; i++) {
    const faces = [...TYPES, 'wild'];
    const index = clamp(Math.floor(rng() * faces.length), 0, faces.length - 1);
    dice[faces[index]]++;
  }
  return dice;
}
export function diceCount(dice) {
  return Object.values(dice).reduce((a, b) => a + b, 0);
}
/**
 * Costs: matching first, then flexible, then generic. Returns new dice or null.
 * Generic cost saves the active matching element / wild dice where possible.
 */
export function spendDice(dice, element, cost, matching = 0) {
  if (!ELEMENTS[element] || !Number.isInteger(cost) || !Number.isInteger(matching) ||
      cost < 0 || matching < 0 || matching > cost || diceCount(dice) < cost ||
      (dice[element] || 0) + (element === 'wild' ? 0 : dice.wild || 0) < matching) return null;
  const result = { ...dice };
  let remainingMatch = matching;
  const matchPool = element === 'wild' ? ['wild'] : [element, 'wild'];
  for (const type of matchPool) {
    const take = Math.min(result[type] || 0, remainingMatch);
    result[type] -= take;
    remainingMatch -= take;
  }
  let remaining = cost - matching;
  const ordered = [...TYPES.filter(type => type !== element), element, 'wild']
    .filter((type, i, arr) => arr.indexOf(type) === i);
  for (const type of ordered) {
    const take = Math.min(result[type] || 0, remaining);
    result[type] -= take;
    remaining -= take;
  }
  return remaining === 0 && remainingMatch === 0 ? result : null;
}
function makeSide(team, rng, active = 0) {
  return { team, active, dice: rollDice(team[active].element, rng), passed: false };
}
export function createMatch(rng = Math.random, opening = 0, interactiveRoll = false) {
  if (!Number.isInteger(opening) || opening < 0 || opening > 2) opening = 0;
  return {
    round: 1, rollEnabled: Boolean(interactiveRoll), phase: interactiveRoll ? 'roll' : 'action', player: makeSide(makeTeam(false), rng, opening),
    opponent: makeSide(makeTeam(true), rng), turn: 'player', result: null,
    log: ['Дуэль началась. Выберите действие!'],
  };
}
export const ACTIONS = Object.freeze({
  strike: { cost: 2, matching: 0, damage: 2, label: 'Удар', desc: '2 урона · +1 заряд' },
  skill: { cost: 3, matching: 2, damage: 3, label: 'Стихия', desc: '3 урона · резонанс · +1 заряд' },
  burst: { cost: 3, matching: 1, damage: 5, label: 'Печать', desc: '5 урона · резонанс · требует 2 заряда' },
  switch: { cost: 1, matching: 0, damage: 0, label: 'Смена' },
});
export function actionLegal(state, sideKey, action) {
  if (state.result || state.phase === 'roll' || state.turn !== sideKey || !['player', 'opponent'].includes(sideKey)) return false;
  const side = state[sideKey];
  if (side.passed || !action || !action.type) return false;
  if (action.type === 'pass') return true;
  const active = side.team[side.active];
  const rule = ACTIONS[action.type];
  if (!rule || !alive(active)) return false;
  if (action.type === 'burst' && active.energy < 2) return false;
  if (action.type === 'switch' &&
      (!Number.isInteger(action.index) || action.index === side.active || !side.team[action.index] || !alive(side.team[action.index]))) return false;
  return spendDice(side.dice, active.element, rule.cost, rule.matching) !== null;
}
function copy(state) {
  return {
    ...state, log: [...state.log],
    player: { ...state.player, team: state.player.team.map(unit => ({ ...unit })), dice: { ...state.player.dice } },
    opponent: { ...state.opponent, team: state.opponent.team.map(unit => ({ ...unit })), dice: { ...state.opponent.dice } },
  };
}
const report = (state, message) => {
  state.log.unshift(message);
  if (state.log.length > 10) state.log.length = 10;
};
function winner(state) {
  const p = state.player.team.some(alive);
  const o = state.opponent.team.some(alive);
  if (!p && !o) return 'draw';
  if (!p) return 'opponent';
  if (!o) return 'player';
  return null;
}
function finish(state, result) {
  state.result = result;
  state.phase = 'finished';
  state.turn = null;
  report(state, { player: 'Победа! Лесные печати на вашей стороне.', opponent: 'Соперник победил.', draw: 'Ничья: силы оказались равны.' }[result]);
}
function renewRound(state, rng) {
  if (state.round >= MAX_ROUNDS) {
    const p = state.player.team.reduce((sum, unit) => sum + unit.hp, 0);
    const o = state.opponent.team.reduce((sum, unit) => sum + unit.hp, 0);
    finish(state, p === o ? 'draw' : p > o ? 'player' : 'opponent');
    return;
  }
  state.round++;
  for (const sideKey of ['player', 'opponent']) {
    const side = state[sideKey];
    side.passed = false;
    side.dice = rollDice(side.team[side.active].element, rng);
  }
  state.turn = 'player';
  state.phase = state.rollEnabled ? 'roll' : 'action';
  report(state, 'Раунд ' + state.round + ' · новые жетоны стихии.');
}
/** Different auras consume each other, making a two-element chain worthwhile. */
export function elementalHit(target, element, baseDamage) {
  const reaction = Boolean(target.aura && target.aura !== element);
  const combos = {
    'ember:tide': 'Паровой всплеск', 'tide:ember': 'Паровой всплеск',
    'ember:grove': 'Пылающая чаща', 'grove:ember': 'Пылающая чаща',
    'tide:grove': 'Вешние воды', 'grove:tide': 'Вешние воды',
  };
  return {
    damage: baseDamage + (reaction ? 2 : 0),
    aura: reaction ? null : element,
    reaction: reaction ? combos[target.aura + ':' + element] : null,
  };
}
export function applyAction(state, sideKey, action, rng = Math.random) {
  if (!actionLegal(state, sideKey, action)) return state;
  const next = copy(state);
  const side = next[sideKey];
  const opponent = next[other(sideKey)];
  const label = sideKey === 'player' ? 'Вы' : 'Соперник';
  if (action.type === 'pass') {
    side.passed = true;
    report(next, label + ': пас.');
  } else {
    const rule = ACTIONS[action.type];
    const active = side.team[side.active];
    side.dice = spendDice(side.dice, active.element, rule.cost, rule.matching);
    if (action.type === 'switch') {
      side.active = action.index;
      report(next, label + ': в бой выходит ' + side.team[side.active].name + '.');
    } else {
      const victim = opponent.team[opponent.active];
      const isElemental = action.type !== 'strike';
      const hit = isElemental ? elementalHit(victim, active.element, rule.damage) : { damage: rule.damage, aura: victim.aura, reaction: null };
      victim.hp = Math.max(0, victim.hp - hit.damage);
      victim.aura = victim.hp > 0 ? hit.aura : null;
      active.energy = action.type === 'burst' ? active.energy - 2 : Math.min(MAX_ENERGY, active.energy + 1);
      const name = action.type === 'strike' ? 'Удар' : action.type === 'skill' ? active.spell : active.burst;
      report(next, label + ': ' + name + ' · −' + hit.damage + ' HP' + (hit.reaction ? ' · ' + hit.reaction + '!' : '.'));
      if (!alive(victim)) {
        report(next, victim.name + ' выбыл из дуэли.');
        const replacement = opponent.team.findIndex(alive);
        if (replacement >= 0) opponent.active = replacement;
      }
    }
  }
  const outcome = winner(next);
  if (outcome) finish(next, outcome);
  else if (side.passed && opponent.passed) renewRound(next, rng);
  else next.turn = opponent.passed ? sideKey : other(sideKey);
  return next;
}
/** Rival prioritizes knockout, elemental reactions, burst, then efficient action. */
export function chooseOpponentAction(state) {
  if (state.turn !== 'opponent' || state.result) return null;
  const self = state.opponent;
  const active = self.team[self.active];
  const target = state.player.team[state.player.active];
  const valid = action => actionLegal(state, 'opponent', action);
  const strikes = ['strike', 'skill', 'burst'].map(type => ({ type })).filter(valid);
  const damage = action => action.type === 'strike' ? 2 : elementalHit(target, active.element, ACTIONS[action.type].damage).damage;
  const kill = strikes.filter(action => damage(action) >= target.hp)
    .sort((a, b) => ACTIONS[a.type].cost - ACTIONS[b.type].cost)[0];
  if (kill) return kill;
  if (valid({ type: 'burst' })) return { type: 'burst' };
  const skill = { type: 'skill' };
  if (valid(skill) && target.aura && target.aura !== active.element) return skill;
  const possibleSwitch = self.team.findIndex((unit, i) =>
    i !== self.active && alive(unit) && unit.element !== target.aura &&
    target.aura === active.element && diceCount(self.dice) >= 4 &&
    valid({ type: 'switch', index: i }) &&
    spendDice(spendDice(self.dice, active.element, 1, 0), unit.element, 3, 2));
  if (possibleSwitch >= 0) return { type: 'switch', index: possibleSwitch };
  if (valid(skill)) return skill;
  if (valid({ type: 'strike' })) return { type: 'strike' };
  return { type: 'pass' };
}
export function playTurn(state, action, rng = Math.random) {
  if (!actionLegal(state, 'player', action)) return state;
  let next = applyAction(state, 'player', action, rng);
  // Opponent takes one turn, or continues until passing if the player passed.
  for (let i = 0; i < 20 && next.turn === 'opponent' && !next.result; i++) {
    const enemy = chooseOpponentAction(next);
    if (!enemy) break;
    next = applyAction(next, 'opponent', enemy, rng);
  }
  return next;
}

// An engine-owned roll session prevents accidental double rerolls or fake dice.
export function beginRollSession(state) {
  if (!state || state.phase !== 'roll' || state.result) return null;
  const faces = ['ember','tide','grove','wild'].flatMap(face => Array(state.player.dice[face]).fill(face));
  return { round: state.round, faces, rerolled:false };
}
export function rerollSelected(session, indices, rng=Math.random) {
  if (!session || session.rerolled || !Array.isArray(indices) || !indices.length ||
      new Set(indices).size !== indices.length || indices.some(i=>!Number.isInteger(i)||i<0||i>=session.faces.length)) return session;
  const faces = [...session.faces];
  const options = ['ember','tide','grove','wild'];
  for(const i of indices)faces[i]=options[clamp(Math.floor(rng()*options.length),0,options.length-1)];
  return {...session,faces,rerolled:true};
}
export function confirmRoundRoll(state, session) {
  if (!state || state.phase!=='roll' || !session || session.round!==state.round || !Array.isArray(session.faces) ||
      session.faces.length!==7 || session.faces.some(face=>!Object.hasOwn(COUNTS,face))) return state;
  const dice={...COUNTS};
  session.faces.forEach(face=>dice[face]++);
  const next=copy(state);
  next.player.dice=dice;
  next.phase='action';
  report(next,'Жетоны подтверждены. Ваш ход!');
  return next;
}

// UI helpers: all user-facing art is authored SVG and text (no emoji artwork).
const safeStake = stake => Number.isSafeInteger(stake) && stake >= 0 ? stake : 0;
const icon = (element, extra = '') => '<span class="roa-c-element roa-c-' + element + ' ' + extra + '" title="' + ELEMENTS[element].label + '">' + sigil(element) + '</span>';
const pips = (count, max = 3) => '<span class="roa-c-pips" aria-label="Заряд ' + count + '/' + max + '">' + Array.from({length:max},(_,i) => '<i class="' + (i<count?'is-filled':'') + '"></i>').join('') + '</span>';
function diceMarkup(dice) {
  return ['ember','tide','grove','wild'].map(key =>
    '<span class="roa-c-die roa-c-' + key + '" title="' + ELEMENTS[key].label + '">' + renderDie(key,{size:22}) + '<b>' + dice[key] + '</b></span>').join('');
}
/** Tactical damage preview against the current target (does not change game). */
export function previewAction(state, type, side = 'player') {
  if (!['strike','skill','burst'].includes(type)) return null;
  const active = state[side].team[state[side].active];
  const enemy = state[other(side)].team[state[other(side)].active];
  const action = ACTIONS[type];
  const hit = type === 'strike' ? { damage:action.damage, reaction:null } : elementalHit(enemy, active.element, action.damage);
  return {damage:hit.damage, reaction:hit.reaction, lethal:enemy.hp<=hit.damage, allowed:actionLegal(state,side,{type})};
}
function unitCard(unit, index, active, options = {}) {
  const { side = 'player', interactive = false, entering = false, damage = 0, gallery = false } = options;
  const status = gallery ? (interactive?'Просмотр':'Коллекция') : !alive(unit) ? 'Выбыл' : active ? 'Активен' : entering ? 'Выбрать' : 'Резерв';
  const action = gallery ? 'gallery-card' : entering ? 'opening' : 'switch';
  const classes = ['roa-c-character','roa-c-collectible','roa-c-'+unit.element,active?'is-active':'',alive(unit)?'':'is-out',damage?'is-hit':'',entering?'is-opening':''].join(' ');
  const prefix=side+'-'+index;
  return '<button type="button" class="'+classes+'" '+
    (interactive?'data-action="'+action+'" data-index="'+index+'"':'disabled')+
    (entering?' aria-pressed="'+String(active)+'"':'')+' aria-label="'+unit.name+', '+unit.hp+' из '+MAX_HP+' здоровья, '+unit.energy+' заряда, '+status+'">'+
    '<span class="roa-c-card-metal" aria-hidden="true"></span>'+
    '<span class="roa-c-cardface"><span class="roa-c-artframe">'+cardPortrait(unit.art,prefix)+'</span>'+
    '<span class="roa-c-art-vignette" aria-hidden="true"></span>'+
    '<span class="roa-c-hp-crest" title="Здоровье: '+unit.hp+'/'+MAX_HP+'" aria-hidden="true"><span>'+unit.hp+'</span></span>'+
    '<span class="roa-c-crest" title="'+ELEMENTS[unit.element].label+'">'+sigil(unit.element)+'</span>'+
    (unit.aura?'<span class="roa-c-aura" title="Элементальная метка">'+icon(unit.aura)+'</span>':'')+
    '<span class="roa-c-caption"><span class="roa-c-cardname">'+unit.name+'</span>'+
    '<span class="roa-c-vitals"><span class="roa-c-hp" aria-hidden="true"><i style="width:'+(unit.hp/MAX_HP*100)+'%"></i></span>'+pips(unit.energy)+'</span>'+
    '<span class="roa-c-status">'+status+'</span></span></span>'+
    cardTrim(unit.art,prefix)+
    (damage?'<span class="roa-c-damage">−'+damage+'</span>':'')+
    '</button>';
}
function teamMarkup(side, interactive, state, sideKey, previous) {
  return side.team.map((unit,index)=>unitCard(unit,index,side.active===index,{
    side:sideKey, interactive:interactive&&actionLegal(state,'player',{type:'switch',index}),
    damage:previous?Math.max(0,previous[sideKey].team[index].hp-unit.hp):0,
  })).join('');
}
const rules = '<div class="roa-c-tutorial"><p class="roa-c-overline">ОСНОВЫ ДУЭЛИ</p><h3>Три стихии, семь жетонов</h3>' +
  '<p>Выберите стартового героя. Победа требует вывести из строя всех троих героев соперника. Каждый раунд начинается с семи жетонов, из них минимум два — стихии активного героя и один универсальный.</p>' +
  '<div class="roa-c-rule-grid"><div><strong>Удар</strong><small>2 любых жетона</small><p>2 физического урона и +1 заряд.</p></div><div><strong>Навык</strong><small>3 жетона, 2 нужного цвета</small><p>3 урона стихией и +1 заряд.</p></div><div><strong>Печать</strong><small>3 жетона, 1 нужного цвета</small><p>5 урона и трата 2 зарядов.</p></div><div><strong>Смена / пас</strong><small>1 жетон / бесплатно</small><p>Нажмите резервного героя для смены. Пас позволяет сопернику доиграть раунд.</p></div></div>' +
  '<p class="roa-c-overline">ТАКТИЧЕСКИЙ СОВЕТ</p><h3>Печати резонанса</h3><div class="roa-c-reaction-guide">'+icon('ember')+' + '+icon('tide')+'<b>Паровой всплеск</b><span>+2</span></div><div class="roa-c-reaction-guide">'+icon('ember')+' + '+icon('grove')+'<b>Пылающая чаща</b><span>+2</span></div><div class="roa-c-reaction-guide">'+icon('tide')+' + '+icon('grove')+'<b>Вешние воды</b><span>+2</span></div><p>Навык или печать оставляет на противнике метку. Атака другой стихии снимает её и наносит +2 урона. Сохраняйте заряды и следите за прогнозом атаки. После 12 раундов побеждает команда с большим общим здоровьем. Ничья возвращает ставку. Используются только игровые монеты.</p></div>';

/**
 * DOM API. Returns a cleanup function. Cancel only before a match starts.
 * Forfeiting a started match is a loss. Callbacks fire once after dismissal.
 * Parent reserves/refunds/pays the fictional stake and persists progress.
 */
export function openCards({ container, stake = 0, onFinish = () => {}, onCancel = () => {} } = {}) {
  if (!container || !container.ownerDocument) throw new TypeError('openCards: container is required');
  const doc = container.ownerDocument;
  const overlay = doc.createElement('section');
  overlay.className = 'roa-c-overlay';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label','Лесные печати — карточная дуэль');
  container.appendChild(overlay);
  const amount = safeStake(stake);
  let state = null, previousState = null, opening = 0, closed = false, sheet = null, focusAction = 'start';
  let rollSession=null, rollCleanup=null;
  const galleryUnits=[...makeTeam(false),...makeTeam(true)];
  let galleryIndex=null, galleryLastIndex=0;
  const previous = doc.activeElement;
  function cleanup() {
    if(closed)return;
    closed = true;
    if(rollCleanup)rollCleanup();
    rollCleanup=null;rollSession=null;
    overlay.removeEventListener('click',handleClick);
    doc.removeEventListener('keydown',handleKey);
    overlay.remove();
    if(previous&&previous.isConnected&&typeof previous.focus==='function') previous.focus();
  }
  function finishDialog(result) {
    if(closed)return;
    cleanup();
    if(result===null)onCancel();else onFinish(result);
  }
  function actionButton(type, active) {
    const action = ACTIONS[type];
    const forecast = previewAction(state,type);
    const title = type==='skill'?active.spell:type==='burst'?active.burst:action.label;
    return '<button class="roa-c-action roa-c-'+active.element+(forecast.reaction?' has-resonance':'')+'" type="button" data-action="'+type+'" '+(forecast.allowed?'':'disabled')+'>' +
      '<span class="roa-c-action-glyph" aria-hidden="true">'+sigil(type==='strike'?'wild':active.element)+'</span>'+
      '<span class="roa-c-action-top"><strong>'+title+'</strong><span class="roa-c-cost">'+sigil('wild')+action.cost+'</span></span>'+
      '<span class="roa-c-action-middle"><b>'+forecast.damage+' урона</b>'+(forecast.reaction?'<em>Резонанс +2</em>':forecast.lethal?'<em>Нокаут</em>':'')+'</span>'+
      '<small>'+(action.matching?icon(active.element)+' ×'+action.matching+' · ':'')+(type==='burst'?'−2 заряда':'+1 заряд')+'</small></button>';
  }
  function tableIdentity(team, side) {
    const isPlayer=side==='player';
    const hp=team.team.reduce((sum,unit)=>sum+unit.hp,0);
    const label=isPlayer?'Ваш отряд':'Соперник';
    return '<aside class="roa-c-table-identity roa-c-id-'+side+'" aria-label="'+label+', '+hp+' общего здоровья">'+
      '<div class="roa-c-id-crest" aria-hidden="true">'+sigil(isPlayer?'grove':'ember')+'</div>'+
      '<div class="roa-c-id-text"><strong>'+label+'</strong><span>HP '+hp+' / '+(MAX_HP*3)+'</span></div>'+
      '<div class="roa-c-deck-back" aria-hidden="true"><span><i>'+sigil('wild')+'</i></span></div></aside>';
  }
  function tableEmblem(){
    return '<svg class="roa-c-table-engraving" viewBox="0 0 160 160" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1">'+
      '<circle cx="80" cy="80" r="67"/><circle cx="80" cy="80" r="60" stroke-dasharray="2 4"/><circle cx="80" cy="80" r="49"/>'+
      '<path d="M80 9 151 80 80 151 9 80Z M80 29 131 80 80 131 29 80Z M80 0V22M0 80H22M138 80H160M80 138V160"/>'+
      '<path d="M80 29Q88 62 111 80 88 98 80 131 72 98 49 80 72 62 80 29Z M29 29l13 13M131 29l-13 13M29 131l13-13M131 131l-13-13"/>'+
      '<path d="M80 60 100 80 80 100 60 80Z M80 69 91 80 80 91 69 80Z"/>'+
      '</g><g fill="currentColor"><circle cx="80" cy="13" r="2"/><circle cx="147" cy="80" r="2"/><circle cx="80" cy="147" r="2"/><circle cx="13" cy="80" r="2"/></g></svg>';
  }
  function header() {
    return '<header class="roa-c-header"><div class="roa-c-brand"><span class="roa-c-brand-seal">'+sigil('grove')+'</span><div><p class="roa-c-eyebrow">Risk or alive · Карточная таверна</p><h2>Лесные печати</h2></div></div>'+
      '<div class="roa-c-header-tools"><button type="button" class="roa-c-mini roa-c-gallery-trigger" data-action="gallery" aria-label="Коллекция карт" title="Коллекция карт"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="2.5" width="11" height="15" rx="1.7" transform="rotate(-9 8.5 10)"/><rect x="7.5" y="3" width="10" height="14.5" rx="1.6" fill="#263e30"/><path d="M12.5 6.5 15 10l-2.5 3.5L10 10Z"/></svg><span>Карты</span></button><button type="button" class="roa-c-mini" data-action="help" aria-label="Правила дуэли">Правила</button>' +
      (state?'<button type="button" class="roa-c-mini" data-action="log" aria-label="Журнал дуэли">Журнал</button>':'')+
      '<div class="roa-c-stake"><span>Ставка</span><strong>'+sigil('wild')+amount+'</strong></div></div></header>';
  }
  function gallerySheet() {
    const details=galleryIndex!==null;
    const unit=details?galleryUnits[galleryIndex]:null;
    const toolbar='<div class="roa-c-gallery-toolbar"><div><p class="roa-c-overline">КОДЕКС ЛЕСНЫХ ПЕЧАТЕЙ</p><h3>'+(details?unit.name:'Коллекция героев')+'</h3></div><button type="button" class="roa-c-gallery-close" data-action="close-sheet" aria-label="Закрыть коллекцию">×</button></div>';
    let content;
    if(!details){
      content='<p class="roa-c-gallery-intro">Выберите карту для увеличенного просмотра иллюстрации и описания способностей.</p>'+
        '<div class="roa-c-gallery-grid" aria-label="Шесть коллекционных карт">'+galleryUnits.map((hero,i)=>unitCard(hero,i,false,{side:'gallery',interactive:true,gallery:true})).join('')+'</div>';
    }else{
      const ally=galleryIndex<3;
      content='<div class="roa-c-gallery-detail"><div class="roa-c-gallery-feature">'+unitCard(unit,galleryIndex,false,{side:'feature',gallery:true})+'</div>'+
        '<div class="roa-c-gallery-info"><div class="roa-c-gallery-type roa-c-'+unit.element+'">'+icon(unit.element)+'<span>'+ELEMENTS[unit.element].label+' · '+(ally?'Ваш отряд':'Соперник')+'</span></div>'+
        '<p class="roa-c-gallery-role">'+unit.role+'</p>'+
        '<div class="roa-c-gallery-stat"><span>Здоровье</span><strong>'+MAX_HP+'</strong><span>Макс. заряд</span><strong>'+MAX_ENERGY+'</strong></div>'+
        '<div class="roa-c-gallery-ability"><span class="roa-c-overline">НАВЫК</span><strong>'+unit.spell+'</strong><small>3 урона стихией · +1 заряд</small></div>'+
        '<div class="roa-c-gallery-ability"><span class="roa-c-overline">ПЕЧАТЬ</span><strong>'+unit.burst+'</strong><small>5 урона стихией · 2 заряда</small></div>'+
        '<div class="roa-c-gallery-nav"><button type="button" class="roa-c-ghost" data-action="gallery-prev" aria-label="Предыдущая карта">‹</button><button type="button" class="roa-c-primary" data-action="gallery-back">Все карты</button><button type="button" class="roa-c-ghost" data-action="gallery-next" aria-label="Следующая карта">›</button></div>'+
        '<p class="roa-c-gallery-count">'+(galleryIndex+1)+' / '+galleryUnits.length+'</p></div></div>';
    }
    return '<div class="roa-c-sheet-back"><section class="roa-c-sheet roa-c-gallery'+(details?' is-detail':'')+'" role="dialog" aria-modal="true" aria-label="Коллекция героев">'+toolbar+content+'</section></div>';
  }
  function renderSheet() {
    if(!sheet)return '';
    if(sheet==='gallery')return gallerySheet();
    if(sheet==='forfeit') return '<div class="roa-c-sheet-back"><section class="roa-c-sheet roa-c-confirm" role="dialog" aria-modal="true" aria-label="Подтверждение сдачи"><h3>Покинуть дуэль?</h3><p>Сдача считается поражением, ставка не возвращается.</p><div class="roa-c-controls"><button type="button" data-action="close-sheet" class="roa-c-ghost">Продолжить</button><button type="button" data-action="forfeit-confirm" class="roa-c-danger">Сдаться</button></div></section></div>';
    const content = sheet==='rules'?rules:'<div class="roa-c-journal"><p class="roa-c-overline">ХРОНИКА СРАЖЕНИЯ</p><h3>Ходы и реакции</h3>'+(state?state.log.map(line=>'<p>'+line+'</p>').join(''):'<p>Дуэль ещё не началась.</p>')+'</div>';
    return '<div class="roa-c-sheet-back"><section class="roa-c-sheet" role="dialog" aria-modal="true" aria-label="'+(sheet==='rules'?'Правила':'Журнал')+'"><button type="button" data-action="close-sheet" class="roa-c-sheet-close" aria-label="Закрыть">×</button>'+content+'</section></div>';
  }
  function render() {
    if(closed)return;
    let body;
    if(!state) {
      body = '<article class="roa-c-panel roa-c-intro">'+header()+
        '<div class="roa-c-intro-copy"><p class="roa-c-overline">СОБЕРИТЕ СВОЙ ОТРЯД</p><h3>Кто встретит первый ход?</h3><p>Все три героя в вашей команде. Выберите того, кто начнёт дуэль, и подготовьте печати.</p></div>'+
        '<div class="roa-c-opening-team" aria-label="Выбор стартового героя">'+makeTeam(false).map((unit,i)=>unitCard(unit,i,i===opening,{side:'opening',interactive:true,entering:true})).join('')+'</div>'+
        '<div class="roa-c-intro-note">'+icon(makeTeam(false)[opening].element)+'<span>Первый раунд: минимум 2 жетона стихии «'+ELEMENTS[makeTeam(false)[opening].element].label+'».</span></div>'+
        '<div class="roa-c-controls"><button type="button" data-action="cancel" class="roa-c-ghost">Отмена</button><button type="button" class="roa-c-primary" data-action="start">Начать дуэль</button></div></article>';
    } else if(state.result) {
      const win = state.result==='player', draw = state.result==='draw';
      const p = state.player.team.reduce((n,u)=>n+u.hp,0);
      const o = state.opponent.team.reduce((n,u)=>n+u.hp,0);
      body='<article class="roa-c-panel roa-c-result">'+header()+
        '<div class="roa-c-result-crest '+(win?'is-win':draw?'is-draw':'is-loss')+'">'+sigil(win?'grove':draw?'wild':'ember')+'</div>'+
        '<p class="roa-c-overline">ДУЭЛЬ ЗАВЕРШЕНА</p><h3>'+(win?'Победа!':draw?'Ничья':'Поражение')+'</h3>'+
        '<p class="roa-c-result-copy">'+(win?'Печати на вашей стороне. Награда начислится при выходе.':draw?'Силы равны. Ставка возвращается.':'Соперник забирает ставку. В следующей дуэли попробуйте другую комбинацию.')+'</p>'+
        '<div class="roa-c-result-stats"><div><span>Ваше здоровье</span><b>'+p+' / 27</b></div><div><span>Раунды</span><b>'+state.round+'</b></div><div><span>Здоровье соперника</span><b>'+o+' / 27</b></div></div>'+
        '<div class="roa-c-result-log">'+state.log.slice(0,2).map(line=>'<p>'+line+'</p>').join('')+'</div>'+
        '<button type="button" data-action="finish" class="roa-c-primary">Вернуться в таверну</button></article>';
    } else {
      const active=state.player.team[state.player.active], target=state.opponent.team[state.opponent.active];
      const reaction=state.log.find(line=>/Паровой всплеск|Пылающая чаща|Вешние воды/.test(line));
      const logs=state.log.slice(0,2);
      body='<article class="roa-c-panel roa-c-board roa-c-tabletop">'+header()+
        '<div class="roa-c-field roa-c-table-felt">'+
          tableIdentity(state.opponent,'opponent')+
          '<section class="roa-c-side roa-c-enemy"><div class="roa-c-team" aria-label="Герои соперника">'+teamMarkup(state.opponent,false,state,'opponent',previousState)+'</div></section>'+
          '<div class="roa-c-table-mid">'+tableEmblem()+
            '<div class="roa-c-feedback'+(reaction&&logs.includes(reaction)?' is-reaction':'')+'" aria-live="polite"><span class="roa-c-feedback-sigil">'+sigil('wild')+'</span><div>'+logs.map((line,i)=>'<p class="'+(i===0?'fresh':'prior')+'">'+line+'</p>').join('')+'</div></div></div>'+
          tableIdentity(state.player,'player')+
          '<section class="roa-c-side roa-c-own"><div class="roa-c-team" aria-label="Ваши герои">'+teamMarkup(state.player,true,state,'player',previousState)+'</div></section>'+
          '<section class="roa-c-command roa-c-hand"><div class="roa-c-action-group"><span class="roa-c-command-label">Ход · '+active.name+'</span><div class="roa-c-actions">'+['strike','skill','burst'].map(type=>actionButton(type,active)).join('')+'</div></div></section>'+
          '<aside class="roa-c-table-dock" aria-label="Раунд, жетоны и управление">'+
            '<div class="roa-c-round"><span>РАУНД <b>'+state.round+'</b><small> / '+MAX_ROUNDS+'</small></span><span class="roa-c-turn"><i></i>'+(state.phase==='roll'?'Бросок':'Ваш ход')+'</span><span class="roa-c-table-target">Цель: <b>'+target.name+'</b></span></div>'+
            '<div class="roa-c-dock-opponent">'+sigil('wild')+'<span>У соперника <b>'+diceCount(state.opponent.dice)+'</b></span></div>'+
            '<div class="roa-c-dice-group"><span class="roa-c-command-label">Ваши жетоны <b>'+diceCount(state.player.dice)+'/7</b></span><div class="roa-c-dice">'+diceMarkup(state.player.dice)+'</div></div>'+
            '<div class="roa-c-controls roa-c-turn-controls"><button type="button" data-action="forfeit" class="roa-c-ghost">Сдаться</button><button type="button" data-action="pass" class="roa-c-primary">Пас<span> · раунд</span></button></div>'+
          '</aside>'+
          '<div class="roa-c-table-note">'+sigil('wild')+' Смена · 1</div>'+
        '</div></article>';
    }
    overlay.innerHTML=body+renderSheet();
    focusAndSetModal();
  }
  function focusAndSetModal() {
    const panel=overlay.querySelector('.roa-c-panel');
    if(panel){panel.inert=Boolean(sheet);if(!sheet)panel.removeAttribute('aria-hidden');}
    const scope=sheet?overlay.querySelector('.roa-c-sheet'):overlay;
    if(!scope)return;
    const selector=sheet==='gallery'&&galleryIndex===null&&focusAction==='gallery-card'
      ? '[data-action="gallery-card"][data-index="'+galleryLastIndex+'"]'
      : '[data-action="'+focusAction+'"]:not(:disabled)';
    let button=scope.querySelector(selector);
    if(!button&&sheet)button=scope.querySelector('button:not(:disabled)');
    if(!button&&state&&!state.result)button=scope.querySelector('[data-action="strike"]:not(:disabled),[data-action="pass"]');
    if(button&&typeof button.focus==='function')button.focus({preventScroll:true});
    if(panel){if(sheet)panel.setAttribute('aria-hidden','true');else panel.removeAttribute('aria-hidden');}
  }
  // Inspect/rules/journal only replace the overlay sheet. The board remains the
  // same DOM instance, so viewing a collectible cannot change dice, HP, hover,
  // animations, the current round, or settlement.
  function renderSheetOnly() {
    const existing=overlay.querySelector('.roa-c-sheet-back');
    if(existing)existing.remove();
    if(sheet)overlay.insertAdjacentHTML('beforeend',renderSheet());
    focusAndSetModal();
  }
  function closeSheet() {
    const old=sheet;
    sheet=null;
    if(old==='gallery')galleryIndex=null;
    focusAction=old==='forfeit'?'forfeit':old==='log'?'log':old==='gallery'?'gallery':'help';
    renderSheetOnly();
  }
  function openRoundRoll() {
    if(closed||rollCleanup||state?.phase!=='roll')return;
    rollSession=beginRollSession(state);
    if(!rollSession)return;
    rollCleanup=openDiceRoll({container:overlay,dice:[...rollSession.faces],round:rollSession.round,
      reroll(indices){rollSession=rerollSelected(rollSession,indices);return [...rollSession.faces];},
      onConfirm(){if(closed||!rollSession)return;state=confirmRoundRoll(state,rollSession);rollSession=null;
        const cleanupRoll=rollCleanup;rollCleanup=null;if(typeof cleanupRoll==='function')cleanupRoll();
        previousState=null;focusAction='strike';render();}
    });
  }
  function handleClick(event) {
    if(rollSession)return;
    const button=event.target.closest('button[data-action]');
    if(!button||!overlay.contains(button)||button.disabled||closed)return;
    if(sheet&&!button.closest('.roa-c-sheet'))return;
    const type=button.dataset.action;
    focusAction=type;
    if(type==='gallery'&&!sheet){sheet='gallery';galleryIndex=null;focusAction='close-sheet';renderSheetOnly();return;}
    if(type==='gallery-card'&&sheet==='gallery'){
      const index=Number(button.dataset.index);
      if(Number.isInteger(index)&&index>=0&&index<galleryUnits.length){galleryIndex=index;galleryLastIndex=index;focusAction='gallery-back';renderSheetOnly();}
      return;
    }
    if((type==='gallery-prev'||type==='gallery-next')&&sheet==='gallery'&&galleryIndex!==null){
      galleryIndex=(galleryIndex+(type==='gallery-prev'?-1:1)+galleryUnits.length)%galleryUnits.length;
      galleryLastIndex=galleryIndex;renderSheetOnly();return;
    }
    if(type==='gallery-back'&&sheet==='gallery'){galleryIndex=null;focusAction='gallery-card';renderSheetOnly();return;}
    if((type==='help'||type==='log')&&!sheet) {sheet=type==='help'?'rules':'log';focusAction='close-sheet';renderSheetOnly();return;}
    if(type==='close-sheet'&&sheet){closeSheet();return;}
    if(type==='cancel'&&!state){finishDialog(null);return;}
    if(type==='opening'&&!state){opening=clamp(Number(button.dataset.index),0,2);focusAction='start';}
    else if(type==='start'&&!state){state=createMatch(Math.random,opening,true);previousState=null;focusAction='strike';}
    else if(type==='finish'&&state?.result){finishDialog({won:state.result==='player',draw:state.result==='draw'});return;}
    else if(type==='forfeit'&&state&&!state.result){sheet='forfeit';focusAction='close-sheet';renderSheetOnly();return;}
    else if(type==='forfeit-confirm'&&sheet==='forfeit'&&state&&!state.result){sheet=null;state=copy(state);finish(state,'opponent');focusAction='finish';}
    else if(state&&!state.result&&!sheet){previousState=state;state=playTurn(state,type==='switch'?{type,index:Number(button.dataset.index)}:{type});focusAction=state.result?'finish':actionLegal(state,'player',{type:'strike'})?'strike':'pass';}
    render();
    if(state?.phase==='roll')openRoundRoll();
  }
  function handleKey(event) {
    if(closed||rollSession)return;
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();
      if(sheet){closeSheet();}
      else if(!state)finishDialog(null);
      else if(state.result)finishDialog({won:state.result==='player',draw:state.result==='draw'});
      else{sheet='forfeit';focusAction='close-sheet';renderSheetOnly();}
    }else if(sheet==='gallery'&&galleryIndex!==null&&['ArrowLeft','ArrowRight'].includes(event.key)){
      event.preventDefault();event.stopPropagation();
      const delta=event.key==='ArrowLeft'?-1:1;
      galleryIndex=(galleryIndex+delta+galleryUnits.length)%galleryUnits.length;galleryLastIndex=galleryIndex;
      focusAction=delta===-1?'gallery-prev':'gallery-next';renderSheetOnly();
    }else if(event.key==='Tab'){
      const scope=sheet?overlay.querySelector('.roa-c-sheet'):overlay;
      const focusable=[...scope.querySelectorAll('button:not(:disabled)')];
      const index=focusable.indexOf(doc.activeElement);
      if(focusable.length&&((event.shiftKey&&index<=0)||(!event.shiftKey&&(index===focusable.length-1||index<0)))){
        event.preventDefault();focusable[event.shiftKey?focusable.length-1:0].focus();
      }
    }
  }
  overlay.addEventListener('click',handleClick);
  doc.addEventListener('keydown',handleKey);
  render();
  return cleanup;
}

