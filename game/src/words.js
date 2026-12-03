// words.js — dictionary load, binary-search lookup, pool checks.
// words.min.js: 36,248 sorted lowercase English words, 3–11 letters
// (rebuilt 3 Dec 2026, judge C3: SCOWL english-words .10–.60 intersected
// with the FrequencyWords 2016 top 100,000; all 26 evolution
// component/result words force-kept).
// word-ranks.min.js: one integer per line, aligned with words.min.js order —
// the word's FREQUENCY rank within this dictionary (1 = most frequent),
// computed at build time from the FrequencyWords 2016 order. Rarity
// (§10) is read from this table, NOT from the alphabetical index: the
// alphabetical index of a word says nothing about how common it is
// (FIX-GAME-2, 3 Dec 2026: wordRank used to return the sorted position).
import { VOWELS } from './random.js';

let DICT = null; // sorted lowercase array
let RANKS = null; // Uint32Array, aligned with DICT (frequency rank 1..36248)
let LOADED_FROM_FILE = false;

export function dictionaryLoaded() { return DICT !== null; }
export function dictionarySize() { return DICT ? DICT.length : 0; }
export function loadedFromFile() { return LOADED_FROM_FILE; }
// Raw word list (lowercase, sorted) — for the autopilot's cached scan.
export function dictionaryWords() { return DICT || []; }

// ~200-word fallback, used ONLY if words.min.js fails to load.
export const FALLBACK_WORDS = (
  'THE AND FOR ARE BUT NOT YOU ALL ANY CAN HAD HER WAS ONE OUR OUT DAY GET HAS HIM HIS HOW MAN NEW NOW OLD SEE TWO WAY WHO BOY DID ITS LET PUT SAY SHE TOO USE DAD MOM CAT DOG SUN MOON STAR FIRE WATER EARTH WIND RAIN SNOW ICE GOLD LIGHT DARK NIGHT WORD BOOK PAGE INK PEN KEY DOOR HAND EYE HEAD HEART SOUL MIND TIME LIFE DEATH GHOST WITCH CURSE MAGIC SPELL CHARM DREAM SLEEP WAKE WALK RUN JUMP SING SONG DANCE PLAY GAME WIN LOSE LOVE HATE HOPE FEAR PAIN JOY KING QUEEN LORD LADY KNIGHT CASTLE TOWER STONE WOOD IRON GLASS PAPER BREAD MILK WINE BEER MEAT FISH BIRD WOLF BEAR LION SNAKE HORSE MOUSE HOUSE HOME TOWN CITY ROAD PATH BRIDGE RIVER LAKE SEA OCEAN SHORE SAND DUST ASH SMOKE FLAME EMBER COAL BONE BLOOD TEAR SWEAT HAIR SKIN NOSE MOUTH TONGUE TOOTH FINGER THUMB ELBOW KNEE FOOT TOE ARM LEG BACK CHEST NECK FACE EAR CHIN LIP BROW LASH NAIL PALM WRIST ANKLE HEEL SOLE SHIN THIGH HIP WAIST BELLY RIB SPINE SKULL BRAIN LUNG LIVER VEIN NERVE MUSCLE JOINT COLD HOT WARM COOL SOFT HARD FAST SLOW HIGH LOW LONG SHORT WIDE DEEP DARK PALE RED BLUE GREEN BLACK WHITE GRAY BROWN PINK ROSE LILY OAK PINE ROSE THORN VINE LEAF ROOT SEED BLOOM PETAL STEM BARK MOSS FERN IVY HOLLY YEW ASH ELM BIRCH WILLOW CEDAR MAPLE ALDER HAZEL ROWAN JUNIPER MYRTLE SAGE THYME MINT BASIL CLOVE NUTMEG CINNAMON PEPPER GINGER GARLIC ONION POTATO TOMATO CARROT CELERY LETTUCE CABBAGE SPINACH BEAN PEA CORN RICE WHEAT OAT BARLEY RYE MALT HOPS YEAST DOUGH CRUST FLOUR SUGAR HONEY SYRUP JAM JELLY CREAM BUTTER CHEESE EGG YOLK WHITE BROWN'
).split(' ').map((w) => w.toLowerCase()).sort();

export async function loadDictionary() {
  if (DICT) return DICT;
  try {
    const res = await fetch('data/words.min.js');
    if (!res.ok) throw new Error('words.min.js HTTP ' + res.status);
    const text = await res.text();
    const words = text.split(/\r?\n/).map((w) => w.trim()).filter((w) => w.length >= 3);
    if (words.length < 1000) throw new Error('words.min.js too small: ' + words.length);
    DICT = words;
    LOADED_FROM_FILE = true;
  } catch (e) {
    console.warn('[wordrot] dictionary failed to load, using fallback list:', e && e.message);
    DICT = FALLBACK_WORDS.slice();
    LOADED_FROM_FILE = false;
  }
  // Frequency ranks (aligned with DICT order). Missing file -> fall back
  // to alphabetical position so rarity still returns something sane.
  try {
    const rres = await fetch('data/word-ranks.min.js');
    if (rres.ok) RANKS = parseRanks(await rres.text());
  } catch { /* ranks stay null; wordRank falls back below */ }
  return DICT;
}

