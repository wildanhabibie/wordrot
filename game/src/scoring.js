// scoring.js — §1 letter values, §4 word scoring, combo ladder.
// Pure functions: no RNG, no DOM.
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

export function baseScore(word) {
  let sum = 0;
  for (const ch of word) sum += LETTER_VALUES[ch] || 0;
  return sum * word.length;
}

export function hasDoubledLetter(word) {
  for (let i = 1; i < word.length; i++) if (word[i] === word[i - 1]) return true;
  return false;
}

export function countVowelsIn(word) {
  return [...word].filter((c) => 'AEIOU'.includes(c)).length;
}

// Combo ladder §4: index 0..6 -> x1.00 / x1.25 / x1.50 / x1.75 / x2.00 /
// x2.25 / x2.50. (Cap raised from x2.00 on 3 Dec 2026, FIX-GAME-2/M-N1:
// with the cleaner dictionary the late targets need a higher ceiling,
// and a slow player who holds the 12 s combo all round earns the top
// of the ladder for it.)
export function comboMultiplier(comboIndex) {
  return 1 + 0.25 * Math.min(Math.max(comboIndex, 0), 6);
}

// Target curve §3 (re-tuned 3 Dec 2026, FIX-GAME-3/M-N5: the FIX-GAME-2
// curve let greedy 4 s/word play win 30/30 — the quadratic term rises
// 4 -> 5. If this ever strands 10 s/word play back at 0 wins, revert to
// 4 and report it instead of stacking more levers.)
// T(r) = 40 + 20(r-1) + 5(r-1)^2.
// r1=40, r2=65, r3=100, r4=145, r5=200 (boss 250), r10=625 (boss 781),
// r15=1300 (boss 1625), r20=2225 (boss 2781), r25=3400 (boss 4250).
export function targetForRound(r) {
  const d = r - 1;
  return 40 + 20 * d + 5 * d * d;
}

/**
 * Score one valid word. ctx:
 *   comboIndex (0-based streak), jokers: array of owned joker ids (in §6 table order),
 *   inCodex: bool, firstWordOfRound: bool, neverPlayedThisRun: bool,
 *   graveArmed: bool (previous word was rejected), repeatCount: times already
 *   played this round (0 = first time), bossId: null | 'forgotten' (others don't touch score)
 * Returns { score, coins, timeBonus, notes[] }.
 * Joker order applied (multiplicative, §6 table order): King, Curse, Timekeeper,
 * Lexicon, Vowel Merchant, Grave Digger, Twin Tongue, First Edition, Hoarder, Rotkeeper.
 */
export function scoreWord(word, ctx) {
  const notes = [];
  const jokers = ctx.jokers || [];
  const has = (id) => jokers.includes(id);
  let score = baseScore(word);
  const base = score;

  // §8 The Forgotten: words shorter than 5 letters score 0 (coins still granted).
  if (ctx.bossId === 'forgotten' && word.length < 5) {
    notes.push('common');
    return { score: 0, coins: 1, timeBonus: 0, notes, base };
  }

  // Combo multiplier (after base, before jokers).
  score = Math.floor(score * comboMultiplier(ctx.comboIndex || 0));

  // The Curse: A-words score 0 but grant +8 coins.
  let curse = false;
  if (has('curse') && word.includes('A')) { curse = true; score = 0; notes.push('curse'); }

  if (!curse) {
    if (has('king') && word.length >= 6) { score = Math.floor(score * 3); notes.push('king'); }
    if (has('lexicon') && ctx.neverPlayedThisRun) { score = Math.floor(score * 2); notes.push('lexicon'); }
    if (has('vowel-merchant') && countVowelsIn(word) >= 3) { score = Math.floor(score * 1.5); notes.push('vowel-merchant'); }
    if (has('grave-digger') && ctx.graveArmed) { score = Math.floor(score * 1.5); notes.push('grave-digger'); }
    if (has('twin-tongue') && hasDoubledLetter(word)) { score = Math.floor(score * 2); notes.push('twin-tongue'); }
    if (has('first-edition') && ctx.firstWordOfRound) { score = Math.floor(score * 2); notes.push('first-edition'); }
    // Collection bonus §4: a word already in the codex scores +25%.
    if (ctx.inCodex) { score = Math.floor(score * 1.25); notes.push('codex'); }
    // §11.3 repeat in the same round: echoes fade, x0.75. (Raised from
    // x0.5 on 3 Dec 2026, FIX-GAME-2/M-N1: slow players need more words
    // per round, so they hit the repeat penalty hardest; x0.75 still
    // taxes repeats without stranding a player whose pool has run dry
    // of fresh long words.)
    if ((ctx.repeatCount || 0) > 0) { score = Math.floor(score * 0.75); notes.push('echo'); }
  }

  // Coins §5: floor(score/10)+1, plus Hoarder +1 per letter.
  let coins = Math.floor(score / 10) + 1;
  if (curse) coins = 8;
  if (has('hoarder')) { coins += word.length; notes.push('hoarder'); }

  // Timekeeper: 4-letter words grant +2 s.
  let timeBonus = (has('timekeeper') && word.length === 4) ? 2 : 0;
  if (timeBonus) notes.push('timekeeper');
  // Long-word time economy (M-N1, FIX-GAME-2, 3 Dec 2026): slow, careful
  // play must be able to win — every valid word of 6+ letters grants
  // +1 s per letter beyond 5, capped at +5 s per word. Thinking in long
  // words now buys the time to think in them.
  const longBonus = word.length >= 6 ? Math.min(word.length - 5, 5) : 0;
  if (longBonus) { timeBonus += longBonus; notes.push('long+' + longBonus + 's'); }

  return { score, coins, timeBonus, notes, base };
}
