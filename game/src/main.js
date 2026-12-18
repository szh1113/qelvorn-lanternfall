// main.js — rendering, input and turn flow for Qelvorn Lanternfall.
// The board is DOM (crisp, readable cards at any size); engine.js owns
// the rules, ai.js the Warden, sound.js the synth. Screenshot presets
// (?shot=table|title|victory|defeat) build real states through the
// engine and render them with the same code path as play.

import { KEYWORDS, LANES, RELICS, SUITS } from './data.js';
import {
  LANE_LIMIT, LAST_ROUND, affinityBonus, canPlay, checkEnd, clashSteps,
  createGame, effectivePower, endKeeperTurn, firstStriker, makeUnit,
  playCard, sideName,
} from './engine.js';
import { choosePlays, intent } from './ai.js';
import { isMuted, setMuted, sfx } from './sound.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'qelvorn';
const shot = params.get('shot');

const ui = {
  screen: 'title',
  game: null,
  selected: null,
  hovered: null,
  busy: false,
  help: false,
  banner: '',
  floaters: [],
  message: 'Choose a Lantern Relic to begin.',
};

function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function suitArt(suit) {
  const info = SUITS[suit];
  const shapes = {
    ember: '<polygon points="50,12 86,82 14,82" fill="none" stroke-width="5"/><path d="M50 38 C62 54 62 66 50 76 C38 66 38 54 50 38Z" fill="currentColor" opacity=".85"/>',
    tide: '<circle cx="50" cy="50" r="34" fill="none" stroke-width="5"/><path d="M22 52 Q36 40 50 52 T78 52" fill="none" stroke-width="5"/><path d="M28 66 Q40 56 52 66 T76 66" fill="none" stroke-width="4" opacity=".7"/>',
    thorn: '<polygon points="50,10 84,50 50,90 16,50" fill="none" stroke-width="5"/><path d="M50 28 C64 42 64 58 50 72 C36 58 36 42 50 28Z" fill="currentColor" opacity=".8"/>',
    star: '<polygon points="50,8 61,40 95,40 67,60 77,92 50,72 23,92 33,60 5,40 39,40" fill="none" stroke-width="5"/><circle cx="50" cy="52" r="8" fill="currentColor"/>',
  };
  return `<svg class="card-art" viewBox="0 0 100 100" style="color:${info.colour}" stroke="${info.colour}" aria-hidden="true">${shapes[suit]}</svg>`;
}

function keywordLine(ability) {
  const short = {
    Guard: 'Blocks first.', Pierce: 'Excess hits Life.', Surge: 'Strikes on play.',
    Mend: 'Heal 2 on play.', Hex: 'Foe loses 2⚔.', Echo: 'Draw 1 on play.',
    Kindled: '+2⚔ after a play.',
  };
  return short[ability] || '';
}

// One card face at any size: CSS scales the whole card by font-size.
function cardMarkup(card, options) {
  const opts = options || {};
  const info = SUITS[card.suit];
  const lane = opts.lane;
  const bonus = lane === undefined ? 0 : affinityBonus(card, lane);
  const power = lane === undefined
    ? Math.max(0, card.power + card.bonusPower)
    : effectivePower(card, lane);
  const hurt = card.health < card.maxHealth ? ' hurt' : '';
  const classes = ['card', opts.size || 'hand', opts.extra || ''].join(' ');
  const attrs = opts.uid ? ` data-uid="${card.uid}"` : '';
  const keyBadge = opts.key ? `<span class="card-key">${opts.key}</span>` : '';
  const affinity = bonus ? '<span class="affinity-badge" title="Lane affinity">+1</span>' : '';
  return `<article class="${classes}"${attrs} style="--suit:${info.colour};--deep:${info.deep}">
    <span class="card-cost" title="Lanternlight cost">${card.cost}</span>${keyBadge}
    <header><h4>${esc(card.name)}</h4><p>${info.glyph} ${info.name}</p></header>
    <div class="card-window">${suitArt(card.suit)}</div>
    <div class="card-ability"><b>${card.ability}</b><span>${keywordLine(card.ability)}</span>${affinity}</div>
    <footer><span class="stat power" title="Power">⚔ ${power}</span>
    <span class="stat health${hurt}" title="Health">♥ ${card.health}</span></footer>
  </article>`;
}

