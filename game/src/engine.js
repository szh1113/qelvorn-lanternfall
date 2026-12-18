// Owns the deterministic duel model and its turn transitions.
// Event frames are detached views for playback; this module never touches the DOM.
import { CARD_BY_ID, CARD_POOL, LANES, SUITS } from './data.js';
import { seededRng, shuffle } from './rng.js';

export const HAND_LIMIT = 7;
export const LANE_LIMIT = 3;
export const SPARK_LIMIT = 3;
export const LAST_ROUND = 10;

export function otherSide(side) {
  return side === 'keeper' ? 'warden' : 'keeper';
}

export function sideName(side) {
  return side === 'keeper' ? 'Keeper' : 'Warden';
}

export function roundLight(round) {
  return Math.min(8, 2 + round);
}

export function firstStriker(round) {
  return round % 2 === 1 ? 'keeper' : 'warden';
}

export function designOf(card) {
  return CARD_BY_ID[card.id];
}

export function affinityBonus(card, lane) {
  return LANES[lane]?.suit === designOf(card).suit ? 1 : 0;
}

export function effectivePower(card, lane) {
  return Math.max(0, (card.power ?? designOf(card).power) + affinityBonus(card, lane));
}

export function snapshot(game) {
  const { random, ...visible } = game;
  return structuredClone(visible);
}

function record(game, events, text, kind = 'note', details = {}) {
  if (text) game.log.push({ round: game.round, text });
  if (game.log.length > 40) game.log.shift();
  if (events) events.push({ kind, text, ...details, frame: snapshot(game) });
}

function makeSide(game, side) {
  const deck = CARD_POOL.map(function stampCard(design) {
    return { id: design.id, uid: `${side}-${design.id}` };
  });
  return {
    life: 24,
    deck: shuffle(deck, game.random),
    discard: [],
    hand: [],
    lanes: [[], [], []],
    light: 0,
    spark: 0,
    carried: 0,
    plays: 0,
    suitPlays: {},
  };
}

function igniteTurn(game, side) {
  const actor = game[side];
  actor.carried = actor.spark;
  actor.spark = 0;
  actor.light = roundLight(game.round) + actor.carried;
  actor.plays = 0;
  actor.suitPlays = {};
}

function bankLight(actor) {
  actor.spark = Math.min(SPARK_LIMIT, actor.light);
  actor.light = 0;
}

export function createGame(seed = 'qelvorn', relic = 'emberwick') {
  const game = {
    random: seededRng(seed),
    relic,
    round: 1,
    phase: 'keeper',
    result: null,
    log: [],
    banner: '',
    stats: { cards: 0, biggest: 0, resonances: 0 },
  };
  game.keeper = makeSide(game, 'keeper');
  game.warden = makeSide(game, 'warden');
  if (relic === 'emberwick') game.keeper.life += 3;
  if (relic === 'tideglass') game.keeper.spark = 1;
  for (let i = 0; i < 5; i += 1) {
    drawCard(game, 'keeper', null, true);
    drawCard(game, 'warden', null, true);
  }
  if (relic === 'tideglass') drawCard(game, 'keeper', null, true);
  igniteTurn(game, 'keeper');
  record(game, null, 'The shrine wakes. The Keeper strikes first this round.');
  return game;
}

export function drawCard(game, side, events = null, quiet = false) {
  const actor = game[side];
  if (!actor.deck.length && actor.discard.length) {
    actor.deck = shuffle(actor.discard, game.random);
    actor.discard = [];
    record(game, events, `${sideName(side)} reshuffles the discard.`);
  }
  const card = actor.deck.pop();
  if (!card) {
    record(game, events, `${sideName(side)} has no cards to draw.`);
    return null;
  }
  if (actor.hand.length >= HAND_LIMIT) {
    actor.discard.push(card);
    record(game, events, side === 'keeper'
      ? `Hand full: ${designOf(card).name} burns to discard.`
      : 'Warden hand full: a draw burns to discard.', 'burn', { side });
    return null;
  }
  actor.hand.push(card);
  if (!quiet) record(game, events, `${sideName(side)} draws a card.`, 'draw', { side });
  return card;
}

