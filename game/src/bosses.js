// bosses.js — §8 the five Bosses (every 5th round) + pool mutations + §2 guarantee.
import { CONSONANTS, VOWELS, POOL_WEIGHTS } from './random.js';
import { canForm, firstFormable, formableScored } from './words.js';
import { targetForRound } from './scoring.js';

export const BOSSES = [
  { id: 'mute', name: 'The Mute', face: 'The Silenced One', roster: '06', asset: 'boss-mute',
    rule: 'The pool holds at most 1 vowel. All other vowels are silenced.',
    ruleShort: 'At most 1 vowel in the pool' },
  { id: 'thief', name: 'The Thief', face: 'The Name-Eater', roster: '22', asset: 'boss-thief',
    rule: 'Steals 1 letter at round start and after every valid word. The pool never falls below 5 tiles.',
    ruleShort: 'Steals 1 letter after every word' },
  { id: 'repeater', name: 'The Repeater', face: 'The Cage Keeper', roster: '23', asset: 'boss-repeater',
    rule: 'Words already played THIS ROUND are BANNED. The bird repeats them back. Words from earlier rounds are fair game again.',
    ruleShort: 'Repeating a word this round is banned' },
  { id: 'editor', name: 'The Editor', face: 'The Walking Book', roster: '27', asset: 'boss-editor',
    rule: 'After every valid word, one pool letter is rewritten into another.',
    ruleShort: 'One letter is rewritten per word' },
  { id: 'forgotten', name: 'The Forgotten', face: 'The Faceless Widow', roster: '02', asset: 'boss-forgotten',
    rule: 'Common words give no score: words shorter than 5 letters score 0.',
    ruleShort: 'Words under 5 letters score 0' },
];

// Boss for round r (null on non-boss rounds). Cycle repeats after round 25;
// each completed cycle adds +15% to the target (compounding with §3).
export function bossForRound(r) {
  if (r % 5 !== 0) return null;
  const cycle = Math.floor((r - 1) / 25); // 0 for rounds 5-25, 1 for 30-50, ...
  const idx = ((r / 5) - 1) % 5;
  return { ...BOSSES[idx], cycle };
}

export function bossTarget(r, baseTarget) {
  let t = Math.round(baseTarget * 1.25);
  const boss = bossForRound(r);
  if (boss && boss.cycle > 0) t = Math.round(t * Math.pow(1.15, boss.cycle));
  return t;
}

export function roundTarget(r, rotkeeper) {
  let t = targetForRound(r);
  if (r % 5 === 0) t = bossTarget(r, t);
  if (rotkeeper) t = Math.round(t * 1.15);
  return t;
}

// --- Pool mutations -------------------------------------------------------

// The Mute: keep at most 1 vowel; replace extras (seeded) with consonants.
export function applyMute(pool, rng, excludeLetter = null) {
  const out = pool.slice();
  const consWeights = excludeLetter
    ? Object.fromEntries(CONSONANTS.filter((c) => c !== excludeLetter).map((c) => [c, POOL_WEIGHTS[c]]))
    : Object.fromEntries(CONSONANTS.map((c) => [c, POOL_WEIGHTS[c]]));
  let vowels = out.filter((c) => VOWELS.includes(c));
  while (vowels.length > 1) {
    const vi = out.findIndex((c) => VOWELS.includes(c));
    out[vi] = rng.weighted(consWeights);
    vowels = out.filter((c) => VOWELS.includes(c));
  }
  return out;
}

// The Thief: remove one seeded tile. Pool never drops below 5 tiles.
export function thiefSteal(pool, rng) {
  if (pool.length <= 5) return pool.slice();
  const out = pool.slice();
  out.splice(rng.int(out.length), 1);
  return out;
}

// The Editor: change one seeded tile into a different seeded letter.
// `protectedIdx` (tile indices of the word just played) are never edited.
export function editorEdit(pool, rng, protectedIdx, excludeLetter = null) {
  const out = pool.slice();
  const candidates = out.map((_, i) => i).filter((i) => !protectedIdx.includes(i));
  if (!candidates.length) return out;
  const i = rng.pick(candidates);
  const weights = excludeLetter
    ? Object.fromEntries(Object.entries(POOL_WEIGHTS).filter(([c]) => c !== excludeLetter))
    : POOL_WEIGHTS;
  let letter = rng.weighted(weights);
  while (letter === out[i]) letter = rng.weighted(weights);
  out[i] = letter;
  return out;
}

// --- §2 minimum-attainable-score guarantee (C1) ---------------------------
// Oracle bound: the best score a perfect player could possibly reach from
// this pool — the sum of the 12 best distinct formable words, with the
// combo ramp applied (x1.00, x1.25, x1.50, x1.75, then x2.00). Tiles are
// not consumed, so every formable word is playable; boss steals after each
// word are ignored (they can only lower the bound, so this stays an
// upper bound — a pool that passes here is genuinely clearable).
export function oracleBound(pool, skipSet) {
  const list = formableScored(pool, skipSet);
  const ramp = [1, 1.25, 1.5, 1.75, 2, 2, 2, 2, 2, 2, 2, 2];
  let bound = 0;
  for (let i = 0; i < Math.min(12, list.length); i++) {
    bound += Math.floor(list[i].base * ramp[i]);
  }
  return bound;
}

