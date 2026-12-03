// codex.js — §10 Word Discovery Collection + NPC gallery, localStorage
// persistence with try/catch + in-memory fallback (never crashes).
import { EVOLUTION_GLOSSARY, RECIPES } from './evolutions.js';
import { wordRank } from './words.js';

export const CODEX_KEY = 'wordrot.codex.v1';
export const GALLERY_KEY = 'wordrot.gallery.v1';
export const SETTINGS_KEY = 'wordrot.settings.v1';

const ELEMENTAL = ['FIRE', 'WATER', 'EARTH', 'AIR', 'ASH', 'ICE', 'STEAM'];
const CELESTIAL = ['MOON', 'STAR', 'SUN', 'NIGHT', 'LIGHT'];
const DARK = ['GHOST', 'WITCH', 'CURSE', 'ROT', 'DEAD', 'BLOOD', 'SHADOW'];

export function rarityFor(word, rank) {
  if (word.length >= 8) return 'Mythic';
  if (rank > 0 && rank <= 10000) return 'Common';
  if (rank > 0 && rank <= 30000) return 'Uncommon';
  if (rank > 0) return 'Rare';
  return 'Uncommon';
}

export function categoryFor(word) {
  if (ELEMENTAL.some((p) => word.includes(p))) return 'Elemental';
  if (CELESTIAL.some((p) => word.includes(p))) return 'Celestial';
  if (DARK.some((p) => word.includes(p))) return 'Dark';
  return 'Mundane';
}

export function definitionFor(word, round) {
  if (EVOLUTION_GLOSSARY[word]) return EVOLUTION_GLOSSARY[word];
  return `A word of the Last Dictionary, first spoken in round ${round}.`;
}

// NPC gallery pages (§10): 33 pages. name, symbol, lore (English).
export const GALLERY = [
  { id: 'keeper', name: 'The Keeper', symbol: 'open dictionary',
    lore: 'Tends the last dictionary as its words rot away. His hood is woven from dictionary pages; his face hides behind a floating open book.' },
  { id: 'hanged-man', name: 'The Hanged Man', symbol: 'inverted figure',
    lore: 'He hangs upside down from a wooden beam and presides over every boss round. He has seen the end of every word, and he is still swinging.' },
  { id: 'mute', name: 'The Silenced One', symbol: 'bound mouth',
    lore: 'An old monk whose mouth is bound in cloth; his whispers are heard inside your head, never aloud. He gathers the seven sentences he once spoke.' },
  { id: 'thief', name: 'The Name-Eater', symbol: 'horned mask',
    lore: 'A horned mask that erases names from the memory of whole towns. It steals your letters the way it steals people\'s names.' },
  { id: 'repeater', name: 'The Cage Keeper', symbol: 'open birdcage',
    lore: 'He keeps a bird that mimics the voices of the dead, and the bird repeats everything it hears. Words spoken twice belong to the cage.' },
  { id: 'editor', name: 'The Walking Book', symbol: 'coverless book',
    lore: 'A body covered in living writing that rewrites itself every day. It edits your letters while you are still holding them.' },
  { id: 'forgotten', name: 'The Faceless Widow', symbol: 'empty mirror',
    lore: 'A hooded woman with a flat, empty mirror for a face, searching for her husband\'s true name. Her mirror stays empty — nothing is ever reflected in it.' },
  { id: 'merchant-shadow', name: 'The Shadow Peddler', symbol: 'black bottle',
    lore: 'He sells human shadows in black bottles; every buyer walks away a little lighter. Your shadow is worth more than you think.' },
  { id: 'merchant-bone', name: 'The Bone Oracle', symbol: 'branching bone',
    lore: 'She reads fortunes from bones that change shape as she holds them. The bones never lie — they only change their minds.' },
  { id: 'merchant-doll', name: 'The Doll Seller', symbol: 'mouthless doll',
    lore: 'Every doll she sells is named after someone still living, and none of them has a mouth. She never says what happens when a doll is bought.' },
  { id: 'merchant-bird', name: 'The Bird Apothecary', symbol: 'bird beak',
    lore: 'He brews medicines from things no book records as plants. The beak is not a mask.' },
  { id: 'merchant-photo', name: 'The Photo Collector', symbol: 'burning photo',
    lore: 'He buys family photographs; one face vanishes from them every night. He pays well, and never explains why.' },
  { id: 'merchant-teeth', name: 'The Lord of Teeth', symbol: 'gold tooth',
    lore: 'He sells human teeth that grant wishes, and his own smile is pure gold. Every wish costs exactly one tooth.' },
  { id: 'merchant-candle', name: 'The Candle Seller', symbol: 'eyed candle',
    lore: 'Her candles burn only when someone is lying. The flame has an eye, and it is always watching.' },
  { id: 'eye-tailor', name: 'The Eye Tailor', symbol: 'needle and eye',
    lore: 'He sews eyes into coats, and coats into people. A word for an eye is a fair trade.' },
  { id: 'second-counter', name: 'The Second Counter', symbol: 'backwards watch',
    lore: 'He counts the seconds until everyone dies, and he is never wrong. He only tells you once.' },
  { id: 'mother-keys', name: 'Mother of Keys', symbol: 'ring of keys',
    lore: 'She keeps the keys to doors that were never built. One of them opens a room you have not lived in yet.' },
  { id: 'rain-child', name: 'The Rain Child', symbol: 'small cloud',
    lore: 'It only rains over her. She carries an umbrella too big for her body and a cloud too small for the sky.' },
  { id: 'empty-cradle', name: 'The Empty Cradle', symbol: 'rocking cradle',
    lore: 'The cradle rocks itself in a room with no wind. It weeps ink when it is rocked, and it remembers every child it never held.' },
  { id: 'long-neck', name: 'The Long Neck', symbol: 'unfolding neck',
    lore: 'His neck unfolds, joint by joint, toward whatever he has lost. He fetched your hat from a place hats do not go.' },
  { id: 'porcelain-man', name: 'The Porcelain Man', symbol: 'cracked cheek',
    lore: 'He dropped a piece of himself. It is small and white, and it is still looking for him.' },
  { id: 'two-shadows', name: 'The Woman of Two Shadows', symbol: 'second shadow',
    lore: 'One shadow is hers. The other is negotiating. Both of them follow her home.' },
  { id: 'wick-child', name: 'The Wick Child', symbol: 'candle flame',
    lore: 'A candle burns where his head should be. The flame leans toward whoever is warmest.' },
  { id: 'blind-librarian', name: 'The Blind Librarian', symbol: 'blank page',
    lore: 'He reads with his fingers. The books read him back. He knows every page of the dictionary by touch.' },
  { id: 'well-fisher', name: 'The Well Fisher', symbol: 'fishing line',
    lore: 'He fishes from a well that is deeper than the ground. The well gives back what it takes. Eventually.' },
  { id: 'ninth-hand', name: 'The Ninth Hand', symbol: 'nine hands',
    lore: 'Nine hands wave from one sleeve, out of turn. Count them correctly and he pays. Count wrong and he keeps the difference.' },
  { id: 'uninvited-guest', name: 'The Uninvited Guest', symbol: 'doorless doorway',
    lore: 'She has lived in your house for years. You simply never noticed. The doorway she uses has no door.' },
  { id: 'telephone-child', name: 'The Telephone Child', symbol: 'dead phone',
    lore: 'He answers a phone that has been dead for years. It is always your own voice on the line.' },
  { id: 'buried-wing', name: 'The Buried Wing', symbol: 'feathered shadow',
    lore: 'Beneath the floorboards, something feathered is trying to get out. The flapping grows louder when you dig.' },
  { id: 'painter-emptiness', name: 'The Painter of Emptiness', symbol: 'empty frame',
    lore: 'His frame is empty. His brush moves anyway. Sit for him, and the portrait appears later — when you are not looking.' },
  { id: 'forgotten-king', name: 'The Forgotten King', symbol: 'cracked crown',
    lore: 'A king sits on a throne of broken words. His kingdom cracked with his crown, and only a Keeper can mend either.' },
  { id: 'curtain', name: 'The One Behind the Curtain', symbol: 'watching eyes',
    lore: 'It does not speak. It watches. The curtain never moves — but the eyes behind it follow you everywhere.' },
  { id: 'bearer', name: 'The Bearer of a Thousand Names', symbol: 'changing mask',
    lore: 'He wears a thousand masks and answers to a thousand names. He buys nothing, and pays for everything.' },
];