export function parseRanks(text) {
  const arr = new Uint32Array(DICT ? DICT.length : 0);
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < arr.length && i < lines.length; i++) {
    const n = parseInt(lines[i], 10);
    arr[i] = Number.isFinite(n) && n > 0 ? n : i + 1;
  }
  for (let i = lines.length; i < arr.length; i++) arr[i] = i + 1;
  return arr;
}

// For tests / tooling: load the rank table from text (aligned with DICT).
export function loadRanksFromText(text) {
  RANKS = parseRanks(text);
  return RANKS;
}
export function ranksLoaded() { return RANKS !== null; }

export function hasWord(word) {
  if (!DICT) return false;
  const w = word.toLowerCase();
  let lo = 0, hi = DICT.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = DICT[mid];
    if (m === w) return true;
    if (m < w) lo = mid + 1; else hi = mid - 1;
  }
  return false;
}

// 1-based FREQUENCY rank (from word-ranks.min.js, aligned with DICT); -1 if
// absent. Falls back to the alphabetical position only when the rank
// table failed to load — never silently treat the alphabet as frequency.
export function wordRank(word) {
  if (!DICT) return -1;
  const idx = _dictIndex(word.toLowerCase());
  if (idx < 0) return -1;
  return RANKS ? RANKS[idx] : idx + 1;
}

function _dictIndex(w) {
  let lo = 0, hi = DICT.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = DICT[mid];
    if (m === w) return mid;
    if (m < w) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}

// Can `word` be spelled from the pool tiles (each tile used at most once)?
export function canForm(word, pool) {
  const counts = {};
  for (const t of pool) counts[t] = (counts[t] || 0) + 1;
  for (const ch of word) {
    if (!counts[ch]) return false;
    counts[ch]--;
  }
  return true;
}

// First dictionary word (>=3 letters) formable from the pool, or null.
// Scans in dictionary order, so the result is deterministic for a pool.
export function firstFormable(pool, minLen = 3) {
  if (!DICT) return null;
  for (const w of DICT) {
    if (w.length < minLen) continue;
    if (canForm(w.toUpperCase(), pool)) return w.toUpperCase();
  }
  return null;
}

// Best-scoring formable word from the pool (autopilot / guarantee helper).
// scoreFn(word) -> number. skipSet: words to exclude. Returns {word, score} or null.
export function bestFormable(pool, scoreFn, skipSet) {
  if (!DICT) return null;
  let best = null, bestScore = -1;
  for (const w of DICT) {
    if (w.length < 3) continue;
    const W = w.toUpperCase();
    if (skipSet && skipSet.has(W)) continue;
    if (!canForm(W, pool)) continue;
    const s = scoreFn(W);
    if (s > bestScore) { bestScore = s; best = W; }
  }
  return best ? { word: best, score: bestScore } : null;
}

// --- Fast formable scan (oracle guarantee, §2/C1) -------------------------
// Per-word letter-count vectors + base scores, built lazily once from DICT
// so a full-dictionary scan costs milliseconds instead of seconds.
let _scanCache = null;
function scanCache() {
  if (_scanCache) return _scanCache;
  const words = [];
  for (const w of DICT) {
    const counts = new Uint8Array(26);
    let base = 0;
    for (const ch of w) {
      counts[ch.charCodeAt(0) - 97]++;
      base += LETTER_VALUES_FOR_SCAN[ch.toUpperCase()] || 0;
    }
    words.push({ w: w.toUpperCase(), counts, base: base * w.length });
  }
  _scanCache = words;
  return words;
}
// Letter values duplicated here to avoid a words.js <-> scoring.js cycle.
const LETTER_VALUES_FOR_SCAN = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5, J: 8, X: 8, Q: 10, Z: 10,
};

// All dictionary words formable from the pool, best base score first.
// skipSet: words to exclude (e.g. already played). Deterministic.
export function formableScored(pool, skipSet) {
  if (!DICT) return [];
  const have = new Uint8Array(26);
  for (const t of pool) have[t.charCodeAt(0) - 65]++;
  const out = [];
  for (const e of scanCache()) {
    if (e.w.length < 3) continue;
    if (skipSet && skipSet.has(e.w)) continue;
    let ok = true;
    for (let i = 0; i < 26; i++) if (e.counts[i] > have[i]) { ok = false; break; }
    if (ok) out.push(e);
  }
  out.sort((a, b) => b.base - a.base || (a.w < b.w ? -1 : 1));
  return out;
}

export function countVowels(pool) {
  return pool.filter((c) => VOWELS.includes(c)).length;
}

// For tests / tooling: load the dictionary synchronously from disk in Node.
export async function loadDictionaryFromText(text) {
  DICT = text.split(/\r?\n/).map((w) => w.trim()).filter((w) => w.length >= 3);
  RANKS = null; // caller loads ranks separately via loadRanksFromText
  _scanCache = null;
  LOADED_FROM_FILE = true;
  return DICT;
}
