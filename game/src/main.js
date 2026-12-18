// Renders the shrine and connects mouse, keyboard, audio, and replay events.
// Screenshot URLs build ordinary engine states and use the ordinary renderer.
import { KEYWORDS, LANES, RELICS, SUITS } from './data.js';
import {
  affinityBonus, beginWardenTurn, canPlay, checkEnd, createGame, designOf,
  effectivePower, firstStriker, HAND_LIMIT, LANE_LIMIT, LAST_ROUND, makeUnit,
  playCard, resolveClash, roundLight, sideName,
} from './engine.js';
import { choosePlays, intent } from './ai.js';
import { playSound, setMuted, unlockSound } from './sound.js';

const app = document.querySelector('#app');
const effects = document.querySelector('#effects');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? 'qelvorn';
const shot = params.get('shot');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ui = {
  game: null, frame: null, selected: null, hovered: null, lane: null,
  help: false, muted: false, playback: null, intent: '', message: '',
};

function sceneryMarkup() {
  return `<svg viewBox='0 0 1280 800' preserveAspectRatio='xMidYMid slice'>
    <defs>
      <linearGradient id='sky' x2='0' y2='1' gradientUnits='objectBoundingBox'>
        <stop stop-color='#141b38'/><stop offset='.7' stop-color='#233e58'/><stop offset='1' stop-color='#32605f'/>
      </linearGradient>
      <linearGradient id='water' x2='0' y2='1' gradientUnits='objectBoundingBox'>
        <stop stop-color='#2e6067'/><stop offset='.42' stop-color='#213d53'/><stop offset='1' stop-color='#111a33'/>
      </linearGradient>
      <radialGradient id='halo'><stop stop-color='#ffbd68' stop-opacity='.72'/><stop offset='1' stop-color='#ff9658' stop-opacity='0'/></radialGradient>
      <radialGradient id='moon'><stop stop-color='#e4f5f0'/><stop offset='1' stop-color='#94c2c9'/></radialGradient>
      <pattern id='wash' width='106' height='24' patternUnits='userSpaceOnUse'>
        <path d='M3 7H39m23 12h37' stroke='#92c1b6' stroke-opacity='.17' stroke-width='1.4'/>
      </pattern>
      <g id='shrine'>
        <path d='M-173 13Q-128 10-110-13L-34-29 0-55 34-29 110-13Q128 10 173 13L151 24H-151Z' fill='#111b31'/>
        <path d='M-154 19H154M-100 38H100M-90 100H90' fill='none' stroke='#729299' stroke-opacity='.27' stroke-width='3'/>
        <path d='M-104 25H104V40H-104ZM-91 40H-78V119H-91ZM78 40H91V119H78ZM-38 40H-29V117H-38ZM29 40H38V117H29ZM-116 114H116V124H-116Z' fill='#101c31'/>
        <path d='M-65 50H-53V85H-65ZM53 50H65V85H53Z' fill='#df9a54' opacity='.49'/>
        <path d='M0-57V-76m-7 14h14' stroke='#c5aa8f' stroke-width='2'/>
      </g>
      <g id='hanging-lantern'>
        <circle r='71' fill='url(#halo)'/>
        <path d='M0-120V-26' stroke='#a5836b' stroke-width='2'/>
        <path d='M-15-17-11-24H11L15-17 11 20H-11Z' fill='#ffd591' stroke='#774b3c' stroke-width='3'/>
        <path d='M-14-15H14M-10 15H10M-5-17-3 16M5-17 3 16' fill='none' stroke='#b87544' stroke-width='1.5'/>
        <path d='M0 20V35m-3 3 3-4 3 4-3 5Z' stroke='#f3af71' fill='#f3af71'/>
        <path d='M-9 126H8m-21 9h26m-10 7h12' opacity='.36' stroke='#ffc881' stroke-width='2'/>
      </g>
    </defs>
    <path fill='url(#sky)' d='M0 0h1280v800H0z'/>
    <circle cx='937' cy='185' r='92' fill='#8dbec0' opacity='.10'/>
    <circle cx='937' cy='185' r='75' fill='url(#moon)' opacity='.86'/>
    <path d='M0 344 117 257 201 300 331 214 434 305 576 250 738 320 875 239 969 292 1095 226 1280 328V510H0Z' fill='#23374c'/>
    <path d='M0 367 164 307 253 349 380 305 513 367 662 301 775 346 902 301 1072 357 1195 302 1280 327V553H0Z' fill='#1c3447'/>
    <path fill='url(#water)' d='M0 478H1280V800H0Z'/>
    <path fill='url(#wash)' d='M0 490H1280V800H0Z'/>
    <path d='M0 468q160 14 320 0t320 0 320 0 320 0v14H0z' fill='#9dc9bd' opacity='.15'/>
    <g opacity='.52'><use href='#shrine' transform='translate(935 352) scale(.93)'/><use href='#shrine' transform='translate(370 390) scale(.61)'/></g>
    <use href='#shrine' transform='translate(63 414) scale(1.26)'/>
    <use href='#shrine' transform='translate(1193 399) scale(1.24)'/>
    <path d='M0 0H210L135 39H0ZM1280 0h-204l59 36h145Z' fill='#121a2c'/>
    <path d='M0 538q87-29 164-12l-20 16H0Zm1280-7q-75-19-137-4l28 13h109Z' fill='#11253a'/>
    <path d='M0 743q130-61 308-51-82 44-115 108H0Zm1280-1q-127-62-303-47 101 65 109 105h194Z' fill='#10192e'/>
    <g fill='#ddeddd' opacity='.67'>
      <circle cx='164' cy='120' r='2'/><circle cx='274' cy='177' r='1.6'/><circle cx='380' cy='96' r='1.3'/>
      <circle cx='477' cy='162' r='1.7'/><circle cx='658' cy='99' r='1.3'/><circle cx='777' cy='147' r='2'/>
      <circle cx='1044' cy='98' r='2'/><circle cx='1169' cy='201' r='1.6'/><circle cx='1103' cy='286' r='1.6'/>
    </g>
    <path d='M74 681q110-14 164 0m-77 19h106m589-103h102m-36 17h135m81 62h82M414 552h165m89 82h133' fill='none' stroke='#96c6bd' stroke-opacity='.38' stroke-width='2'/>
    <use href='#hanging-lantern' transform='translate(96 180) scale(1.35)'/>
    <use href='#hanging-lantern' transform='translate(177 274) scale(.82)'/>
    <use href='#hanging-lantern' transform='translate(1180 162) scale(1.41)'/>
    <use href='#hanging-lantern' transform='translate(1093 274) scale(.72)'/>
    <use href='#hanging-lantern' transform='translate(283 499) scale(.72)'/>
    <use href='#hanging-lantern' transform='translate(1011 513) scale(.63)'/>
  </svg>`;
}

