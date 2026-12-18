// Printed card designs, suit marks, lane names, and relic choices.
// Both duelists receive one copy of each design. Abilities live in the engine.
export const SUITS = {
  ember: { name: 'Ember', icon: '▲', resonance: '1 damage to enemy Life' },
  tide: { name: 'Tide', icon: '●', resonance: 'draw 1 card' },
  thorn: { name: 'Thorn', icon: '◆', resonance: 'heal 2 Life' },
  star: { name: 'Star', icon: '★', resonance: '+1 Light now' },
};

export const LANES = [
  { name: 'Ember Lane', suit: 'ember', key: 'Q' },
  { name: 'Tide Lane', suit: 'tide', key: 'W' },
  { name: 'Thorn Lane', suit: 'thorn', key: 'E' },
];

export const RELICS = [
  { id: 'emberwick', name: 'Emberwick', suit: 'ember', key: 'A', text: 'Start with +3 Life.' },
  { id: 'tideglass', name: 'Tideglass', suit: 'tide', key: 'B', text: 'Start with +1 Spark and draw 1 extra.' },
  { id: 'thornseal', name: 'Thornseal', suit: 'thorn', key: 'C', text: 'Your Guard cards enter with +2 Health.' },
];

export const KEYWORDS = {
  Guard: { short: 'Blocks first.', full: 'Enemies striking in this lane must target a Guard before other cards.' },
  Pierce: { short: 'Excess hits Life.', full: 'When this card kills a defender, excess damage from that strike hits enemy Life.' },
  Surge: { short: 'Strikes on play.', full: 'When played, this card immediately strikes in its lane. It can strike again in the clash.' },
  Mend: { short: 'Heal 2 on play.', full: 'When played, heal 2 of your Life.' },
  Hex: { short: 'Foe loses 2⚔.', full: 'When played, the strongest enemy card across all lanes loses 2 Power.' },
  Echo: { short: 'Draw 1 on play.', full: 'When played, draw 1 card.' },
  Kindled: { short: '+2⚔ after a play.', full: 'If you already played a card this turn, this card gains +2 Power when played.' },
};

const designs = [
  ['wick',    'Wick Imp',       'ember', 1, 1, 1, 'Surge'],
  ['flint',   'Flint Friar',    'ember', 2, 2, 2, 'Kindled'],
  ['char',    'Char Rook',      'ember', 3, 3, 2, 'Pierce'],
  ['flare',   'Flare Vicar',    'ember', 4, 3, 3, 'Surge'],
  ['furnace', 'Kiln Hound',     'ember', 5, 4, 4, 'Guard'],
  ['ash',     'Ashwake',        'ember', 6, 6, 4, 'Pierce'],
  ['rill',    'Rill Wisp',      'tide',  1, 0, 2, 'Echo'],
  ['moth',    'Brine Moth',     'tide',  2, 1, 3, 'Guard'],
  ['ford',    'Ford Votary',    'tide',  3, 2, 3, 'Mend'],
  ['gull',    'Glass Gull',     'tide',  3, 3, 2, 'Echo'],
  ['silt',    'Silt Bell',      'tide',  4, 3, 4, 'Hex'],
  ['reef',    'Reef Drifter',   'tide',  6, 4, 6, 'Guard'],
  ['reed',    'Reed Paladin',   'thorn', 1, 0, 3, 'Guard'],
  ['briar',   'Briar Scribe',   'thorn', 2, 2, 2, 'Mend'],
  ['fern',    'Fern Lancer',    'thorn', 2, 2, 2, 'Pierce'],
  ['root',    'Root Sexton',    'thorn', 3, 2, 4, 'Guard'],
  ['ivy',     'Ivy Oracle',     'thorn', 4, 3, 4, 'Kindled'],
  ['holt',    'Holt Keeper',    'thorn', 5, 3, 6, 'Mend'],
  ['mote',    'Mote Seer',      'star',  1, 1, 1, 'Hex'],
  ['veil',    'Veil Tern',      'star',  2, 1, 3, 'Echo'],
  ['nova',    'Nova Scribe',    'star',  3, 2, 3, 'Kindled'],
  ['opal',    'Opal Augur',     'star',  4, 3, 3, 'Hex'],
  ['orbit',   'Orbit Stag',     'star',  5, 4, 4, 'Surge'],
  ['crown',   'Night Diadem',   'star',  6, 5, 5, 'Echo'],
];

export const CARD_POOL = designs.map(function printCard(row, index) {
  const [id, name, suit, cost, power, health, ability] = row;
  return { id, name, suit, cost, power, health, ability, motif: index % 6 };
});

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map(function indexCard(card) {
  return [card.id, card];
}));
