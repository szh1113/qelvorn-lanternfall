// ai.js — the Dusk Warden's brain. It scores every affordable play by
// lane pressure, defence and combo value, then commits greedily.
// The same scoring produces the telegraphed intent the player reads
// before their turn, so the Warden can be countered, not just endured.

import { LANES } from './data.js';
import { LANE_LIMIT, affinityBonus, effectivePower, lightForRound } from './engine.js';

function lanePower(units, lane) {
  return units.reduce((sum, unit) => sum + effectivePower(unit, lane), 0);
}

function scorePlacement(game, card, lane, light, planned) {
  const warden = game.warden;
  const keeper = game.keeper;
  if (card.cost > light) return -Infinity;
  const mine = warden.lanes[lane].length + planned.filter((p) => p.lane === lane).length;
  if (mine >= LANE_LIMIT) return -Infinity;
  let score = card.power * 2 + card.health;
  score += affinityBonus(card, lane) * 3;
  const enemyPower = lanePower(keeper.lanes[lane], lane);
  const myPower = lanePower(warden.lanes[lane], lane);
  // Defend a lane the Keeper is winning; press a lane left open.
  if (enemyPower > myPower) score += card.health * 1.6;
  if (keeper.lanes[lane].length === 0) score += card.power * 1.4;
  if (card.ability === 'Guard' && enemyPower >= 3) score += 5;
  if (card.ability === 'Pierce' && keeper.lanes[lane].length > 0) score += 2.5;
  if (card.ability === 'Surge') score += 2;
  if (card.ability === 'Hex' && enemyPower >= 4) score += 3.5;
  if (card.ability === 'Mend' && warden.life <= 14) score += 4;
  if (card.ability === 'Echo') score += 2.2;
  if (card.ability === 'Kindled' && planned.length > 0) score += 4;
  // Resonance: a second card of a suit already played this turn.
  const suitSeen = planned.some((p) => p.card.suit === card.suit)
    || (warden.suitsPlayed[card.suit] || 0) > 0;
  if (suitSeen && !warden.resonancesUsed[card.suit]) score += 3.2;
  // Spend light efficiently, but keep a cheap card for resonance.
  score -= Math.max(0, light - card.cost) * 0.12;
  return score;
}

// Returns the Warden's planned plays as [{uid, lane, card, score}]
// without mutating the game; the UI plays them one by one.
export function choosePlays(game, lightOverride) {
  const planned = [];
  let light = lightOverride ?? game.warden.light;
  const hand = game.warden.hand.slice();
  for (;;) {
    let best = null;
    for (const card of hand) {
      for (let lane = 0; lane < 3; lane += 1) {
        const score = scorePlacement(game, card, lane, light, planned);
        if (score > 0 && (!best || score > best.score)) {
          best = { uid: card.uid, lane, card, score };
        }
      }
    }
    if (!best) break;
    planned.push(best);
    light -= best.card.cost;
    const at = hand.findIndex((card) => card.uid === best.uid);
    hand.splice(at, 1);
  }
  return planned;
}

// One readable sentence about what the Warden most wants to do next,
// computed from its actual hand and the board.
export function intent(game) {
  if (game.intentOverride) return game.intentOverride;
  const forecast = lightForRound(game.round) + game.warden.spark;
  const planned = choosePlays(game, Math.max(game.warden.light, forecast));
  if (planned.length === 0) return 'Hold the dark and bank Spark';
  const first = planned[0];
  const laneName = LANES[first.lane].name;
  if (first.card.ability === 'Guard') return `Guard the ${laneName}`;
  if (first.card.ability === 'Mend') return 'Mend its wounds';
  if (first.card.ability === 'Hex') return 'Hex your strongest card';
  if (game.keeper.lanes[first.lane].length === 0) return `Press the open ${laneName}`;
  if (planned.length >= 3) return 'Flood the lanes with lanterns';
  return `Contest the ${laneName}`;
}