function keyMarkup(key) {
  return `<kbd class='key'>${key}</kbd>`;
}

function utilityMarkup() {
  return `<div class='utility'>
    <button class='button' data-action='mute' aria-pressed='${ui.muted}' title='Mute (M)'>${ui.muted ? 'Muted' : 'Sound'}</button>
    <button class='button' data-action='help' aria-label='Help' title='Help (H)'>? ${keyMarkup('H')}</button>
  </div>`;
}

function titleMarkup() {
  return `<section class='entrance' aria-labelledby='title'>
    <div class='entrance-top'><p class='eyebrow'>The rites of the flooded shrine</p>${utilityMarkup()}</div>
    <div class='hero'>
      <div class='hero-mark' aria-hidden='true'><span>✦</span></div>
      <h1 id='title'><span>Qelvorn</span><span>Lanternfall</span></h1>
      <p class='hero-intro'>Play lantern cards into three flooded lanes and break the Dusk Warden before the tenth clash.</p>
      <section class='relic-picker' aria-labelledby='relic-heading'>
        <h2 class='relic-heading eyebrow' id='relic-heading'>Choose a Lantern Relic to begin</h2>
        <div class='relic-grid'>${RELICS.map(relicMarkup).join('')}</div>
      </section>
    </div>
    <div class='entrance-footer'><span>Keeper against Warden</span><span>Three lanes · Ten rounds</span></div>
  </section>`;
}

function relicMarkup(relic) {
  return `<button class='relic suit-${relic.suit}' data-action='relic' data-relic='${relic.id}'>
    <span class='relic-sigil' aria-hidden='true'>${SUITS[relic.suit].icon}</span>
    <span class='relic-name'>${relic.name}</span><span class='relic-text'>${relic.text}</span>${keyMarkup(relic.key)}
  </button>`;
}

const MOTIFS = {
  ember: `<path d='M70 7 99 58H41Z' fill='currentColor' opacity='.26'/><path d='M70 7 99 58H41ZM52 49l18-30 18 30z' fill='none' stroke='currentColor' stroke-width='2'/><path d='M72 23q-16 14-11 21 3 6 9 6 12-1 10-11-1-4-5-8l-3 8z' fill='#fff0b9'/>`,
  tide: `<circle cx='70' cy='33' r='24' fill='currentColor' fill-opacity='.2' stroke='currentColor' stroke-width='2'/><path d='M47 35q11-10 23 0t23 0M50 44q10-8 20 0t20 0' fill='none' stroke='currentColor' stroke-width='3'/><circle cx='70' cy='23' r='5' fill='#e0fbfc'/>`,
  thorn: `<path d='M70 5 94 33 70 61 46 33Z' fill='currentColor' fill-opacity='.21' stroke='currentColor' stroke-width='2'/><path d='M80 17Q55 21 60 39q13 9 20-22Z' fill='#dcf5af'/><path d='M62 48 72 28' stroke='currentColor' stroke-width='2'/>`,
  star: `<circle cx='70' cy='33' r='24' fill='none' stroke='currentColor' stroke-width='1' stroke-dasharray='2 4'/><path d='m70 7 6 16 18 1-14 12 5 17-15-10-15 10 5-17-14-12 18-1Z' fill='currentColor' fill-opacity='.55' stroke='currentColor' stroke-width='1.6'/><path d='m70 18 4 11 11 4-11 3-4 11-4-11-11-3 11-4Z' fill='#fff0fa'/>`,
};