// Boss-round pools must be clearable: if the oracle bound is below
// target x 1.1, redraw/adjust the pool (seeded) until it passes, max 20
// attempts, then keep the best attempt seen. `mutate` re-applies the
// round's boss mutation to a fresh draw (e.g. Mute's vowel cap).
// Returns { pool, bound, attempts, passed }.
export function ensureMinScore(pool, rng, target, mutate, excludeLetter = null) {
  const need = Math.ceil(target * 1.1);
  let best = { pool: pool.slice(), bound: oracleBound(pool), attempts: 0, passed: false };
  if (best.bound >= need) { best.passed = true; return best; }
  for (let a = 1; a <= 20; a++) {
    let attempt = drawPool(rng, excludeLetter);
    if (mutate) attempt = mutate(attempt);
    attempt = ensureMinWord(attempt, rng, 3, excludeLetter);
    const bound = oracleBound(attempt);
    if (bound > best.bound) best = { pool: attempt, bound, attempts: a, passed: false };
    if (bound >= need) { best.passed = true; best.attempts = a; return best; }
  }
  return best;
}

// --- §2 long-word floor (M-N1, FIX-GAME-2, 3 Dec 2026) ----------------------
// A pool with 0–1 words of 6+ letters starves the long-word time economy
// (§3) and the King joker — and it starves slow players most, because
// they play the most words per round and are the ones who run out of
// fresh long words first. Every non-boss pool is therefore redrawn
// (seeded, max 8 attempts, best kept) until it offers at least 3
// formable words of 6+ letters. Boss rounds are exempt: the Mute's
// vowel cap makes long words scarce by design, and boss pools already
// carry the §2 oracle guarantee (ensureMinScore).
export function ensureRichPool(pool, rng, mutate, excludeLetter = null) {
  const longCount = (p) => formableScored(p).filter((e) => e.w.length >= 6).length;
  let best = { pool: pool.slice(), long: longCount(pool), attempts: 0 };
  if (best.long >= 3) return best;
  for (let a = 1; a <= 8; a++) {
    let attempt = drawPool(rng, excludeLetter);
    if (mutate) attempt = mutate(attempt);
    attempt = ensureMinWord(attempt, rng, 3, excludeLetter);
    const n = longCount(attempt);
    if (n > best.long) best = { pool: attempt, long: n, attempts: a };
    if (n >= 3) { best.attempts = a; return best; }
  }
  return best;
}

// --- §2 minimum-word guarantee --------------------------------------------
// After any pool mutation, if NO dictionary word (>=3 letters) can be formed,
// restore/add seeded letters until at least one exists. `excludeLetter`
// (BANISH consumable, M1): the replacement draws never re-introduce it.
export function ensureMinWord(pool, rng, minLen = 3, excludeLetter = null) {
  let out = pool.slice();
  if (firstFormable(out, minLen)) return out;
  const weights = excludeLetter
    ? Object.fromEntries(Object.entries(POOL_WEIGHTS).filter(([c]) => c !== excludeLetter))
    : POOL_WEIGHTS;
  for (let tries = 0; tries < 200 && !firstFormable(out, minLen); tries++) {
    const i = rng.int(out.length);
    out[i] = rng.weighted(weights);
  }
  if (!firstFormable(out, minLen)) {
    // Last resort: force a short dictionary word into the first tiles.
    const w = firstFormable('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), minLen) || 'CAT';
    for (let i = 0; i < Math.min(w.length, out.length); i++) out[i] = w[i];
  }
  return out;
}

// Draw a fresh 9-letter pool (§2): weighted bag, then >=2 vowels.
// `excludeLetter` (BANISH consumable, M1): that letter never appears.
export function drawPool(rng, excludeLetter = null) {
  const weights = excludeLetter
    ? Object.fromEntries(Object.entries(POOL_WEIGHTS).filter(([c]) => c !== excludeLetter))
    : POOL_WEIGHTS;
  const pool = [];
  for (let i = 0; i < 9; i++) pool.push(rng.weighted(weights));
  let vowels = pool.filter((c) => VOWELS.includes(c)).length;
  while (vowels < 2) {
    // Replace the lowest-weight consonant with a vowel (seeded).
    let worst = -1, worstW = Infinity;
    pool.forEach((c, i) => {
      if (!VOWELS.includes(c) && weights[c] < worstW) { worstW = weights[c]; worst = i; }
    });
    if (worst < 0) break;
    pool[worst] = rng.pick(VOWELS.filter((v) => v !== excludeLetter));
    vowels++;
  }
  return pool;
}

// Repeater check (C2, fixed 3 Dec 2026): the ban applies ONLY to words
// played THIS ROUND, not the whole run. `roundPlayed` is the round's
// played-word list (or a Set of it). A whole-run ban could leave zero
// legal moves (seed 12, round 15: 41 formable words, all played) —
// round-scoping dissolves that dead-end, since only ~10 words are
// played per round.
export function isRepeaterBanned(word, roundPlayed) {
  if (!roundPlayed) return false;
  if (typeof roundPlayed.has === 'function') return roundPlayed.has(word);
  return roundPlayed.includes(word);
}

// Zero-playable-word safety net (C2): if NO formable word can legally be
// submitted from this pool (e.g. on a Repeater round every formable word
// was already played this round), redraw the pool once (seeded) and let
// the caller tell the player "The Rot relents — the letters shift."
// Returns the (possibly redrawn) pool, or null if the pool was fine.
export function ensurePlayable(pool, rng, isPlayable, mutate, excludeLetter = null) {
  const playable = formableScored(pool).some((e) => isPlayable(e.w));
  if (playable) return null;
  let attempt = drawPool(rng, excludeLetter);
  if (mutate) attempt = mutate(attempt);
  return ensureMinWord(attempt, rng, 3, excludeLetter);
}

export { canForm };
