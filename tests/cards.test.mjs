import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, spendDice, diceCount, rollDice, elementalHit, actionLegal, applyAction, playTurn, chooseOpponentAction, beginRollSession, rerollSelected, confirmRoundRoll, makeTeam, previewAction } from '../game/cards.js';

import {cardPortrait,cardTrim,sigil} from '../game/card-art.js';
import {CARD_IMAGES} from '../game/card-images.js';

const rng = () => 0.1;
test('every side has a full original team with seven dice and flexible minimum', () => {
  const match = createMatch(rng);
  for (const side of [match.player, match.opponent]) {
    assert.equal(side.team.length, 3);
    assert.equal(side.team.reduce((sum, u) => sum + u.hp, 0), 27);
    assert.equal(diceCount(side.dice), 7);
    assert.ok(side.dice[side.team[side.active].element] >= 2);
    assert.ok(side.dice.wild >= 1);
  }
  assert.equal(diceCount(rollDice('grove', () => 0.999)), 7);
});
test('spendDice preserves original dice, respects colour requirements, and uses generic first', () => {
  const dice = { ember: 2, tide: 2, grove: 1, wild: 1 };
  assert.deepEqual(spendDice(dice, 'ember', 2, 0), { ember: 2, tide: 0, grove: 1, wild: 1 });
  assert.deepEqual(spendDice(dice, 'ember', 3, 2), { ember: 0, tide: 1, grove: 1, wild: 1 });
  assert.equal(spendDice({ ember: 0, tide: 3, grove: 2, wild: 1 }, 'ember', 3, 2), null);
  assert.equal(spendDice(dice, 'ember', 8, 0), null);
  assert.equal(dice.ember, 2);
});
test('elemental reaction is deterministic and consumes unlike aura', () => {
  assert.deepEqual(elementalHit({ aura: null }, 'grove', 3), { damage: 3, aura: 'grove', reaction: null });
  assert.deepEqual(elementalHit({ aura: 'grove' }, 'grove', 3), { damage: 3, aura: 'grove', reaction: null });
  assert.equal(elementalHit({ aura: 'grove' }, 'ember', 3).damage, 5);
  assert.equal(elementalHit({ aura: 'grove' }, 'ember', 3).aura, null);
});
test('strike consumes dice, does physical damage, charges hero and transfers turn', () => {
  const match = createMatch(rng);
  assert.equal(actionLegal(match, 'player', { type: 'burst' }), false);
  assert.equal(actionLegal(match, 'opponent', { type: 'strike' }), false);
  const next = applyAction(match, 'player', { type: 'strike' }, rng);
  assert.equal(next.opponent.team[0].hp, 7);
  assert.equal(next.player.team[0].energy, 1);
  assert.equal(diceCount(next.player.dice), 5);
  assert.equal(next.turn, 'opponent');
  assert.equal(match.opponent.team[0].hp, 9);
});
test('burst consumes exactly two charges and can knock out, with replacement', () => {
  const match = createMatch(rng);
  match.player.team[0].energy = 3;
  match.opponent.team[0].hp = 4;
  const next = applyAction(match, 'player', { type: 'burst' }, rng);
  assert.equal(next.player.team[0].energy, 1);
  assert.equal(next.opponent.team[0].hp, 0);
  assert.equal(next.opponent.active, 1);
  assert.equal(diceCount(next.player.dice), 4);
});
test('switch costs one, rejects defeated/same hero and retains own energy', () => {
  const match = createMatch(rng);
  match.player.team[2].hp = 0;
  assert.equal(actionLegal(match, 'player', { type: 'switch', index: 2 }), false);
  assert.equal(actionLegal(match, 'player', { type: 'switch', index: 0 }), false);
  const next = applyAction(match, 'player', { type: 'switch', index: 1 }, rng);
  assert.equal(next.player.active, 1);
  assert.equal(diceCount(next.player.dice), 6);
});
test('both sides pass, refill dice, and yield player turn in next round', () => {
  const initial = createMatch(rng);
  const next = applyAction(applyAction(initial, 'player', { type: 'pass' }, rng), 'opponent', { type: 'pass' }, rng);
  assert.equal(next.round, 2);
  assert.equal(next.turn, 'player');
  assert.equal(next.player.passed, false);
  assert.equal(next.opponent.passed, false);
  assert.equal(diceCount(next.player.dice), 7);
});
test('last survivor knockout immediately ends match, no more actions', () => {
  const initial = createMatch(rng);
  initial.opponent.team = initial.opponent.team.map((unit, i) => ({ ...unit, hp: i === 0 ? 1 : 0 }));
  const next = applyAction(initial, 'player', { type: 'strike' }, rng);
  assert.equal(next.result, 'player');
  assert.equal(next.turn, null);
  assert.strictEqual(applyAction(next, 'player', { type: 'pass' }, rng), next);
});
test('round cap compares total HP and draws on equal vitality', () => {
  const initial = createMatch(rng);
  initial.round = 12;
  const next = applyAction(applyAction(initial, 'player', { type: 'pass' }, rng), 'opponent', { type: 'pass' }, rng);
  assert.equal(next.result, 'draw');
  initial.player.team[0].hp = 8;
  const loss = applyAction(applyAction(initial, 'player', { type: 'pass' }, rng), 'opponent', { type: 'pass' }, rng);
  assert.equal(loss.result, 'opponent');
});
test('player turn handles opponent response, validates enemy decisions and never deadlocks', () => {
  const initial = createMatch(rng);
  const ai = chooseOpponentAction({ ...initial, turn: 'opponent' });
  assert.ok(actionLegal({ ...initial, turn: 'opponent' }, 'opponent', ai));
  const next = playTurn(initial, { type: 'strike' }, rng);
  assert.ok(next.result || next.turn === 'player');
  assert.ok(next.log.length >= 2);
  let match = initial;
  for (let i = 0; i < 150 && !match.result; i++) {
    const action = ['burst', 'skill', 'strike', 'pass'].map(type => ({ type }))
      .find(candidate => actionLegal(match, 'player', candidate));
    assert.ok(action);
    match = playTurn(match, action, rng);
    assert.ok(match.result || match.turn === 'player');
    for (const side of [match.player, match.opponent]) {
      assert.ok(Object.values(side.dice).every(n => Number.isInteger(n) && n >= 0));
      assert.ok(side.team.every(u => u.hp >= 0 && u.hp <= 9 && u.energy >= 0 && u.energy <= 3));
    }
  }
  assert.ok(['opponent', 'player', 'draw'].includes(match.result));
});