function lifeMarkup(side, actor) {
  const label = side === 'keeper' ? 'Lanternkeeper' : 'Dusk Warden';
  const relic = side === 'keeper' && ui.game
    ? RELICS.find((item) => item.id === ui.game.relic) : null;
  const sub = side === 'keeper'
    ? `You${relic ? ` · ${relic.name}` : ''}` : 'Opponent';
  return `<div class="life-block ${side}">
    <div><small>${sub}</small><h2>${label}</h2></div>
    <div class="life-orb" title="Life"><span>♥</span><b>${Math.max(0, actor.life)}</b></div>
    <div class="piles">Deck <b>${actor.deck.length}</b><br>Discard <b>${actor.discard.length}</b></div>
  </div>`;
}

function wardenHandMarkup(game) {
  const backs = game.warden.hand.map(() => '<span class="card-back">✦</span>').join('');
  return `<div class="warden-hand" title="The Warden's hand, face down">${backs}
    <b>${game.warden.hand.length}</b><span>in hand</span></div>`;
}

function lightMarkup(game) {
  const keeper = game.keeper;
  const capacity = Math.max(keeper.light, 8);
  let orbs = '';
  for (let i = 0; i < capacity; i += 1) {
    orbs += `<span class="orb${i < keeper.light ? ' lit' : ''}"></span>`;
  }
  return `<div class="light-block">
    <div><small>Lanternlight</small><b class="light-num">${keeper.light}</b></div>
    <div class="orbs">${orbs}</div>
    <div class="spark">Spark banked next round: up to 3 · now ${keeper.spark}</div>
  </div>`;
}

function laneMarkup(game, lane) {
  const info = LANES[lane];
  const suit = SUITS[info.suit];
  const row = (side) => {
    const units = game[side].lanes[lane];
    const cards = units.map((unit) => cardMarkup(unit, { size: 'lane', lane })).join('');
    const empties = Array.from({ length: LANE_LIMIT - units.length },
      () => `<span class="lane-slot">${suit.glyph}</span>`).join('');
    return `<div class="lane-row ${side}"><span class="row-tag">${sideName(side)}</span>${cards}${empties}</div>`;
  };
  const targetable = ui.selected !== null && !ui.busy && game.phase === 'play';
  return `<section class="lane${targetable ? ' targetable' : ''}" data-lane="${lane}"
      style="--suit:${suit.colour};--deep:${suit.deep}" title="Play selected card here (${info.key})">
    <header><h3>${suit.glyph} ${info.name}</h3><span class="affinity-note">Affinity +1⚔</span>
    <kbd>${info.key}</kbd></header>
    ${row('warden')}
    <div class="lane-divider"><span>${suit.glyph}</span></div>
    ${row('keeper')}
  </section>`;
}

function handMarkup(game) {
  const cards = game.keeper.hand.map((card, index) => {
    const affordable = card.cost <= game.keeper.light;
    const room = game.keeper.lanes.some((units) => units.length < LANE_LIMIT);
    const extra = [
      ui.selected === card.uid ? 'selected' : '',
      affordable && room && !ui.busy ? 'playable' : 'dimmed',
    ].join(' ');
    return cardMarkup(card, { size: 'hand', uid: card.uid, key: index + 1, extra });
  }).join('');
  return `<div class="hand">${cards || '<p class="empty-hand">No cards in hand — end the turn to draw.</p>'}</div>`;
}

