// engine.js — the rules of Qelvorn Lanternfall, with no DOM in sight.
// A game is a plain object; every action mutates it and returns a list
// of events ({kind, text, side, lane, amount}) the UI animates and logs.
// The clash is a generator so the UI can render between strikes.

import { LANES, SUITS, deckDesigns, designById } from './data.js';
import { makeRng, shuffle } from './rng.js';

export const HAND_LIMIT = 7;
export const LANE_LIMIT = 3;
export const SPARK_LIMIT = 3;
export const LAST_ROUND = 10;
export const START_LIFE = 24;

let uidCounter = 1;

export function otherSide(side) {
  return side === 'keeper' ? 'warden' : 'keeper';
}

export function sideName(side) {
  return side === 'keeper' ? 'Keeper' : 'Warden';
}

export function lightForRound(round) {
  return Math.min(2 + round, 8);
}

export function firstStriker(round) {
  return round % 2 === 1 ? 'keeper' : 'warden';
}

function stamp(design) {
  uidCounter += 1;
  return {
    uid: uidCounter,
    id: design.id,
    name: design.name,
    suit: design.suit,
    cost: design.cost,
    power: design.power,
    health: design.health,
    maxHealth: design.health,
    ability: design.ability,
    bonusPower: 0,
  };
}

export function makeUnit(designId) {
  return stamp(designById(designId));
}

function makeSide(rng) {
  return {
    life: START_LIFE,
    deck: shuffle(rng, deckDesigns()).map(stamp),
    hand: [],
    discard: [],
    lanes: [[], [], []],
    light: 0,
    spark: 0,
    playedCount: 0,
    suitsPlayed: {},
    resonancesUsed: {},
  };
}

function note(game, events, kind, text, extra) {
  const event = Object.assign({ kind, text, round: game.round }, extra || {});
  events.push(event);
  game.log.unshift(event);
  if (game.log.length > 40) game.log.length = 40;
  return event;
}

export function createGame(seed, relic) {
  uidCounter = 1;
  const rng = makeRng(seed || 'qelvorn');
  const game = {
    seed: String(seed || 'qelvorn'),
    rng,
    relic: relic || 'emberwick',
    round: 1,
    phase: 'play',
    result: null,
    keeper: makeSide(rng),
    warden: makeSide(rng),
    log: [],
    stats: { cardsPlayed: 0, biggestHit: 0, resonances: 0 },
    intentOverride: null,
  };
  if (game.relic === 'emberwick') game.keeper.life += 3;
  if (game.relic === 'tideglass') game.keeper.spark = 1;
  for (let i = 0; i < 5; i += 1) {
    drawCard(game, 'keeper');
    drawCard(game, 'warden');
  }
  if (game.relic === 'tideglass') drawCard(game, 'keeper');
  beginTurn(game, 'keeper');
  const events = [];
  note(game, events, 'note', 'Round 1: Keeper strikes first in the clash.');
  return game;
}

export function drawCard(game, side, events) {
  const actor = game[side];
  if (actor.deck.length === 0 && actor.discard.length > 0) {
    actor.deck = shuffle(game.rng, actor.discard);
    actor.discard = [];
    if (events) note(game, events, 'note', `${sideName(side)} reshuffles the discard into a deck.`);
  }
  const card = actor.deck.pop();
  if (!card) return null;
  if (actor.hand.length >= HAND_LIMIT) {
    actor.discard.push(card);
    if (events) note(game, events, 'note', `${sideName(side)}'s hand is full; ${card.name} burns to discard.`);
    return null;
  }
  actor.hand.push(card);
  return card;
}

function beginTurn(game, side) {
  const actor = game[side];
  actor.light = lightForRound(game.round) + actor.spark;
  actor.spark = 0;
  actor.playedCount = 0;
  actor.suitsPlayed = {};
  actor.resonancesUsed = {};
}

function bankLight(game, side) {
  const actor = game[side];
  actor.spark = Math.min(actor.light, SPARK_LIMIT);
  actor.light = 0;
  return actor.spark;
}

export function affinityBonus(unit, lane) {
  return LANES[lane].suit === unit.suit ? 1 : 0;
}