test('opening hero determines the starting pool, with both teams complete', () => {
  const match=createMatch(()=>0.99,2,true);
  assert.equal(match.player.active,2);
  assert.equal(match.phase,'roll');
  assert.equal(match.player.dice.grove,2);
  assert.equal(diceCount(match.player.dice),7);
  assert.equal(actionLegal(match,'player',{type:'strike'}),false);
  assert.equal(createMatch(rng,5,true).player.active,0);
});
test('roll stage permits exactly one selected reroll, and rejects duplicate or out of range indices', () => {
  const match=createMatch(()=>0.99,1,true);
  const original=beginRollSession(match);
  assert.equal(original.faces.length,7);
  assert.strictEqual(rerollSelected(original,[0,0],rng),original);
  assert.strictEqual(rerollSelected(original,[7],rng),original);
  assert.strictEqual(rerollSelected(original,[],rng),original);
  const selection=[0,3,6];
  const next=rerollSelected(original,selection,()=>0.1);
  assert.ok(next.rerolled);
  for(let i=0;i<7;i++)assert.equal(next.faces[i],selection.includes(i)?'ember':original.faces[i]);
  assert.strictEqual(rerollSelected(next,[2],rng),next);
  assert.equal(original.rerolled,false);
});
test('confirmed selected dice become the actual spendable pool, and actions wait for rolling', () => {
  const match=createMatch(()=>0.99,1,true);
  const original=beginRollSession(match);
  const rerolled=rerollSelected(original,[0,1,2,3,4,5,6],()=>0.1);
  assert.strictEqual(confirmRoundRoll(match,{...rerolled,round:99}),match);
  assert.strictEqual(confirmRoundRoll(match,{...rerolled,faces:['ember','wild']}),match);
  assert.strictEqual(confirmRoundRoll(match,{...rerolled,faces:['invalid',...rerolled.faces.slice(1)]}),match);
  const confirmed=confirmRoundRoll(match,rerolled);
  assert.equal(confirmed.phase,'action');
  assert.equal(confirmed.player.dice.ember,7);
  assert.equal(confirmed.player.dice.tide,0);
  assert.ok(actionLegal(confirmed,'player',{type:'strike'}));
  assert.equal(actionLegal(confirmed,'player',{type:'skill'}),false);
  const after=applyAction(confirmed,'player',{type:'strike'},rng);
  assert.equal(after.player.dice.ember,5);
  assert.equal(match.player.dice.tide,2);
});
test('new round in interactive mode blocks attacks until freshly confirmed dice', () => {
  let state=createMatch(rng,0,true);
  state=confirmRoundRoll(state,beginRollSession(state));
  state=applyAction(state,'player',{type:'pass'},rng);
  state=applyAction(state,'opponent',{type:'pass'},rng);
  assert.equal(state.round,2);
  assert.equal(state.phase,'roll');
  assert.ok(!actionLegal(state,'player',{type:'pass'}));
  state=confirmRoundRoll(state,beginRollSession(state));
  assert.equal(state.phase,'action');
  assert.ok(actionLegal(state,'player',{type:'pass'}));
});
test('tactical preview predicts a true reaction and lethal damage without mutation', () => {
  const state=createMatch(rng);
  state.opponent.team[0].aura='grove';
  state.opponent.team[0].hp=4;
  const forecast=previewAction(state,'skill');
  assert.equal(forecast.damage,5);
  assert.equal(forecast.reaction,'Пылающая чаща');
  assert.equal(forecast.lethal,true);
  assert.equal(state.opponent.team[0].hp,4);
  assert.equal(applyAction(state,'player',{type:'skill'},rng).opponent.team[0].hp,0);
});
test('collectible card paintings preserve six character keys, all offline raster or neutral placeholders', () => {
  const keys=[...makeTeam(),...makeTeam(true)].map(unit=>unit.art);
  assert.deepEqual(keys,['fox','otter','stag','owl','fish','tortoise']);
  const names=[...makeTeam(),...makeTeam(true)].map(unit=>unit.name);
  assert.deepEqual(names,['Страж Искры','Жрица Прилива','Страж Рощи','Чародейка Пепла','Лунная ткачиха','Каменный друид']);
  const entries=Object.entries(CARD_IMAGES);
  if(entries.length){
    assert.deepEqual(Object.keys(CARD_IMAGES).sort(),[...keys].sort());
    assert.equal(new Set(Object.values(CARD_IMAGES)).size,6);
    for(const key of keys){
      assert.match(CARD_IMAGES[key],/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
      assert.match(cardPortrait(key,'test'),/<img /);
      assert.ok(cardPortrait(key,'test').includes(CARD_IMAGES[key]));
    }
  } else {
    for(const key of keys)assert.match(cardPortrait(key,'test'),/<svg class="roa-c-art roa-c-art-placeholder"/);
  }
  assert.match(cardPortrait('unknown','test'),/<svg class="roa-c-art roa-c-art-placeholder"/);
  assert.match(sigil('tide'),/<svg/);
});
test('original collectible metal trim is decorative, local and collision-free', ()=>{
  const trim=cardTrim('fox','card1');
  assert.match(trim,/<svg class="roa-c-filigree"/);
  assert.match(trim,/id="roa-fox-card1-metal"/);
  assert.doesNotMatch(trim,/<image|<script/);
  assert.notEqual(trim,cardTrim('fox','card2'));
});

test('all six release portraits are real optimized WebP files identical to embedded data', async()=>{
  const {readFile}=await import('node:fs/promises');
  assert.equal(Object.keys(CARD_IMAGES).length,6);
  for(const key of ['fox','otter','stag','owl','fish','tortoise']){
    const bytes=await readFile(new URL('../assets/card-art/'+key+'.webp',import.meta.url));
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.equal(CARD_IMAGES[key],'data:image/webp;base64,'+bytes.toString('base64'));
  }
});