function previewMarkup(game) {
  const uid = ui.hovered ?? ui.selected;
  const card = game.keeper.hand.find((item) => item.uid === uid)
    || game.keeper.lanes.flat().find((item) => item.uid === uid)
    || game.warden.lanes.flat().find((item) => item.uid === uid);
  if (!card) {
    return `<div class="preview empty"><h3>Selected card</h3>
      <p>Click a card in your hand, then a lane. Matching a lane's suit
      grants +1 Power; a second card of one suit triggers its Resonance.</p></div>`;
  }
  const chips = LANES.map((info, lane) => {
    const power = effectivePower(card, lane);
    const match = info.suit === card.suit ? ' match' : '';
    return `<button class="lane-chip${match}" data-play-lane="${lane}">
      ${SUITS[info.suit].glyph} ${info.name.split(' ')[0]} ⚔${power}</button>`;
  }).join('');
  return `<div class="preview"><h3>Selected card</h3>
    ${cardMarkup(card, { size: 'big' })}
    <p class="preview-text"><b>${card.ability}.</b> ${KEYWORDS[card.ability]}</p>
    <div class="lane-chips">${chips}</div></div>`;
}

function logMarkup(game) {
  const lines = game.log.slice(0, 7).map((event) =>
    `<li class="log-${event.kind}"><b>R${event.round}</b> ${esc(event.text)}</li>`).join('');
  return `<div class="log"><h3>Battle log · latest first</h3><ol>${lines}</ol></div>`;
}

function floatersMarkup() {
  return ui.floaters.map((floater) =>
    `<span class="floater ${floater.kind}" style="left:${floater.x}%;top:${floater.y}%">${esc(floater.text)}</span>`).join('');
}

function duelMarkup(game) {
  const striker = sideName(firstStriker(game.round));
  const endDisabled = ui.busy || game.phase !== 'play' ? 'disabled' : '';
  return `<div class="duel">
    <div class="table">
      <header class="topbar">
        <h1>✦ Qelvorn Lanternfall</h1>
        <div class="round">Round <b>${game.round}</b>/${LAST_ROUND}
          <span>⚔ ${striker} strikes first</span></div>
        <div class="top-actions">
          <button data-action="mute">${isMuted() ? 'Unmute' : 'Sound'}</button>
          <button data-action="help" title="Help (H)">? <kbd>H</kbd></button>
        </div>
      </header>
      <div class="warden-bar">${lifeMarkup('warden', game.warden)}${wardenHandMarkup(game)}</div>
      <div class="lanes">${LANES.map((_, lane) => laneMarkup(game, lane)).join('')}</div>
      <div class="keeper-bar">${lifeMarkup('keeper', game.keeper)}${lightMarkup(game)}</div>
      ${handMarkup(game)}
    </div>
    <aside class="rail">
      <div class="intent"><small>Warden intent</small><h3>${esc(intent(game))}</h3></div>
      ${previewMarkup(game)}
      ${logMarkup(game)}
      <p class="message">${esc(ui.message)}</p>
      <button class="end-turn" data-action="end" ${endDisabled}>End Turn <kbd>Space</kbd></button>
    </aside>
    ${ui.banner ? `<div class="banner">${esc(ui.banner)}</div>` : ''}
    ${floatersMarkup()}
  </div>`;
}