export function effectivePower(unit, lane) {
  return Math.max(0, unit.power + unit.bonusPower + affinityBonus(unit, lane));
}

export function frontDefender(units) {
  return units.find((unit) => unit.health > 0 && unit.ability === 'Guard')
    || units.find((unit) => unit.health > 0)
    || null;
}

function strongestUnit(game, side) {
  let best = null;
  game[side].lanes.forEach((units, lane) => {
    units.forEach((unit) => {
      if (unit.health > 0 && (!best || effectivePower(unit, lane) > effectivePower(best.unit, best.lane))) {
        best = { unit, lane };
      }
    });
  });
  return best;
}

export function checkEnd(game, afterFinalClash) {
  if (game.result) return game.result;
  if (game.warden.life <= 0 && game.keeper.life > 0) game.result = 'victory';
  else if (game.keeper.life <= 0) game.result = 'defeat';
  else if (afterFinalClash && game.round >= LAST_ROUND) {
    game.result = game.keeper.life > game.warden.life ? 'victory' : 'defeat';
  }
  if (game.result) game.phase = 'over';
  return game.result;
}

function hitLife(game, events, side, amount, text) {
  game[side].life -= amount;
  note(game, events, 'hurt', text, { side, amount });
  checkEnd(game, false);
}

function healLife(game, events, side, amount, label) {
  game[side].life += amount;
  note(game, events, 'heal', `${label} heals ${sideName(side)} for ${amount} Life.`, { side, amount });
}

// One unit strikes in its lane: the front defender (Guard first), or
// the opposing Life total when the lane opposite stands empty.
export function strike(game, events, side, lane, unit) {
  if (unit.health <= 0 || game.result) return;
  const foe = otherSide(side);
  const damage = effectivePower(unit, lane);
  if (damage > game.stats.biggestHit && side === 'keeper') game.stats.biggestHit = damage;
  const defender = frontDefender(game[foe].lanes[lane]);
  if (!defender) {
    hitLife(game, events, foe, damage,
      `${unit.name} strikes ${sideName(foe)} Life for ${damage} in ${LANES[lane].name}.`);
    events[events.length - 1].lane = lane;
    return;
  }
  defender.health -= damage;
  note(game, events, 'hit',
    `${unit.name} hits ${defender.name} for ${damage} in ${LANES[lane].name}.`,
    { side: foe, lane, amount: damage, uid: defender.uid });
  if (defender.health <= 0) {
    game[foe].lanes[lane] = game[foe].lanes[lane].filter((u) => u.uid !== defender.uid);
    game[foe].discard.push(defender);
    note(game, events, 'death', `${defender.name} falls in ${LANES[lane].name}.`,
      { side: foe, lane, uid: defender.uid });
    const excess = damage + defender.health;
    if (unit.ability === 'Pierce' && excess > 0 && !game.result) {
      hitLife(game, events, foe, excess,
        `${unit.name} pierces through for ${excess} Life damage.`);
      events[events.length - 1].lane = lane;
    }
  }
}

function triggerResonance(game, events, side, suit) {
  const actor = game[side];
  const foe = otherSide(side);
  if (side === 'keeper') game.stats.resonances += 1;
  const label = `${SUITS[suit].glyph} ${sideName(side)} · ${SUITS[suit].name} resonance`;
  if (suit === 'ember') {
    hitLife(game, events, foe, 1, `${label}: burn 1 Life.`);
  } else if (suit === 'tide') {
    drawCard(game, side, events);
    note(game, events, 'resonance', `${label}: draw a card.`, { side });
  } else if (suit === 'thorn') {
    healLife(game, events, side, 2, label);
  } else {
    actor.light += 1;
    note(game, events, 'resonance', `${label}: +1 Light.`, { side });
  }
}