function artMarkup(design) {
  const step = design.motif * 3;
  return `<span class='art'><svg viewBox='0 0 140 66' aria-hidden='true' preserveAspectRatio='xMidYMid meet'>
    <path d='M4 18V4h14m104 0h14v14M4 48v14h14m104 0h14V48M12 33h23m70 0h23' fill='none' stroke='currentColor' stroke-opacity='.35'/>
    <path d='M13 ${14 + step}l4-5 4 5-4 5ZM119 ${52 - step}l4-5 4 5-4 5Z' fill='currentColor' opacity='.77'/>
    <path d='M26 54l${step + 6}-7m${70 - step} 7 11-7M26 12l12 7m62-7 12 7' fill='none' stroke='currentColor' opacity='.46'/>
    ${MOTIFS[design.suit]}
  </svg></span>`;
}

function cardFaceMarkup(card, lane, index = null) {
  const design = designOf(card);
  const suit = SUITS[design.suit];
  const keyword = KEYWORDS[design.ability];
  const onBoard = lane !== null;
  const power = onBoard ? effectivePower(card, lane) : Math.max(0, card.power ?? design.power);
  const hp = card.health ?? design.health;
  const displayHp = onBoard ? Math.max(0, hp) : hp;
  return `<span class='card-header'>
      <span class='cost' aria-label='Cost ${design.cost}'>${design.cost}</span>
      <span class='card-title'><strong class='card-name'>${design.name}</strong><span class='card-suit'>${suit.icon} ${suit.name}</span></span>
    </span>
    ${artMarkup(design)}
    <span class='ability'><b>${design.ability}</b><small>${keyword.short}</small></span>
    <span class='stats'>
      <span aria-label='${power} Power'><span class='stat-icon' aria-hidden='true'>⚔</span>${power}</span>
      <span class='health ${hp < card.maxHealth ? 'damaged-health' : ''}' aria-label='${displayHp} Health'><span class='stat-icon' aria-hidden='true'>♥</span>${displayHp}</span>
      ${onBoard && affinityBonus(card, lane) ? `<span class='affinity' title='Lane affinity: +1 Power'>+1</span>` : ''}
    </span>
    ${index === null ? '' : keyMarkup(index + 1)}`;
}

function pileMarkup(actor) {
  return `<div class='pile-data'><span>Deck <b>${actor.deck.length}</b></span><span>Discard <b>${actor.discard.length}</b></span></div>`;
}

function lifeMarkup(side, actor) {
  return `<div class='life-tile' data-life='${side}' aria-label='${sideName(side)} Life ${Math.max(0, actor.life)}'>
    <span aria-hidden='true'>♥</span><b>${Math.max(0, actor.life)}</b>
  </div>`;
}

function wardenMarkup(game) {
  const actor = game.warden;
  const backs = actor.hand.map(function makeBack() { return `<span class='card-back'>✦</span>`; }).join('');
  return `<section class='side-strip warden-strip' aria-label='Warden scoreboard'>
    <div class='identity'><p class='eyebrow'>Opponent</p><h2>Dusk Warden</h2></div>
    ${lifeMarkup('warden', actor)}${pileMarkup(actor)}
    <div class='enemy-hand'><div class='back-fan' aria-hidden='true'>${backs}</div>
      <span class='hand-count'><b>${actor.hand.length}</b> in hand</span></div>
  </section>`;
}

function lightMarkup(game) {
  const actor = game.keeper;
  const base = roundLight(game.round);
  const capacity = Math.max(base + actor.carried, actor.light);
  const orbs = Array.from({ length: capacity }, function makeOrb(_, index) {
    return `<span class='orb${index < actor.light ? ' lit' : ''}${index >= base ? ' extra' : ''}'></span>`;
  }).join('');
  return `<div class='light-meter' aria-label='Lanternlight ${actor.light}, Spark bank ${actor.spark} of 3'>
    <span class='light-total'>LIGHT <b>${actor.light}</b></span><span class='orbs' aria-hidden='true'>${orbs}</span>
    <span class='spark-readout'>✦ Spark <b>${actor.spark}/3</b> banked${actor.carried ? ` · +${actor.carried} carried` : ''}</span>
  </div>`;
}