function sceneryMarkup() {
  const lantern = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" class="lantern">
    <line x1="0" y1="-190" x2="0" y2="-34" stroke="#0b1626" stroke-width="3"/>
    <rect x="-17" y="-34" width="34" height="58" rx="9" fill="#f7b955"/>
    <rect x="-17" y="-34" width="34" height="58" rx="9" fill="none" stroke="#7a4a16" stroke-width="3"/>
    <line x1="-6" y1="-34" x2="-6" y2="24" stroke="#c07f2a" stroke-width="2"/>
    <line x1="6" y1="-34" x2="6" y2="24" stroke="#c07f2a" stroke-width="2"/>
    <polygon points="0,24 7,38 0,52 -7,38" fill="#f7b955"/></g>`;
  return `<svg class="scenery" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/>
    <stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>
    <rect width="1280" height="800" fill="#0a1830"/>
    <circle cx="965" cy="185" r="86" fill="#a8c8d8"/><circle cx="965" cy="185" r="112" fill="none" stroke="#33506e" stroke-width="22" opacity=".5"/>
    <polygon points="0,470 300,250 560,470" fill="#10263f"/>
    <polygon points="420,470 760,215 1080,470" fill="#0d2138"/>
    <rect y="455" width="1280" height="345" fill="#123a4a"/>
    ${Array.from({ length: 26 }, (_, i) => `<line x1="${(i * 173) % 1240}" y1="${490 + (i * 37) % 280}" x2="${(i * 173) % 1240 + 64}" y2="${490 + (i * 37) % 280}" stroke="#2b6a7d" stroke-width="3" opacity=".55"/>`).join('')}
    <g fill="#081426"><polygon points="-40,455 210,350 460,455"/><rect x="30" y="445" width="360" height="90"/>
    <polygon points="850,455 1080,345 1330,455"/><rect x="900" y="445" width="340" height="90"/></g>
    ${[110, 190, 1010, 1175].map((x, i) => `<circle cx="${x}" cy="${205 + (i % 2) * 105}" r="105" fill="url(#glow)"/>`).join('')}
    ${lantern(110, 205, 1.25)}${lantern(190, 320, 0.95)}${lantern(1010, 320, 0.95)}${lantern(1175, 205, 1.25)}
    ${lantern(300, 520, 0.62)}${lantern(985, 520, 0.62)}
  </svg>`;
}

function titleMarkup() {
  const relics = RELICS.map((relic) => {
    const suit = SUITS[relic.suit];
    return `<button class="relic" data-relic="${relic.id}" style="--suit:${suit.colour};--deep:${suit.deep}">
      <span class="relic-orb">${suit.glyph}</span>
      <span><b>${relic.name}</b><small>${relic.text}</small></span><kbd>${relic.key}</kbd></button>`;
  }).join('');
  return `<div class="title-screen">${sceneryMarkup()}
    <div class="top-actions title-actions">
      <button data-action="mute">${isMuted() ? 'Unmute' : 'Sound'}</button>
      <button data-action="help" title="Help (H)">? <kbd>H</kbd></button>
    </div>
    <p class="eyebrow left">The rites of the flooded shrine</p>
    <div class="title-core">
      <div class="title-mark"><span>✦</span></div>
      <h1><span>Qelvorn</span>Lanternfall</h1>
      <p class="tagline">Play lantern cards into three flooded lanes and break
        the Dusk Warden before the tenth clash.</p>
      <p class="choose">Choose a Lantern Relic to begin</p>
      <div class="relics">${relics}</div>
    </div>
    <p class="eyebrow bottom-left">Keeper against Warden</p>
    <p class="eyebrow bottom-right">Three lanes · Ten rounds</p>
  </div>`;
}

function resultMarkup(game) {
  const won = game.result === 'victory';
  const stats = [
    [game.round, 'Rounds'], [game.stats.cardsPlayed, 'Cards played'],
    [game.stats.biggestHit, 'Biggest clash hit'], [game.stats.resonances, 'Resonances'],
  ].map(([value, label]) =>
    `<div class="result-stat"><b>${value}</b><span>${label}</span></div>`).join('');
  return `<div class="result-veil"><section class="result ${won ? 'won' : 'lost'}">
    <div class="result-mark">${won ? '✦' : '◆'}</div>
    <p>${won ? 'Victory · Lanternkeeper record' : 'Defeat · Lanternkeeper record'}</p>
    <h2>${won ? 'THE LANTERNS HOLD' : 'THE DUSK TAKES THE SHRINE'}</h2>
    <p class="result-line">${won
      ? 'The Warden falls, and light returns to the flooded shrine.'
      : 'The last light slips beneath the water.'}</p>
    <div class="result-stats">${stats}</div>
    <button class="rematch" data-action="rematch">Rematch <kbd>R</kbd></button>
  </section></div>`;
}

function helpMarkup() {
  const keywords = Object.entries(KEYWORDS).map(([name, text]) =>
    `<li><b>${name}</b> — ${text}</li>`).join('');
  const resonances = Object.values(SUITS).map((suit) =>
    `<li><span style="color:${suit.colour}">${suit.glyph} ${suit.name}</span> — ${suit.resonance}</li>`).join('');
  return `<div class="result-veil"><section class="help">
    <h2>How the duel works</h2>
    <p>Each round you gain Lanternlight (3, then +1 a round to 8; unspent
    light banks as up to 3 Spark). Play cards into the Ember, Tide and Thorn
    lanes — a card matching its lane's suit strikes for +1. The Warden then
    plays by the same rules; its intent is shown in the right rail. In the
    clash, lanes resolve left to right and cards strike the front enemy in
    their lane, or Life when that lane stands empty. Reduce the Warden to
    0 Life before round ${LAST_ROUND} ends, or lead on Life after it.</p>
    <div class="help-cols"><div><h3>Keywords</h3><ul>${keywords}</ul></div>
    <div><h3>Suit Resonance</h3><p>The second card of a suit in one turn triggers:</p>
    <ul>${resonances}</ul>
    <h3>Keys</h3><p>1–7 select · Q/W/E play to a lane · Space end turn ·
    A/B/C relic · H help · M mute · R rematch · Esc deselect</p></div></div>
    <button class="rematch" data-action="help">Back to the duel <kbd>H</kbd></button>
  </section></div>`;
}

function render() {
  let html = ui.screen === 'title' || !ui.game ? titleMarkup() : duelMarkup(ui.game);
  if (ui.game && ui.game.result && ui.screen === 'duel') html += resultMarkup(ui.game);
  if (ui.help) html += helpMarkup();
  app.innerHTML = html;
}

// ---- flow: playing cards, the Warden's turn, the clash ----

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function announce(events) {
  for (const event of events) {
    if (event.kind === 'play') sfx.play();
    if (event.kind === 'hit') sfx.hit();
    if (event.kind === 'hurt') sfx.hurt();
    if (event.kind === 'death') sfx.death();
    if (event.kind === 'heal') sfx.heal();
    if (event.kind === 'denied') sfx.denied();
    if (event.text.includes('resonance')) {
      sfx.resonance();
      ui.banner = event.text;
    }
    if (event.amount && (event.kind === 'hit' || event.kind === 'hurt')) {
      const laneX = event.lane === undefined ? 50 : 18 + event.lane * 24;
      ui.floaters.push({
        text: `-${event.amount}`,
        kind: event.side === 'keeper' ? 'bad' : 'good',
        x: laneX, y: event.side === 'keeper' ? 58 : 30,
      });
    }
  }
  const last = events[events.length - 1];
  if (last) ui.message = last.text;
}

function clearTransient() {
  ui.banner = '';
  ui.floaters = [];
}

function startDuel(relic) {
  ui.game = createGame(seed, relic);
  ui.screen = 'duel';
  ui.selected = null;
  ui.hovered = null;
  ui.busy = false;
  clearTransient();
  ui.message = 'Your turn: click a card, then a lane. Space ends the turn.';
  sfx.turn();
  render();
}

function tryPlay(lane) {
  const game = ui.game;
  if (!game || ui.busy || game.phase !== 'play' || ui.selected === null) return;
  const problem = canPlay(game, 'keeper', ui.selected, lane);
  if (problem) {
    ui.message = problem;
    sfx.denied();
    render();
    return;
  }
  const events = playCard(game, 'keeper', ui.selected, lane);
  ui.selected = null;
  announce(events);
  checkEnd(game, false);
  render();
  setTimeout(() => { clearTransient(); render(); }, 1500);
  if (game.result) finishDuel();
}

function finishDuel() {
  if (!ui.game || !ui.game.result) return;
  if (ui.game.result === 'victory') sfx.win(); else sfx.lose();
  ui.busy = false;
  render();
}

async function endTurn() {
  const game = ui.game;
  if (!game || ui.busy || game.phase !== 'play' || game.result) return;
  ui.busy = true;
  ui.selected = null;
  announce(endKeeperTurn(game));
  ui.message = 'The Dusk Warden plays…';
  render();
  await sleep(650);
  if (ui.game !== game) return;
  for (const planned of choosePlays(game)) {
    if (game.result) break;
    announce(playCard(game, 'warden', planned.uid, planned.lane));
    render();
    await sleep(620);
  }
  if (game.result) { finishDuel(); return; }
  ui.message = 'The clash resolves lane by lane…';
  render();
  await sleep(420);
  for (const events of clashSteps(game)) {
    announce(events);
    render();
    await sleep(events.some((e) => e.kind === 'hit' || e.kind === 'hurt') ? 560 : 300);
    clearTransient();
  }
  ui.busy = false;
  if (game.result) { finishDuel(); return; }
  ui.message = `Round ${game.round}: your turn. Warden intent: ${intent(game)}.`;
  sfx.turn();
  render();
}

function selectCard(uid) {
  if (ui.busy || !ui.game || ui.game.phase !== 'play') return;
  ui.selected = ui.selected === uid ? null : uid;
  ui.hovered = uid;
  sfx.select();
  const card = ui.game.keeper.hand.find((item) => item.uid === uid);
  if (card && ui.selected) {
    ui.message = `${card.name} selected — choose ${LANES.map((l) => l.key).join(' / ')} or click a lane.`;
  }
  render();
}

// ---- screenshot presets: real states, same render path ----

function shotGame(kind) {
  const game = createGame('qelvorn', 'thornseal');
  game.round = 4;
  game.keeper.life = 17;
  game.warden.life = 15;
  game.keeper.light = 5;
  game.keeper.spark = 0;
  game.keeper.deck = game.keeper.deck.slice(0, 11);
  game.warden.deck = game.warden.deck.slice(0, 11);
  game.keeper.discard = [makeUnit('mote-seer'), makeUnit('fern-lancer'),
    makeUnit('gloam-herald'), makeUnit('nova-scribe')];
  game.warden.discard = [makeUnit('wick-imp'), makeUnit('briar-scribe'),
    makeUnit('mote-seer'), makeUnit('fern-lancer')];
  game.warden.lanes = [
    [makeUnit('flint-friar')],
    [makeUnit('silt-bell'), makeUnit('rill-wisp')],
    [makeUnit('ivy-oracle')],
  ];
  const rootSexton = makeUnit('root-sexton');
  rootSexton.health += 2;
  rootSexton.maxHealth += 2;
  game.keeper.lanes = [
    [makeUnit('wick-imp'), makeUnit('char-rook')],
    [makeUnit('ford-votary')],
    [rootSexton],
  ];
  game.keeper.hand = ['flare-vicar', 'brine-moth', 'briar-scribe', 'nova-scribe', 'ashwake']
    .map(makeUnit);
  game.warden.hand = ['astral-warden', 'brine-moth', 'comet-duelist', 'silt-bell', 'mote-seer']
    .map(makeUnit);
  game.log = [
    { kind: 'resonance', round: 4, text: '◆ Keeper · Thorn resonance: heal 2 Life.' },
    { kind: 'play', round: 4, text: 'Keeper plays Wick Imp in Ember Lane.' },
    { kind: 'note', round: 4, text: 'Round 4: Warden strikes first.' },
    { kind: 'hurt', round: 3, text: 'Char Rook pierces through for 2 Life damage.' },
    { kind: 'hit', round: 3, text: 'Ivy Oracle hits Root Sexton for 2 in Thorn Lane.' },
    { kind: 'play', round: 3, text: 'Keeper plays Root Sexton in Thorn Lane.' },
  ];
  game.stats = { cardsPlayed: 11, biggestHit: 7, resonances: 3 };
  game.intentOverride = 'Guard the Ember Lane';
  ui.game = game;
  ui.screen = 'duel';
  ui.selected = game.keeper.hand[0].uid;
  ui.hovered = ui.selected;
  ui.banner = '◆ Keeper · Thorn resonance: heal 2 Life';
  ui.message = 'Flare Vicar selected — choose Q / W / E or click a lane.';
  if (kind === 'victory') {
    game.round = 8;
    game.warden.life = 0;
    game.keeper.life = 12;
    game.result = 'victory';
    game.phase = 'over';
    game.stats = { cardsPlayed: 19, biggestHit: 7, resonances: 5 };
    ui.banner = '';
  }
  if (kind === 'defeat') {
    game.round = 9;
    game.keeper.life = 0;
    game.warden.life = 11;
    game.result = 'defeat';
    game.phase = 'over';
    game.stats = { cardsPlayed: 17, biggestHit: 6, resonances: 4 };
    ui.banner = '';
  }
}

// ---- input ----

app.addEventListener('click', (event) => {
  const relicButton = event.target.closest('[data-relic]');
  if (relicButton) { startDuel(relicButton.dataset.relic); return; }
  const actionButton = event.target.closest('[data-action]');
  if (actionButton) {
    const action = actionButton.dataset.action;
    if (action === 'end') endTurn();
    if (action === 'help') { ui.help = !ui.help; render(); }
    if (action === 'mute') { setMuted(!isMuted()); render(); }
    if (action === 'rematch') {
      ui.screen = 'title';
      ui.game = null;
      ui.help = false;
      render();
    }
    return;
  }
  const chip = event.target.closest('[data-play-lane]');
  if (chip) { tryPlay(Number(chip.dataset.playLane)); return; }
  const handCard = event.target.closest('.hand .card[data-uid]');
  if (handCard) { selectCard(Number(handCard.dataset.uid)); return; }
  const lane = event.target.closest('.lane[data-lane]');
  if (lane) tryPlay(Number(lane.dataset.lane));
});

app.addEventListener('mouseover', (event) => {
  const handCard = event.target.closest('.hand .card[data-uid]');
  if (handCard && ui.hovered !== Number(handCard.dataset.uid)) {
    ui.hovered = Number(handCard.dataset.uid);
    render();
  }
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.help = !ui.help; render(); return; }
  if (key === 'm') { setMuted(!isMuted()); render(); return; }
  if (ui.help) {
    if (key === 'escape') { ui.help = false; render(); }
    return;
  }
  if (ui.screen === 'title') {
    const relic = RELICS.find((item) => item.key.toLowerCase() === key);
    if (relic) startDuel(relic.id);
    if (key === 'enter') startDuel('emberwick');
    return;
  }
  if (!ui.game) return;
  if (ui.game.result) {
    if (key === 'r' || key === 'enter') {
      ui.screen = 'title';
      ui.game = null;
      render();
    }
    return;
  }
  if (/^[1-7]$/.test(key)) {
    const card = ui.game.keeper.hand[Number(key) - 1];
    if (card) selectCard(card.uid);
    return;
  }
  const lane = LANES.findIndex((info) => info.key.toLowerCase() === key);
  if (lane >= 0) { tryPlay(lane); return; }
  if (key === ' ') { event.preventDefault(); endTurn(); }
  if (key === 'escape') { ui.selected = null; render(); }
});

// ---- boot ----

if (shot === 'title') {
  ui.screen = 'title';
} else if (shot === 'table' || shot === 'victory' || shot === 'defeat') {
  shotGame(shot);
}
render();
