// rng.js — seeded randomness for Qelvorn Lanternfall.
// A string seed is hashed (FNV-1a) into a mulberry32 generator, so the
// same ?seed= always shuffles the same decks and a duel can be replayed.

export function hashSeed(text) {
  let hash = 0x811c9dc5;
  const value = String(text ?? 'qelvorn');
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function makeRng(seed) {
  let state = hashSeed(seed) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(rng, items) {
  const deck = items.slice();
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const held = deck[i];
    deck[i] = deck[j];
    deck[j] = held;
  }
  return deck;
}

export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
