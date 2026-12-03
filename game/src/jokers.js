// jokers.js — §6 the ten Jokers (passive rule-changers) + §5 shop offers.
export const JOKERS = [
  { id: 'king', name: 'The King', tier: 'Rare', price: 30,
    effect: 'Words of 6+ letters score x3.' },
  { id: 'curse', name: 'The Curse', tier: 'Uncommon', price: 20,
    effect: 'Words containing A score 0, but grant +8 coins each.',
    warning: 'WARNING: zeroes ALL words containing A for the rest of the run.' },
  { id: 'timekeeper', name: 'Timekeeper', tier: 'Uncommon', price: 20,
    effect: 'Each 4-letter word grants +2 seconds.' },
  { id: 'lexicon', name: 'Lexicon', tier: 'Rare', price: 30,
    effect: 'A word never played before in this run scores +100%.' },
  { id: 'vowel-merchant', name: 'Vowel Merchant', tier: 'Common', price: 12,
    effect: 'Words with 3+ vowels score +50%.' },
  { id: 'grave-digger', name: 'Grave Digger', tier: 'Common', price: 12,
    effect: 'After a rejected word, the next valid word scores +50%.' },
  { id: 'twin-tongue', name: 'Twin Tongue', tier: 'Common', price: 12,
    effect: 'Words with a doubled letter score x2.' },
  { id: 'first-edition', name: 'First Edition', tier: 'Uncommon', price: 20,
    effect: 'The first valid word of each round scores x2.' },
  { id: 'hoarder', name: 'The Hoarder', tier: 'Common', price: 12,
    effect: '+1 coin per letter of every valid word.' },
  { id: 'rotkeeper', name: 'The Rotkeeper', tier: 'Rare', price: 30,
    effect: 'Timer drains 20% slower, but round targets are +15%.' },
];

export function jokerById(id) { return JOKERS.find((j) => j.id === id) || null; }

// Shop offers §5: exactly 3 jokers drawn (seeded) from jokers the player
// does not own. If fewer than 3 remain unowned, offer what is left.
// Offers are shown finest first (Rare, then Uncommon, then Common —
// the best wares on top), so a player who buys the first affordable
// card is buying the best tier they can afford (M9, FIX-GAME-2).
// The Curse always sits LAST on the shelf, whatever its price: it is a
// run-defining trap, and a first-affordable buyer must only ever meet
// it when nothing else is affordable — never as the tempting top card.
function sortFinestFirst(list) {
  return list.slice().sort((a, b) =>
    (a.id === 'curse' ? 1 : 0) - (b.id === 'curse' ? 1 : 0) || b.price - a.price);
}
export function shopOffers(rng, ownedIds, allowCurse = true) {
  const pool = rng.shuffle(JOKERS.filter((j) => !ownedIds.includes(j.id) && (allowCurse || j.id !== 'curse')));
  return sortFinestFirst(pool.slice(0, 3));
}

// First shop of a run (M9, FIX-GAME-2): the opening lottery must not
// decide the run. The Curse is excluded, and at least one of the four
// strongest openers (King, Lexicon, Timekeeper, First Edition) is
// guaranteed among the 3 offers.
export const FIRST_SHOP_GUARANTEED = ['king', 'lexicon', 'timekeeper', 'first-edition'];
export function firstShopOffers(rng, ownedIds) {
  const avail = JOKERS.filter((j) => !ownedIds.includes(j.id) && j.id !== 'curse');
  const shuffled = rng.shuffle(avail);
  const guaranteed = shuffled.find((j) => FIRST_SHOP_GUARANTEED.includes(j.id));
  const rest = shuffled.filter((j) => j !== guaranteed);
  return sortFinestFirst([guaranteed, ...rest].filter(Boolean).slice(0, 3));
}

// Shop reroll (M1/M9): 10 coins, replaces the 3 offers with 3 new seeded
// offers drawn from unowned jokers not currently on offer. Repeatable
// while affordable. Returns the new offers (or null if nothing to offer).
export function rerollOffers(rng, ownedIds, currentOfferIds, allowCurse = true) {
  const pool = rng.shuffle(JOKERS.filter((j) =>
    !ownedIds.includes(j.id) && !currentOfferIds.includes(j.id) && (allowCurse || j.id !== 'curse')));
  return sortFinestFirst(pool.slice(0, 3));
}

export const REROLL_COST = 10;
export const SELL_REFUND = 8;

// Consumables (M1, FIX-GAME-2): a recurring coin sink, sold in EVERY shop
// beside the jokers. Each may be bought at most once per shop visit; the
// effect applies to the NEXT round. Buying them is separate from the
// one-joker-per-visit limit.
export const CONSUMABLES = [
  { id: 'redraw', name: 'POOL REDRAW', price: 45,
    effect: 'Redraw the letter pool for the next round.' },
  { id: 'time10', name: '+10 SECONDS', price: 75,
    effect: '+10 seconds on the next round timer.' },
  { id: 'banish', name: 'BANISH A LETTER', price: 60,
    effect: 'Remove one chosen pool letter from the next round.' },
  { id: 'golden-page', name: 'GOLDEN PAGE', price: 150,
    effect: 'Reveal 3 evolution recipes and start the next round with +50 score.' },
];
export function consumableById(id) { return CONSUMABLES.find((c) => c.id === id) || null; }

// 6th joker slot (M1): 100 coins, once per run. (The Long Neck encounter
// can also raise the cap to 6; the two never stack past 6.)
export const SIXTH_SLOT_COST = 100;