function keeperMarkup(game) {
  const relic = RELICS.find(function findRelic(item) { return item.id === game.relic; });
  const cards = game.keeper.hand.map(function renderHandCard(card, index) {
    const design = designOf(card);
    const unaffordable = design.cost > game.keeper.light;
    const playable = !ui.playback && game.phase === 'keeper' && !unaffordable
      && game.keeper.lanes.some(function hasRoom(units) { return units.length < LANE_LIMIT; });
    const selected = ui.selected === card.uid;
    return `<button class='card hand-card suit-${design.suit}${playable ? ' playable' : ''}${unaffordable ? ' unaffordable' : ''}${selected ? ' selected' : ''}'
      data-action='select' data-card='${card.uid}' aria-pressed='${selected}' aria-label='${index + 1}. ${design.name}, ${design.cost} Light, ${design.ability}'>
      ${cardFaceMarkup(card, null, index)}</button>`;
  }).join('');
  return `<section class='player-area' aria-label='Your hand and scoreboard'>
    <div class='side-strip player-strip'>
      <div class='identity'><p class='eyebrow'>You · ${relic?.name ?? 'Keeper'}</p><h2>Lanternkeeper</h2></div>
      ${lifeMarkup('keeper', game.keeper)}${pileMarkup(game.keeper)}${lightMarkup(game)}
    </div>
    <div class='hand' aria-label='Your hand: ${game.keeper.hand.length} of ${HAND_LIMIT}'>${cards || `<p class='hand-empty'>Your hand is empty.</p>`}</div>
  </section>`;
}

function unitRowMarkup(game, side, lane) {
  const units = game[side].lanes[lane];
  const cards = units.map(function renderUnit(unit) {
    const design = designOf(unit);
    return `<div class='card unit suit-${design.suit}${unit.health <= 0 ? ' is-falling' : ''}' data-card='${unit.uid}'>${cardFaceMarkup(unit, lane)}</div>`;
  }).join('');
  const empty = `<span class='empty-berth' aria-hidden='true'>${SUITS[LANES[lane].suit].icon}</span>`;
  return `<div class='lane-units' data-row='${side}-${lane}' aria-label='${sideName(side)}: ${units.length} of ${LANE_LIMIT} slots occupied'>
    ${cards || empty.repeat(LANE_LIMIT)}
  </div>`;
}

function laneMarkup(info, lane) {
  const game = ui.frame ?? ui.game;
  const suit = SUITS[info.suit];
  const accepts = !ui.playback && ui.selected && !canPlay(game, 'keeper', ui.selected, lane);
  return `<section class='lane suit-${info.suit}${accepts ? ' accepts' : ''}' data-lane='${lane}'>
    <button class='lane-head' type='button' aria-label='Play to ${info.name} (${info.key}); ${suit.name} affinity gives +1 Power'>
      <b><span class='lane-shape' aria-hidden='true'>${suit.icon}</span>${info.name}</b>
      <span class='lane-affinity'>Affinity +1</span>${keyMarkup(info.key)}
    </button>
    ${unitRowMarkup(game, 'warden', lane)}
    <div class='flood-mark'><span>Warden</span><span aria-hidden='true'>${suit.icon}</span><span>Keeper</span></div>
    ${unitRowMarkup(game, 'keeper', lane)}
  </section>`;
}

function actionsMarkup(game) {
  const working = Boolean(ui.playback);
  const selected = game.keeper.hand.find(function findSelected(card) { return card.uid === ui.selected; });
  const prompt = ui.message || (working ? 'Resolving the Warden and clash…' : selected
    ? `${designOf(selected).name} selected · choose Q / W / E`
    : 'Select a card · 1–7  /  Place · Q W E');
  return `<div class='actions'><p id='action-message' aria-live='polite'>${prompt}</p>
    <button class='button primary' data-action='${working ? 'skip' : 'end'}' ${game.result && !working ? 'disabled' : ''}>
      ${working ? 'Skip' : 'End Turn'} ${keyMarkup('Space')}
    </button></div>`;
}

function duelMarkup(game) {
  const recent = game.log.slice(-6).reverse();
  return `<section class='duel' aria-label='Qelvorn duel'>
    <header class='duel-top'>
      <h1 class='brand'><span aria-hidden='true'>✦</span>Qelvorn Lanternfall</h1>
      <div class='round-block'><p class='eyebrow'>Round</p><strong class='round-number'>${game.round}<small> / ${LAST_ROUND}</small></strong>
        <span class='round-first'>⚔ ${sideName(firstStriker(game.round))} strikes first</span></div>
      ${utilityMarkup()}
    </header>
    <div class='workspace'>
      <div class='table'>${wardenMarkup(game)}
        <section class='lanes' aria-label='The three shrine lanes'>${LANES.map(laneMarkup).join('')}</section>
        ${keeperMarkup(game)}
      </div>
      <aside class='rail' aria-label='Duel details'>
        <section class='rail-panel intent'><p class='eyebrow'>Warden intent</p><strong>${ui.intent}</strong></section>
        <section id='preview' class='rail-panel preview' aria-label='Card preview'></section>
        <section class='rail-panel log' aria-label='Battle log'><h2 class='eyebrow'>Battle log · latest first</h2>
          <p class='notice'>${game.banner || '✧ Play two of one suit to resonate.'}</p>
          <ol>${recent.map(function logLine(entry) { return `<li><b>R${entry.round}</b> ${entry.text}</li>`; }).join('')}</ol>
        </section>${actionsMarkup(game)}
      </aside>
    </div>
  </section>`;
}

