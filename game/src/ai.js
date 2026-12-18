// Scores each legal Warden placement and explains the most likely opening.
// The controller takes the top choice and asks again after every card resolves.
import { LANES } from './data.js';
import {
  affinityBonus, designOf, effectivePower, firstStriker, frontDefender,
  HAND_LIMIT, LANE_LIMIT, roundLight, strongestEnemy,
} from './engine.js';

function lanePower(side, lane) {
  return side.lanes[lane].reduce(function sumPower(total, unit) {
    return total + effectivePower(unit, lane);
  }, 0);
}

function scorePlacement(game, card, lane, light, previousPlays) {
  const design = designOf(card);
  const keeper = game.keeper;
  const warden = game.warden;
  const foes = keeper.lanes[lane];
  const allies = warden.lanes[lane];
  const defender = frontDefender(foes);
  const shield = frontDefender(allies);
  const enemyAttack = lanePower(keeper, lane);
  const friendlyAttack = lanePower(warden, lane);
  const wardenFirst = firstStriker(game.round) === 'warden';
  const power = design.power + affinityBonus(card, lane)
    + (previousPlays && design.ability === 'Kindled' ? 2 : 0);
  const blockNeed = Math.max(0, enemyAttack - (shield?.health ?? 0));
  const openDamage = !foes.length ? power : 0;
  let score = power * 1.13 + design.health * .63 - design.cost * .72;
  score += affinityBonus(card, lane) * .7;
  score += Math.min(blockNeed, design.health) * (warden.life <= 9 ? 1.5 : .84);
  score += openDamage * (keeper.life <= 8 ? 1.7 : .5);
  score -= allies.length * .55;
  if (!allies.length && foes.length) score += 1.35;
  if (defender && friendlyAttack < defender.health && friendlyAttack + power >= defender.health) {
    score += wardenFirst ? 1.8 : .9;
  }
  switch (design.ability) {
    case 'Guard':
      score += foes.length ? .5 + Math.min(blockNeed, design.health) * .42 : .08;
      break;
    case 'Surge':
      if (!defender) score += power * .64 + (power >= keeper.life ? 100 : 0);
      else score += Math.min(power, defender.health) * .48 + (power >= defender.health ? 2 : 0);
      break;
    case 'Pierce':
      if (defender) score += Math.max(0, power - defender.health) * .6;
      break;
    case 'Mend':
      score += warden.life < 9 ? 2.9 : 1.03;
      break;
    case 'Hex':
      score += Math.min(2, strongestEnemy(game, 'warden')?.power ?? 0) * 1.03;
      break;
    case 'Echo':
      score += warden.hand.length < 4 ? 2.3 : 1.25;
      break;
  }
  const count = previousPlays ? warden.suitPlays[design.suit] ?? 0 : 0;
  if (count === 1) {
    if (design.suit === 'ember' && keeper.life <= 1) score += 100;
    else score += design.suit === 'thorn' && warden.life <= 9 ? 3 : 1.5;
  }
  if (count === 0 && warden.hand.some(function hasCombo(other) {
    return other.uid !== card.uid && designOf(other).suit === design.suit
      && designOf(other).cost <= light - design.cost;
  })) score += .7;
  if (warden.hand.length >= HAND_LIMIT) score += .4;
  return score;
}

export function choosePlays(game, forecast = false) {
  if (game.result || (!forecast && game.phase !== 'warden')) return [];
  const actor = game.warden;
  const light = forecast ? roundLight(game.round) + actor.spark : actor.light;
  const previousPlays = forecast ? 0 : actor.plays;
  const candidates = [];
  for (const card of actor.hand) {
    if (designOf(card).cost > light) continue;
    for (const [lane, units] of actor.lanes.entries()) {
      if (units.length >= LANE_LIMIT) continue;
      candidates.push({ uid: card.uid, lane, score: scorePlacement(game, card, lane, light, previousPlays) });
    }
  }
  return candidates.sort(function compareScores(a, b) { return b.score - a.score; });
}

export function intent(game) {
  const best = choosePlays(game, true)[0];
  if (!best) return 'Bank light and hold position';
  const card = game.warden.hand.find(function findOpening(item) { return item.uid === best.uid; });
  const { ability } = designOf(card);
  const laneName = LANES[best.lane].name.replace(' Lane', ' lane');
  if (ability === 'Guard') return `Guard the ${laneName}`;
  if (ability === 'Mend' || ability === 'Echo') {
    const alsoUsesSupply = game.warden.hand.some(function findCompanion(item) {
      const expected = ability === 'Mend' ? 'Echo' : 'Mend';
      return designOf(item).ability === expected
        && designOf(item).cost + designOf(card).cost <= roundLight(game.round) + game.warden.spark;
    });
    if (alsoUsesSupply) return 'Mend and draw';
    if (ability === 'Mend') return 'Mend under cover';
    return 'Draw and reinforce';
  }
  return `Press the ${laneName}`;
}