export function makeUnit(card, side, relic, kindled = false) {
  const design = designOf(card);
  const guardBonus = side === 'keeper' && relic === 'thornseal' && design.ability === 'Guard' ? 2 : 0;
  const health = design.health + guardBonus;
  return {
    id: card.id,
    uid: card.uid,
    power: design.power + (kindled && design.ability === 'Kindled' ? 2 : 0),
    health,
    maxHealth: health,
  };
}

export function frontDefender(units) {
  return units.find(function findGuard(unit) {
    return unit.health > 0 && designOf(unit).ability === 'Guard';
  }) ?? units.find(function findLiving(unit) {
    return unit.health > 0;
  });
}

export function strongestEnemy(game, side) {
  const enemy = otherSide(side);
  let strongest = null;
  for (const [lane, units] of game[enemy].lanes.entries()) {
    for (const unit of units) {
      if (unit.health <= 0) continue;
      const power = effectivePower(unit, lane);
      if (!strongest || power > strongest.power) strongest = { unit, lane, power };
    }
  }
  return strongest;
}

export function checkEnd(game, afterFinalClash = false) {
  if (game.result) return game.result;
  const keeper = game.keeper.life;
  const warden = game.warden.life;
  if (keeper <= 0) game.result = { won: false, reason: 'life' };
  else if (warden <= 0) game.result = { won: true, reason: 'life' };
  else if (afterFinalClash && game.round >= LAST_ROUND) {
    game.result = { won: keeper > warden, reason: keeper === warden ? 'tie' : 'limit' };
  }
  if (game.result) game.phase = 'over';
  return game.result;
}

function healLife(game, side, amount, events, label) {
  game[side].life += amount;
  record(game, events, `${label}: ${sideName(side)} heals ${amount} Life.`, 'heal', { side, amount });
  checkEnd(game);
}

function hitLife(game, side, amount, events, text) {
  game[side].life -= amount;
  record(game, events, text, 'life', { side, amount });
  checkEnd(game);
}

function strike(game, side, lane, unit, events) {
  const enemy = otherSide(side);
  const target = frontDefender(game[enemy].lanes[lane]);
  const name = designOf(unit).name;
  const damage = effectivePower(unit, lane);
  if (game.phase === 'clash' && side === 'keeper') {
    game.stats.biggest = Math.max(game.stats.biggest, damage);
  }
  if (damage === 0) {
    record(game, events, `${name} strikes for 0.`, 'miss', { side, lane, uid: unit.uid });
    return;
  }
  if (!target) {
    hitLife(game, enemy, damage, events, `${name} strikes ${sideName(enemy)} Life for ${damage}.`);
    return;
  }
  const overflow = Math.max(0, damage - target.health);
  target.health -= damage;
  const details = { side: enemy, lane, uid: target.uid, amount: damage };
  record(game, events, `${name} hits ${designOf(target).name} for ${damage}.`, 'hit', details);
  if (target.health > 0) return;
  const laneUnits = game[enemy].lanes[lane];
  laneUnits.splice(laneUnits.indexOf(target), 1);
  game[enemy].discard.push({ id: target.id, uid: target.uid });
  record(game, events, `${designOf(target).name} falls.`, 'death', details);
  if (overflow && designOf(unit).ability === 'Pierce') {
    hitLife(game, enemy, overflow, events, `${name} pierces for ${overflow} Life.`);
  }
}

export function resonance(game, side, suit, events) {
  if (game[side].suitPlays[suit] !== 2 || game.result) return false;
  if (side === 'keeper') game.stats.resonances += 1;
  const info = SUITS[suit];
  game.banner = `${info.icon} ${sideName(side)} · ${info.name} resonance: ${info.resonance}`;
  record(game, events, game.banner, 'resonance', { side, suit });
  if (suit === 'ember') {
    hitLife(game, otherSide(side), 1, events, `${sideName(side)}'s Ember resonance scorches 1 Life.`);
  } else if (suit === 'tide') {
    drawCard(game, side, events);
  } else if (suit === 'thorn') {
    healLife(game, side, 2, events, 'Thorn resonance');
  } else if (suit === 'star') {
    game[side].light += 1;
  }
  return true;
}