function resultMarkup(game) {
  const { won, reason } = game.result;
  let line = won ? 'The Warden falls, and light returns to the flooded shrine.' : 'The last light slips beneath the water.';
  if (reason === 'limit') line = `Ten clashes end at ${game.keeper.life} Life to ${game.warden.life}. ${won ? 'Your light endures.' : 'The Warden outlasts you.'}`;
  if (reason === 'tie') line = `Both finish at ${game.keeper.life} Life. The lanterns gutter out.`;
  const stats = [[game.round, 'Rounds'], [game.stats.cards, 'Cards played'], [game.stats.biggest, 'Biggest clash hit'], [game.stats.resonances, 'Resonances']];
  return `<div class='veil'><section class='modal result${won ? '' : ' is-loss'}' role='dialog' aria-modal='true' aria-labelledby='result-heading'>
    <span class='result-icon' aria-hidden='true'>${won ? '✦' : '◈'}</span><p class='eyebrow'>${won ? 'Victory' : 'Defeat'} · Lanternkeeper record</p>
    <h2 id='result-heading'>${won ? 'THE LANTERNS HOLD' : 'THE DUSK TAKES THE SHRINE'}</h2><p>${line}</p>
    <div class='result-stats'>${stats.map(function showStat(stat) { return `<div class='result-stat'><b>${stat[0]}</b><span>${stat[1]}</span></div>`; }).join('')}</div>
    <button class='button primary' data-action='rematch'>Rematch ${keyMarkup('R')}</button>
  </section></div>`;
}

function helpMarkup() {
  return `<div class='veil' data-help-veil><section class='modal help-modal' role='dialog' aria-modal='true' aria-labelledby='help-title'>
    <button class='button close' data-action='help'>Close ${keyMarkup('Esc')}</button><p class='eyebrow'>Lanternkeeper guide</p>
    <h2 id='help-title'>At the flooded shrine</h2>
    <div class='help-grid'>
      <div><h3>Controls</h3><ul>
        <li><b>A / B / C:</b> choose a relic. Enter picks Emberwick.</li>
        <li><b>1–7:</b> select a card. <b>Q / W / E:</b> play left, middle, right. You can click instead.</li>
        <li><b>Esc / right-click:</b> deselect. <b>Esc:</b> close help.</li>
        <li><b>Space:</b> end turn or skip playback. <b>H / ?:</b> help. <b>M:</b> mute.</li>
        <li><b>Enter / R:</b> rematch after a duel.</li>
      </ul></div>
      <div><h3>Keywords</h3><ul>${Object.entries(KEYWORDS).map(function showKeyword([name, info]) {
        return `<li><b>${name}:</b> ${info.full}</li>`;
      }).join('')}</ul></div>
      <div class='wide'><h3>Light and clash</h3>
        <p>Start at 3 Light and gain 1 each round, up to 8. Bank up to 3 unspent as Spark for your next turn. Each lane holds three of your cards. A matching suit gets +1 Power there. After both turns, lanes clash left to right. The first side alternates each round; cards strike in play order. If both survive the tenth clash, higher Life wins. Ties are defeats.</p>
      </div>
      <div class='wide'><h3>Suit resonance</h3><p>Play a second card of the same suit in a turn to trigger its bonus. Each suit can trigger once per turn.</p>
        <div class='resonance-guide'>${Object.entries(SUITS).map(function showSuit([id, info]) {
          return `<span class='suit-${id}'><b>${info.icon} ${info.name}</b> · ${info.resonance}</span>`;
        }).join('')}</div>
      </div>
    </div></section></div>`;
}

function findCard(game, uid) {
  if (!uid) return null;
  const inHand = game.keeper.hand.find(function matchHand(card) { return card.uid === uid; });
  if (inHand) return { card: inHand, lane: null, side: 'keeper' };
  for (const side of ['keeper', 'warden']) {
    for (const [lane, units] of game[side].lanes.entries()) {
      const card = units.find(function matchUnit(unit) { return unit.uid === uid; });
      if (card) return { card, lane, side };
    }
  }
  return null;
}

