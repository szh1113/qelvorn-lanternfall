// data.js — the invented world of Qelvorn Lanternfall in tables:
// four suits (colour and shape), three lanes, the 24-card deck pool,
// three opening relics and the keyword glossary. No rules live here.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', colour: '#ff8a3d', deep: '#7a2d12', resonance: 'burn the foe for 1' },
  tide: { name: 'Tide', glyph: '●', colour: '#39c6d8', deep: '#0d4a5c', resonance: 'draw a card' },
  thorn: { name: 'Thorn', glyph: '◆', colour: '#8fd45a', deep: '#2e5518', resonance: 'heal 2 Life' },
  star: { name: 'Star', glyph: '★', colour: '#b78cff', deep: '#42256e', resonance: 'gain 1 Light now' },
};

export const LANES = [
  { suit: 'ember', name: 'Ember Lane', key: 'Q' },
  { suit: 'tide', name: 'Tide Lane', key: 'W' },
  { suit: 'thorn', name: 'Thorn Lane', key: 'E' },
];

export const KEYWORDS = {
  Guard: 'Blocks first: enemies in this lane must strike this card before any other.',
  Pierce: 'Excess damage past a slain defender carries through to Life.',
  Surge: 'Strikes immediately when played, then again in the clash.',
  Mend: 'Heal 2 Life when played.',
  Hex: 'When played, the strongest enemy card loses 2 Power.',
  Echo: 'Draw a card when played.',
  Kindled: 'Gains +2 Power if you already played a card this turn.',
};

// cost / power / health, one ability each. The deck holds one copy
// of each design below: 24 cards, no duplicates, every draw distinct.
export const CARD_POOL = [
  { id: 'wick-imp', name: 'Wick Imp', suit: 'ember', cost: 1, power: 2, health: 1, ability: 'Surge' },
  { id: 'rill-wisp', name: 'Rill Wisp', suit: 'tide', cost: 1, power: 1, health: 2, ability: 'Echo' },
  { id: 'mote-seer', name: 'Mote Seer', suit: 'star', cost: 1, power: 1, health: 1, ability: 'Echo' },
  { id: 'flint-friar', name: 'Flint Friar', suit: 'ember', cost: 2, power: 3, health: 2, ability: 'Kindled' },
  { id: 'brine-moth', name: 'Brine Moth', suit: 'tide', cost: 2, power: 1, health: 3, ability: 'Guard' },
  { id: 'briar-scribe', name: 'Briar Scribe', suit: 'thorn', cost: 2, power: 2, health: 2, ability: 'Mend' },
  { id: 'fern-lancer', name: 'Fern Lancer', suit: 'thorn', cost: 2, power: 2, health: 2, ability: 'Pierce' },
  { id: 'nova-scribe', name: 'Nova Scribe', suit: 'star', cost: 3, power: 2, health: 3, ability: 'Kindled' },
  { id: 'char-rook', name: 'Char Rook', suit: 'ember', cost: 3, power: 4, health: 2, ability: 'Pierce' },
  { id: 'ford-votary', name: 'Ford Votary', suit: 'tide', cost: 3, power: 3, health: 3, ability: 'Mend' },
  { id: 'root-sexton', name: 'Root Sexton', suit: 'thorn', cost: 3, power: 3, health: 4, ability: 'Guard' },
  { id: 'gloam-herald', name: 'Gloam Herald', suit: 'star', cost: 3, power: 3, health: 2, ability: 'Hex' },
  { id: 'flare-vicar', name: 'Flare Vicar', suit: 'ember', cost: 4, power: 3, health: 3, ability: 'Surge' },
  { id: 'silt-bell', name: 'Silt Bell', suit: 'tide', cost: 4, power: 4, health: 3, ability: 'Hex' },
  { id: 'ivy-oracle', name: 'Ivy Oracle', suit: 'thorn', cost: 4, power: 6, health: 4, ability: 'Kindled' },
  { id: 'astral-warden', name: 'Astral Warden', suit: 'star', cost: 4, power: 2, health: 6, ability: 'Guard' },
  { id: 'cinder-pilgrim', name: 'Cinder Pilgrim', suit: 'ember', cost: 5, power: 5, health: 4, ability: 'Mend' },
  { id: 'undertow-choir', name: 'Undertow Choir', suit: 'tide', cost: 5, power: 4, health: 5, ability: 'Echo' },
  { id: 'hollow-abbess', name: 'Hollow Abbess', suit: 'thorn', cost: 5, power: 4, health: 5, ability: 'Hex' },
  { id: 'comet-duelist', name: 'Comet Duelist', suit: 'star', cost: 5, power: 6, health: 3, ability: 'Surge' },
  { id: 'ashwake', name: 'Ashwake', suit: 'ember', cost: 6, power: 6, health: 4, ability: 'Pierce' },
  { id: 'drowned-belfry', name: 'Drowned Belfry', suit: 'tide', cost: 6, power: 3, health: 8, ability: 'Guard' },
  { id: 'elder-thornmaw', name: 'Elder Thornmaw', suit: 'thorn', cost: 6, power: 7, health: 5, ability: 'Kindled' },
  { id: 'night-diadem', name: 'Night Diadem', suit: 'star', cost: 6, power: 5, health: 5, ability: 'Echo' },
];

export const RELICS = [
  { id: 'emberwick', suit: 'ember', name: 'Emberwick', text: 'Start with +3 Life.', key: 'A' },
  { id: 'tideglass', suit: 'tide', name: 'Tideglass', text: 'Start with +1 Spark and draw 1 extra.', key: 'B' },
  { id: 'thornseal', suit: 'thorn', name: 'Thornseal', text: 'Your Guard cards enter with +2 Health.', key: 'C' },
];

export function designById(id) {
  return CARD_POOL.find((card) => card.id === id);
}

export function deckDesigns() {
  return CARD_POOL.slice();
}