export const MERCHANT_GALLERY_IDS = [
  'merchant-shadow', 'merchant-bone', 'merchant-doll', 'merchant-bird',
  'merchant-photo', 'merchant-teeth', 'merchant-candle',
];

export class Codex {
  // storage: null (in-memory only, e.g. shot mode) or window.localStorage.
  // opts.storageUnavailable: true when the browser has no usable storage
  // at all (window.localStorage === null/undefined, m1) — distinct from
  // shot mode, which passes null deliberately and must NOT show the
  // "will not be saved" notice. When storage is unavailable the game
  // still runs with an in-memory codex and shows the one-time notice.
  constructor(storage, opts = {}) {
    this.storage = storage || null;
    this.words = {}; // WORD -> {rarity, category, def, round, run}
    this.gallery = new Set();
    this.failed = !!opts.storageUnavailable;
    this.load();
  }
  _read(key) {
    if (!this.storage) return null;
    try { return this.storage.getItem(key); } catch { this.failed = true; return null; }
  }
  _write(key, value) {
    if (!this.storage) return;
    try { this.storage.setItem(key, value); }
    catch { this.failed = true; }
  }
  load() {
    try {
      const w = this._read(CODEX_KEY);
      if (w) this.words = JSON.parse(w);
      const g = this._read(GALLERY_KEY);
      if (g) this.gallery = new Set(JSON.parse(g));
    } catch { this.failed = true; }
  }
  save() {
    this._write(CODEX_KEY, JSON.stringify(this.words));
    this._write(GALLERY_KEY, JSON.stringify([...this.gallery]));
  }
  has(word) { return !!this.words[word]; }
  // Returns true if this was a NEW discovery.
  addWord(word, round, runId, forceRarity) {
    if (this.words[word]) return false;
    const rank = wordRank(word);
    const rarity = forceRarity || rarityFor(word, rank);
    this.words[word] = {
      rarity, category: categoryFor(word),
      def: definitionFor(word, round), round, run: runId,
    };
    this.save();
    return true;
  }
  addEvolution(result, round, runId) {
    return this.addWord(result, round, runId, 'Mythic');
  }
  unlockGallery(id) {
    if (!this.gallery.has(id)) { this.gallery.add(id); this.save(); }
  }
  hasGallery(id) { return this.gallery.has(id); }
  wordCount() { return Object.keys(this.words).length; }
  wordsBy(filter) {
    return Object.entries(this.words)
      .filter(([, v]) => !filter || !filter.rarity || v.rarity === filter.rarity)
      .filter(([, v]) => !filter || !filter.category || v.category === filter.category)
      .sort((a, b) => a[0].localeCompare(b[0]));
  }
  revealedRecipes(firedResults) {
    return RECIPES.filter((r) => !firedResults.has(r.result));
  }
}

export function loadSettings(storage) {
  try {
    const raw = storage && storage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
export function saveSettings(storage, settings) {
  try { storage && storage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* silent */ }
}