function paintPreview() {
  const target = document.querySelector('#preview');
  if (!target) return;
  const game = ui.frame ?? ui.game;
  const item = findCard(game, ui.hovered) ?? findCard(game, ui.selected);
  const heading = `<h2 class='eyebrow'>${item && item.card.uid === ui.selected ? 'Selected card' : 'Card preview'}</h2>`;
  if (!item) {
    target.innerHTML = `${heading}<div class='preview-empty'><b aria-hidden='true'>✧</b><span>Hover or focus a card<br>to read its power and affinity.</span></div>`;
    return;
  }
  const { card, lane, side } = item;
  const design = designOf(card);
  const demonstrated = lane === null ? makeUnit(card, side, game.relic, game[side].plays > 0) : card;
  const laneChips = LANES.map(function showAffinity(info, index) {
    const matched = affinityBonus(card, index);
    const considered = index === (lane ?? ui.lane);
    const suit = SUITS[info.suit];
    return `<span class='affinity-chip suit-${info.suit}${matched ? ' matched' : ''}${considered ? ' considered' : ''}'
      title='${info.name}: ${effectivePower(demonstrated, index)} Power'>${suit.icon} ${suit.name} ${effectivePower(demonstrated, index)}⚔${matched ? ' +1' : ''}</span>`;
  }).join('');
  const bonusNotes = [];
  if (lane === null && demonstrated.maxHealth > design.health) bonusNotes.push('Thornseal: +2 Health.');
  if (lane === null && demonstrated.power > design.power) bonusNotes.push('Kindled is ready.');
  target.innerHTML = `${heading}<div class='preview-content'>
    <div class='card preview-card suit-${design.suit}'>${cardFaceMarkup(demonstrated, lane)}</div>
    <p class='preview-copy'>${KEYWORDS[design.ability].full}${bonusNotes.length ? ` ${bonusNotes.join(' ')}` : ''}</p>
    <div class='affinity-row' aria-label='Power in each lane'>${laneChips}</div>
  </div>`;
}

function render() {
  const game = ui.frame ?? ui.game;
  const showResult = Boolean(game?.result && !ui.playback && !ui.help);
  app.innerHTML = (game ? duelMarkup(game) : titleMarkup())
    + (showResult ? resultMarkup(game) : '') + (ui.help ? helpMarkup() : '');
  if (showResult || ui.help) app.firstElementChild.inert = true;
  if (ui.help) app.querySelector('.close')?.focus({ preventScroll: true });
  paintPreview();
}

function focusAction(action) {
  app.querySelector(`[data-action='${action}']`)?.focus({ preventScroll: true });
}

function setMessage(message) {
  ui.message = message;
  const output = document.querySelector('#action-message');
  if (output) output.textContent = message;
}

function startDuel(relic) {
  if (!RELICS.some(function matches(item) { return item.id === relic; })) return;
  ui.game = createGame(seed, relic);
  ui.frame = null;
  ui.help = false;
  ui.selected = null;
  ui.hovered = null;
  ui.lane = null;
  ui.message = '';
  ui.intent = intent(ui.game);
  effects.replaceChildren();
  render();
}

function selectCard(index) {
  if (!ui.game || ui.game.phase !== 'keeper' || ui.playback || ui.help) return;
  const card = ui.game.keeper.hand[index];
  if (!card) return;
  ui.selected = ui.selected === card.uid ? null : card.uid;
  ui.hovered = null;
  ui.message = '';
  render();
}

function deselect() {
  if (!ui.selected) return;
  ui.selected = null;
  ui.hovered = null;
  ui.lane = null;
  ui.message = '';
  render();
}

function sendCardToLane(lane) {
  if (!ui.game || ui.game.phase !== 'keeper' || ui.playback || ui.help) return;
  if (!ui.selected) {
    setMessage('Select a card from your hand first.');
    return;
  }
  ui.lane = lane;
  const outcome = playCard(ui.game, 'keeper', ui.selected, lane);
  if (!outcome.ok) {
    setMessage(outcome.error);
    paintPreview();
    return;
  }
  ui.selected = null;
  ui.hovered = null;
  ui.message = '';
  render();
  outcome.events.forEach(showEventEffect);
  if (ui.game.result) finishDuel();
}

function eventAnchor(event) {
  if (event.uid) {
    const unit = app.querySelector(`[data-card='${event.uid}']`);
    if (unit) return unit;
  }
  if (event.lane !== undefined && event.side) return app.querySelector(`[data-row='${event.side}-${event.lane}']`);
  if (event.lane !== undefined) return app.querySelector(`[data-lane='${event.lane}']`);
  if (event.side) return app.querySelector(`[data-life='${event.side}']`);
  return null;
}

function createFloat(rect, text, extraClass, offset = 0) {
  const float = document.createElement('span');
  float.className = `float ${extraClass}`;
  float.textContent = text;
  float.style.left = `${rect.left + rect.width / 2}px`;
  float.style.top = `${rect.top + rect.height / 2 + offset}px`;
  effects.append(float);
  setTimeout(function removeFloat() { float.remove(); }, 620);
}

function createImpact(rect) {
  const ring = document.createElement('span');
  ring.className = 'impact-ring';
  Object.assign(ring.style, {
    left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
  });
  effects.append(ring);
  setTimeout(function removeImpact() { ring.remove(); }, 260);
}