function applyOnPlay(game, events, side, lane, unit) {
  const actor = game[side];
  if (unit.ability === 'Mend') healLife(game, events, side, 2, unit.name);
  if (unit.ability === 'Echo') {
    drawCard(game, side, events);
    note(game, events, 'note', `${unit.name} echoes: ${sideName(side)} draws a card.`, { side });
  }
  if (unit.ability === 'Hex') {
    const target = strongestUnit(game, otherSide(side));
    if (target) {
      target.unit.bonusPower -= 2;
      note(game, events, 'hex',
        `${unit.name} hexes ${target.unit.name}: -2 Power.`,
        { side: otherSide(side), lane: target.lane, uid: target.unit.uid });
    }
  }
  if (unit.ability === 'Surge' && !game.result) strike(game, events, side, lane, unit);
  void actor;
}

export function canPlay(game, side, uid, lane) {
  const actor = game[side];
  const card = actor.hand.find((item) => item.uid === uid);
  if (!card) return 'That card is not in hand.';
  if (actor.light < card.cost) return `Needs ${card.cost} Light; only ${actor.light} lit.`;
  if (actor.lanes[lane].length >= LANE_LIMIT) return `${LANES[lane].name} already holds ${LANE_LIMIT} cards.`;
  return null;
}

export function playCard(game, side, uid, lane) {
  const events = [];
  const problem = canPlay(game, side, uid, lane);
  if (problem) {
    note(game, events, 'denied', problem, { side });
    return events;
  }
  const actor = game[side];
  const index = actor.hand.findIndex((item) => item.uid === uid);
  const unit = actor.hand.splice(index, 1)[0];
  actor.light -= unit.cost;
  if (unit.ability === 'Kindled' && actor.playedCount > 0) unit.bonusPower += 2;
  if (side === 'keeper' && game.relic === 'thornseal' && unit.ability === 'Guard') {
    unit.health += 2;
    unit.maxHealth += 2;
  }
  actor.lanes[lane].push(unit);
  actor.playedCount += 1;
  if (side === 'keeper') game.stats.cardsPlayed += 1;
  note(game, events, 'play',
    `${sideName(side)} plays ${unit.name} in ${LANES[lane].name}.`,
    { side, lane, uid: unit.uid });
  applyOnPlay(game, events, side, lane, unit);
  const seen = (actor.suitsPlayed[unit.suit] || 0) + 1;
  actor.suitsPlayed[unit.suit] = seen;
  if (seen >= 2 && !actor.resonancesUsed[unit.suit] && !game.result) {
    actor.resonancesUsed[unit.suit] = true;
    triggerResonance(game, events, side, unit.suit);
  }
  return events;
}

export function endKeeperTurn(game) {
  const events = [];
  const banked = bankLight(game, 'keeper');
  if (banked > 0) note(game, events, 'note', `Keeper banks ${banked} Spark for next round.`);
  game.phase = 'warden';
  beginTurn(game, 'warden');
  return events;
}

// The clash: lanes left to right, first striker's side first in each
// lane (alternating by round), units in the order they were played.
export function* clashSteps(game) {
  game.phase = 'clash';
  const banked = bankLight(game, 'warden');
  const opening = [];
  if (banked > 0) note(game, opening, 'note', `Warden banks ${banked} Spark.`);
  note(game, opening, 'clash',
    `Clash of round ${game.round}: ${sideName(firstStriker(game.round))} strikes first.`);
  yield opening;
  const order = [firstStriker(game.round), otherSide(firstStriker(game.round))];
  for (let lane = 0; lane < 3 && !game.result; lane += 1) {
    for (const side of order) {
      const strikers = game[side].lanes[lane].slice();
      for (const unit of strikers) {
        if (game.result) break;
        if (unit.health <= 0) continue;
        if (!game[side].lanes[lane].includes(unit)) continue;
        const events = [];
        strike(game, events, side, lane, unit);
        yield events;
      }
    }
  }
  const closing = [];
  checkEnd(game, true);
  if (!game.result) {
    drawCard(game, 'keeper', closing);
    drawCard(game, 'warden', closing);
    game.round += 1;
    game.phase = 'play';
    beginTurn(game, 'keeper');
    note(game, closing, 'note',
      `Round ${game.round}: ${sideName(firstStriker(game.round))} strikes first. Light ${lightForRound(game.round)}.`);
  }
  yield closing;
}