function applyOnPlay(game, side, lane, unit, events) {
  const design = designOf(unit);
  if (design.ability === 'Surge') {
    strike(game, side, lane, unit, events);
  } else if (design.ability === 'Mend') {
    healLife(game, side, 2, events, design.name);
  } else if (design.ability === 'Echo') {
    drawCard(game, side, events);
  } else if (design.ability === 'Hex') {
    const strongest = strongestEnemy(game, side);
    if (strongest) {
      strongest.unit.power -= 2;
      record(game, events, `${design.name} hexes ${designOf(strongest.unit).name}: −2 Power.`, 'hex', {
        side: otherSide(side), lane: strongest.lane, uid: strongest.unit.uid,
      });
    } else {
      record(game, events, `${design.name} finds no enemy to hex.`);
    }
  }
}

export function canPlay(game, side, uid, lane) {
  if (!game[side] || game.result || game.phase !== side) return 'Wait for your turn.';
  if (!Number.isInteger(lane) || !LANES[lane]) return 'Choose a lane.';
  const actor = game[side];
  const card = actor.hand.find(function matchCard(item) { return item.uid === uid; });
  if (!card) return 'Choose a card from your hand.';
  if (designOf(card).cost > actor.light) return 'Not enough Lanternlight for that card.';
  if (actor.lanes[lane].length >= LANE_LIMIT) return `${LANES[lane].name} is full on your side.`;
  return '';
}

export function playCard(game, side, uid, lane) {
  const error = canPlay(game, side, uid, lane);
  if (error) return { ok: false, error, events: [] };
  const events = [];
  const actor = game[side];
  const index = actor.hand.findIndex(function matchCard(card) { return card.uid === uid; });
  const [card] = actor.hand.splice(index, 1);
  const design = designOf(card);
  const kindled = actor.plays > 0 && design.ability === 'Kindled';
  const unit = makeUnit(card, side, game.relic, kindled);
  actor.light -= design.cost;
  actor.lanes[lane].push(unit);
  actor.plays += 1;
  actor.suitPlays[design.suit] = (actor.suitPlays[design.suit] ?? 0) + 1;
  if (side === 'keeper') game.stats.cards += 1;
  record(game, events, `${sideName(side)} plays ${design.name} in ${LANES[lane].name}${kindled ? ' (+2⚔)' : ''}.`, 'play', {
    side, lane, uid,
  });
  applyOnPlay(game, side, lane, unit, events);
  if (actor.suitPlays[design.suit] === 2) resonance(game, side, design.suit, events);
  checkEnd(game);
  return { ok: true, events };
}

export function beginWardenTurn(game) {
  if (game.phase !== 'keeper' || game.result) return [];
  const events = [];
  bankLight(game.keeper);
  igniteTurn(game, 'warden');
  game.phase = 'warden';
  record(game, events, `Warden lights ${game.warden.light} lanterns. Keeper banks ${game.keeper.spark} Spark.`, 'phase');
  return events;
}

export function resolveClash(game) {
  if (game.phase !== 'warden' || game.result) return [];
  const events = [];
  bankLight(game.warden);
  game.phase = 'clash';
  const first = firstStriker(game.round);
  const order = [first, otherSide(first)];
  record(game, events, `Clash begins. ${sideName(first)} strikes first.`, 'phase');
  for (const [lane, info] of LANES.entries()) {
    if (game.result) break;
    if (!game.keeper.lanes[lane].length && !game.warden.lanes[lane].length) continue;
    record(game, events, `${info.name} clashes.`, 'lane', { lane });
    for (const side of order) {
      for (const unit of [...game[side].lanes[lane]]) {
        if (game.result) break;
        if (unit.health > 0) strike(game, side, lane, unit, events);
      }
    }
  }
  if (game.result || checkEnd(game, true)) return events;
  drawCard(game, 'keeper', events);
  drawCard(game, 'warden', events);
  game.round += 1;
  igniteTurn(game, 'keeper');
  game.phase = 'keeper';
  record(game, events, `Round ${game.round}: ${sideName(firstStriker(game.round))} strikes first.`, 'round');
  return events;
}