function showEventEffect(event) {
  if (shot) return;
  playSound(event.kind);
  if (reducedMotion.matches) return;
  const rect = eventAnchor(event)?.getBoundingClientRect();
  if (!rect) return;
  if (event.kind === 'hit' || event.kind === 'life') {
    createImpact(rect);
    createFloat(rect, `−${event.amount}`, 'damage');
  } else if (event.kind === 'heal') {
    createFloat(rect, `+${event.amount} Life`, 'blessing');
  } else if (event.kind === 'death') {
    createFloat(rect, '✧ ✦ ✧', 'burst', 20);
  } else if (event.kind === 'resonance') {
    createFloat(rect, `${SUITS[event.suit].icon} ${SUITS[event.suit].name} resonance!`, 'blessing', 27);
  } else if (event.kind === 'hex') {
    createFloat(rect, '−2 ⚔', 'damage');
  } else if (event.kind === 'play' || event.kind === 'lane') {
    createImpact(rect);
  }
}

function waitForFrame(playback, duration) {
  return new Promise(function scheduleFrame(resolve) {
    const timer = setTimeout(function releaseFrame() {
      playback.wake = null;
      resolve();
    }, duration);
    playback.wake = function interruptFrame() {
      clearTimeout(timer);
      playback.wake = null;
      resolve();
    };
  });
}

function skipPlayback() {
  if (!ui.playback) return;
  ui.playback.skip = true;
  ui.playback.wake?.();
  effects.replaceChildren();
}

async function animateTurn() {
  const game = ui.game;
  if (!game || ui.playback || game.phase !== 'keeper' || ui.help) return;
  ui.selected = null;
  ui.hovered = null;
  ui.lane = null;
  ui.message = '';
  const playback = { skip: Boolean(shot), wake: null };
  ui.playback = playback;
  const events = beginWardenTurn(game);
  while (game.phase === 'warden') {
    const choice = choosePlays(game)[0];
    if (!choice) break;
    const outcome = playCard(game, 'warden', choice.uid, choice.lane);
    if (!outcome.ok) break;
    events.push(...outcome.events);
  }
  events.push(...resolveClash(game));
  const delay = Math.min(reducedMotion.matches ? 28 : 145, 2950 / Math.max(1, events.length));
  for (const event of events) {
    if (playback.skip) break;
    ui.frame = event.frame;
    const focusWasOnSkip = document.activeElement?.dataset.action === 'skip';
    render();
    if (focusWasOnSkip && !ui.help) focusAction('skip');
    showEventEffect(event);
    await waitForFrame(playback, delay);
  }
  ui.frame = null;
  ui.playback = null;
  ui.hovered = null;
  if (!game.result) ui.intent = intent(game);
  render();
  if (game.result) finishDuel();
}

function finishDuel() {
  if (!shot) playSound(ui.game.result.won ? 'win' : 'lose');
  if (!ui.help) focusAction('rematch');
}

function toggleHelp() {
  ui.help = !ui.help;
  ui.hovered = null;
  render();
  if (!ui.help) focusAction(ui.game?.result && !ui.playback ? 'rematch' : 'help');
}

function toggleMute() {
  ui.muted = setMuted(!ui.muted);
  if (!ui.muted) unlockSound();
  const button = app.querySelector(`[data-action='mute']`);
  if (button) {
    button.textContent = ui.muted ? 'Muted' : 'Sound';
    button.setAttribute('aria-pressed', String(ui.muted));
  }
}

function handleClick(event) {
  unlockSound();
  const action = event.target.closest('[data-action]');
  if (action?.dataset.action === 'help' || event.target.matches('[data-help-veil]')) {
    toggleHelp();
    return;
  }
  if (ui.help) return;
  switch (action?.dataset.action) {
    case 'mute': toggleMute(); return;
    case 'relic': startDuel(action.dataset.relic); return;
    case 'rematch': startDuel(ui.game.relic); return;
    case 'end': void animateTurn(); return;
    case 'skip': skipPlayback(); return;
    case 'select': {
      const index = ui.game.keeper.hand.findIndex(function matchClicked(card) { return card.uid === action.dataset.card; });
      selectCard(index);
      return;
    }
  }
  const lane = event.target.closest('[data-lane]');
  if (lane) sendCardToLane(Number(lane.dataset.lane));
}

function handleKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  const key = event.key.toLowerCase();
  const focusedButton = document.activeElement?.matches('button');
  if (key === 'enter' && focusedButton) return;
  unlockSound();
  if (key === 'h' || key === '?') {
    event.preventDefault();
    toggleHelp();
    return;
  }
  if (key === 'm') { toggleMute(); return; }
  if (key === 'escape') {
    if (ui.help) toggleHelp();
    else deselect();
    return;
  }
  if (ui.help) return;
  if (!ui.game) {
    const relic = RELICS.find(function matchKey(item) { return item.key.toLowerCase() === key; });
    if (relic || key === 'enter') startDuel(relic?.id ?? RELICS[0].id);
    return;
  }
  if (key === ' ') {
    if (ui.game.result && !ui.playback) return;
    event.preventDefault();
    if (ui.playback) skipPlayback();
    else void animateTurn();
    return;
  }
  if (ui.playback) return;
  if (ui.game.result) {
    if (key === 'enter' || key === 'r') startDuel(ui.game.relic);
    return;
  }
  if ('1234567'.includes(key) && key.length === 1) selectCard(Number(key) - 1);
  else {
    const lane = LANES.findIndex(function matchLane(info) { return info.key.toLowerCase() === key; });
    if (lane >= 0) sendCardToLane(lane);
  }
}

function handleContextMenu(event) {
  if (!ui.selected || ui.help) return;
  event.preventDefault();
  deselect();
}

function previewAt(element) {
  if (!(element instanceof Element)) return { uid: null, lane: null };
  const card = element.closest('[data-card]');
  const lane = element.closest('[data-lane]');
  return { uid: card?.dataset.card ?? null, lane: lane ? Number(lane.dataset.lane) : null };
}

function changePreview(element) {
  if (!ui.game || ui.help || ui.playback) return;
  const next = previewAt(element);
  if (ui.hovered === next.uid && ui.lane === next.lane) return;
  ui.hovered = next.uid;
  ui.lane = next.lane;
  paintPreview();
}

function handlePreviewEnter(event) { changePreview(event.target); }
function handlePreviewExit(event) { changePreview(event.relatedTarget); }

function stockTableauSide(game, side, handIds, laneIds) {
  const actor = game[side];
  const stock = [...actor.deck, ...actor.hand];
  function take(id) {
    const index = stock.findIndex(function matchDesign(card) { return card.id === id; });
    return stock.splice(index, 1)[0];
  }
  actor.hand = handIds.map(take);
  actor.lanes = laneIds.map(function buildLane(ids) {
    return ids.map(function makeTableauUnit(id) { return makeUnit(take(id), side, game.relic, id === 'ivy'); });
  });
  actor.discard = stock.splice(0, 4);
  actor.deck = stock;
}

function buildTableau(kind) {
  const game = createGame(seed, 'thornseal');
  stockTableauSide(game, 'keeper', ['flare', 'moth', 'briar', 'nova', 'ash'], [['wick', 'char'], ['ford'], ['root']]);
  stockTableauSide(game, 'warden', ['furnace', 'gull', 'mote', 'fern', 'holt'], [['flint'], ['silt', 'rill'], ['ivy']]);
  game.round = 4;
  game.keeper.life = 17;
  game.warden.life = 15;
  game.keeper.light = 5;
  game.keeper.carried = 1;
  game.keeper.plays = 1;
  game.keeper.suitPlays = { ember: 1 };
  game.warden.spark = 1;
  game.warden.lanes[1][0].health -= 1;
  game.keeper.lanes[2][0].health -= 2;
  game.stats = { cards: 8, biggest: 5, resonances: 2 };
  game.banner = '◆ Keeper · Thorn resonance: heal 2 Life';
  game.log = [
    { round: 3, text: 'Keeper plays Root Sexton in Thorn Lane.' },
    { round: 3, text: game.banner },
    { round: 3, text: 'Ivy Oracle hits Root Sexton for 2.' },
    { round: 3, text: 'Char Rook pierces for 2 Life.' },
    { round: 4, text: 'Round 4: Warden strikes first.' },
    { round: 4, text: 'Keeper plays Wick Imp in Ember Lane.' },
  ];
  ui.game = game;
  ui.intent = intent(game);
  ui.selected = game.keeper.hand[0].uid;
  ui.lane = 0;
  if (kind === 'victory' || kind === 'defeat') {
    const won = kind === 'victory';
    game.round = won ? 8 : 9;
    game.keeper.life = won ? 12 : 0;
    game.warden.life = won ? 0 : 11;
    game.stats = { cards: won ? 19 : 17, biggest: won ? 7 : 6, resonances: won ? 5 : 4 };
    game.log.push({ round: game.round, text: won ? 'Ashwake breaks the final dusk ward.' : 'The Warden extinguishes the last lantern.' });
    checkEnd(game);
  }
}

function boot() {
  document.querySelector('#scenery').innerHTML = sceneryMarkup();
  if (['table', 'victory', 'defeat'].includes(shot)) buildTableau(shot);
  app.addEventListener('click', handleClick);
  app.addEventListener('contextmenu', handleContextMenu);
  app.addEventListener('pointerover', handlePreviewEnter);
  app.addEventListener('pointerout', handlePreviewExit);
  app.addEventListener('focusin', handlePreviewEnter);
  app.addEventListener('focusout', handlePreviewExit);
  document.addEventListener('keydown', handleKey);
  render();
}

boot();
