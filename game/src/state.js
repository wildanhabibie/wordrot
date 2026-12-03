// state.js — run/round flow, timer, coins, edge-case guards (§3, §5, §8, §11).
import { RNG, VOWELS } from './random.js';
import { hasWord, canForm, firstFormable } from './words.js';
import { scoreWord, comboMultiplier } from './scoring.js';
import { jokerById, shopOffers, firstShopOffers, rerollOffers, REROLL_COST, SELL_REFUND, CONSUMABLES, consumableById, SIXTH_SLOT_COST } from './jokers.js';
import { checkEvolutions, nearRecipe, nearMessage, RECIPES, EVOLUTION_SCORE_BONUS, EVOLUTION_COIN_BONUS, whisperRecipes } from './evolutions.js';
import {
  bossForRound, roundTarget, drawPool, applyMute, thiefSteal, editorEdit,
  ensureMinWord, ensureMinScore, ensureRichPool, ensurePlayable, isRepeaterBanned,
} from './bosses.js';
import {
  ENCOUNTERS, SPECIAL_KING, SPECIAL_CURTAIN, BEARER_CAMEO, rollEncounter,
} from './encounters.js';
import { Codex } from './codex.js';

export const MERCHANTS = [
  { id: 'merchant-shadow', name: 'The Shadow Peddler', asset: 'merchant-shadow-peddler', flavor: '"Shadows, bottled fresh. Yours is looking a little heavy."' },
  { id: 'merchant-bone', name: 'The Bone Oracle', asset: 'merchant-bone-oracle', flavor: '"The bones say you will buy something. The bones are usually right."' },
  { id: 'merchant-doll', name: 'The Doll Seller', asset: 'merchant-doll-seller', flavor: '"Every doll is named after someone still living. Yours, perhaps."' },
  { id: 'merchant-bird', name: 'The Bird Apothecary', asset: 'merchant-bird-apothecary', flavor: '"A tonic for the tongue. It tastes of feathers and secrets."' },
  { id: 'merchant-photo', name: 'The Photo Collector', asset: 'merchant-photo-collector', flavor: '"I pay well for photographs. One face per night, no more."' },
  { id: 'merchant-teeth', name: 'The Lord of Teeth', asset: 'merchant-teeth', flavor: '"A tooth for a wish, Keeper. My smile is pure gold for a reason."' },
  { id: 'merchant-candle', name: 'The Candle Seller', asset: 'merchant-candle-seller', flavor: '"This candle burns only when someone lies. Try it on your words."' },
];

export function freshPending() {
  return { targetMult: 1, extraTime: 0, comboStart: 0, comboWindow: 12, startScore: 0,
    redrawPool: false, banishedLetter: null };
}

export class GameState {
  constructor(codex, opts = {}) {
    this.codex = codex;
    this.shotMode = !!opts.shotMode; // staged screenshots: frozen timer, no storage writes
    this.frozen = false; // timer frozen (shot mode)
    this.seed = 1;
    this.rng = new RNG(1);
    this.phase = 'title'; // title | howto | arena | shop | encounter | codex | gameover
    this.returnTo = 'title'; // where codex/how-to returns
    this.round = 0;
    this.boss = null;
    this.pool = [];
    this.currentWord = []; // [{idx, letter}]
    this.roundScore = 0;
    this.target = 0;
    this.timeLeft = 0;
    this.timeLimit = 75;
    this.coins = 0;
    this.jokers = []; // owned joker ids, in §6 table order
    this.maxJokerSlots = 5;
    this.playedThisRound = []; // words this round (for repeat rule)
    this.playedThisRoundCount = {};
    this.playedThisRun = new Set();
    this.evolutionsFired = new Set();
    this.revealedRecipes = [];
    this.pending = freshPending();
    this.comboIndex = 0;
    this.lastValidAtMs = null;
    this.graveArmed = false;
    this.shopOffers = [];
    this.merchant = null;
    this.bearerCameo = false;
    this.encounter = null;
    this.usedEncounters = new Set();
    this.stats = this.freshStats();
    this.gameOver = null; // {win, reason}
    this.inputLocked = false;
    this.lastFeedback = null;
    this.specialKing = null; // SPECIAL_KING pending choice on game over
    this.specialCurtain = false;
    this.endless = false;
    this.shopRerolls = 0;
    this.shopCount = 0; // M9: the first shop of a run is weighted
    this.boughtConsumables = new Set(); // M1: once per shop visit each
    this.slotBought = false; // M1: 6th slot, once per run
    this.pendingSwap = null; // M9: offer id awaiting a retire choice
    this.pendingBanish = false; // M1: banish bought, letter not yet chosen
    this.nearRecipes = []; // recipe results with one component played (M2)
    this.whisperHints = []; // M2: recipes a component of is formable now
    this.roundHistory = []; // M3: per-round record for the game-over panel
    this._poolMutate = null; // re-applies this round's boss pool mutation
  }

  freshStats() {
    return {
      roundsCleared: 0, wordsPlayed: 0, bestWord: '', bestScore: 0,
      evolutionsFound: 0, coinsEarned: 0, newCodex: 0, maxRound: 0,
    };
  }

  hasJoker(id) { return this.jokers.includes(id); }
  jokerCount() { return this.jokers.length; }

  addCoins(n) {
    this.coins = Math.max(0, this.coins + n);
    if (n > 0) this.stats.coinsEarned += n;
  }

  grantFreeJoker(tier) {
    const free = this.jokers.length < this.maxJokerSlots;
    const unowned = ['vowel-merchant', 'grave-digger', 'twin-tongue', 'hoarder']
      .filter((id) => !this.hasJoker(id));
    if (free && unowned.length) {
      const id = this.rng.pick(unowned);
      this.jokers.push(id);
      this.jokers.sort((a, b) => jokerOrder(a) - jokerOrder(b));
      return { granted: id };
    }
    this.addCoins(10);
    return { granted: null, coins: 10 };
  }

  revealRecipes(n) {
    const todo = RECIPES.filter((r) => !this.evolutionsFired.has(r.result)).slice(0, n);
    this.revealedRecipes = todo.map((r) => r.result);
    return this.revealedRecipes;
  }

  // --- Run / round flow ----------------------------------------------------
  startRun(seed) {
    this.seed = seed >>> 0;
    this.rng = new RNG(this.seed);
    this.round = 0;
    this.coins = 0;
    this.jokers = [];
    this.maxJokerSlots = 5;
    this.playedThisRun = new Set();
    this.evolutionsFired = new Set();
    this.nearRecipes = [];
    this.whisperHints = [];
    this.roundHistory = [];
    this.revealedRecipes = [];
    this.usedEncounters = new Set();
    this.pending = freshPending();
    this.stats = this.freshStats();
    this.gameOver = null;
    this.specialKing = null;
    this.specialCurtain = false;
    this.endless = false;
    this.shopCount = 0;
    this.slotBought = false;
    this.pendingSwap = null;
    this.pendingBanish = false;
    this.codex.unlockGallery('keeper');
    this.codex.unlockGallery('hanged-man');
    this.startRound(1);
  }

  startRound(r) {
    this.round = r;
    this.stats.maxRound = Math.max(this.stats.maxRound, r);
    this.boss = bossForRound(r);
    this.phase = 'arena';
    this.currentWord = [];
    this.roundScore = this.pending.startScore || 0;
    this.playedThisRound = [];
    this.playedThisRoundCount = {};
    this.comboIndex = this.pending.comboStart || 0;
    this.lastValidAtMs = null;
    this.graveArmed = false;
    // Target: curve, boss x1.25 (+15%/cycle), Rotkeeper +15%, encounter mods.
    let t = roundTarget(r, this.hasJoker('rotkeeper'));
    t = Math.round(t * this.pending.targetMult);
    this.target = t;
    this.timeLimit = (r % 5 === 0 ? 90 : 75) + this.pending.extraTime;
    this.timeLeft = this.timeLimit;
    // M1 consumables bought last shop apply to THIS round's pool.
    const banish = this.pending.banishedLetter;
    const redraw = this.pending.redrawPool;
    this._banishedLetter = banish;
    this.pending = freshPending();
    // Pool: draw, boss mutations, minimum-word guarantee, then the
    // minimum-attainable-score guarantee for boss rounds (C1): the oracle
    // bound of the pool must clear target x 1.1, else redraw (seeded).
    let pool = drawPool(this.rng, banish);
    if (redraw) pool = drawPool(this.rng, banish); // POOL REDRAW: fresh letters
    this._poolMutate = null;
    if (this.boss && this.boss.id === 'mute') {
      this._poolMutate = (p) => applyMute(p, this.rng, banish);
      pool = this._poolMutate(pool);
    }
    if (this.boss && this.boss.id === 'thief') {
      this._poolMutate = (p) => thiefSteal(p, this.rng);
      pool = this._poolMutate(pool);
    }
    pool = ensureMinWord(pool, this.rng, 3, banish);
    if (this.boss) {
      const g = ensureMinScore(pool, this.rng, this.target, this._poolMutate, banish);
      pool = g.pool;
      this.oracleGuarantee = { bound: g.bound, attempts: g.attempts, passed: g.passed };
    } else {
      // §2 long-word floor (M-N1): every non-boss pool offers at least 3
      // formable words of 6+ letters, so the time economy and the King
      // always have something to work with.
      const rich = ensureRichPool(pool, this.rng, this._poolMutate, banish);
      pool = rich.pool;
      this.oracleGuarantee = null;
    }
    this.pool = pool;
    this.inputLocked = false;
    // M2 whisper line: recipes the player can start RIGHT NOW from this
    // pool, named before any component is played.
    this.whisperHints = whisperRecipes(this.pool, this.playedThisRun, this.evolutionsFired);
    if (this.boss) this.codex.unlockGallery(this.boss.id);
  }

  // --- Timer ----------------------------------------------------------------
  tick(dtSeconds) {
    if (this.phase !== 'arena' || this.frozen || this.shotMode) return;
    if (this.gameOver) return;
    const drain = this.hasJoker('rotkeeper') ? 0.8 : 1;
    this.timeLeft -= dtSeconds * drain;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endRun(false, 'The Rot wins — time ran out.');
    }
  }

  comboWindowMs() { return (this.pending.comboWindow || 8) * 1000; }

  // --- Word submission (§4, §11) --------------------------------------------
  submitWord(word, usedIdx, nowMs) {
    if (this.phase !== 'arena' || this.inputLocked || this.gameOver) {
      return { ok: false, msg: '' };
    }
    const W = (word || '').toUpperCase();
    if (W.length < 3) return { ok: false, msg: 'Too short — words need 3 letters or more' };
    if (!canForm(W, this.pool)) {
      this.onReject();
      return { ok: false, msg: 'Not enough letters', highlight: true };
    }
    if (this.boss && this.boss.id === 'repeater' && isRepeaterBanned(W, this.playedThisRound)) {
      this.onReject();
      this.timeLeft = Math.max(0, this.timeLeft - 3);
      return { ok: false, msg: 'The bird repeats it back — banned', timePenalty: 3 };
    }
    if (!hasWord(W)) {
      this.onReject();
      return { ok: false, msg: 'Not in the dictionary' };
    }
    // Valid word.
    const now = nowMs == null ? performance.now() : nowMs;
    if (this.lastValidAtMs != null && now - this.lastValidAtMs <= this.comboWindowMs()) {
      this.comboIndex = Math.min(this.comboIndex + 1, 6);
    } else if (this.lastValidAtMs == null) {
      // First word of the round keeps the pending comboStart index.
    } else {
      this.comboIndex = 0;
    }
    this.lastValidAtMs = now;
    const repeatCount = this.playedThisRoundCount[W] || 0;
    const res = scoreWord(W, {
      comboIndex: this.comboIndex,
      jokers: this.jokers,
      inCodex: this.codex.has(W),
      firstWordOfRound: this.playedThisRound.length === 0,
      neverPlayedThisRun: !this.playedThisRun.has(W),
      graveArmed: this.graveArmed,
      repeatCount,
      bossId: this.boss ? this.boss.id : null,
    });
    this.graveArmed = false;
    this.roundScore += res.score;
    this.addCoins(res.coins);
    // M-N1 (FIX-GAME-2): time earned by long words BANKS above the round
    // limit (up to +30 s) instead of evaporating against a full clock —
    // a slow player who spends the early round on long words keeps that
    // time for the late round, when the target is steepest.
    if (res.timeBonus) this.timeLeft = Math.min(this.timeLimit + 30, this.timeLeft + res.timeBonus);
    this.playedThisRound.push(W);
    this.playedThisRoundCount[W] = repeatCount + 1;
    this.playedThisRun.add(W);
    this.stats.wordsPlayed++;
    if (res.score > this.stats.bestScore) { this.stats.bestScore = res.score; this.stats.bestWord = W; }
    const isNew = this.codex.addWord(W, this.round, this.seed);
    if (isNew) this.stats.newCodex++;
    // Evolutions (§7): +250 score, +25 coins per recipe completed (M2).
    const fired = checkEvolutions(this.playedThisRun, this.evolutionsFired);
    let evolution = null;
    let evolutionDouble = 0;
    for (const recipe of fired) {
      this.evolutionsFired.add(recipe.result);
      this.codex.addEvolution(recipe.result, this.round, this.seed);
      this.stats.evolutionsFound++;
      this.stats.newCodex++;
      this.roundScore += EVOLUTION_SCORE_BONUS;
      this.addCoins(EVOLUTION_COIN_BONUS);
      // M2 (FIX-GAME-2): the completing word counts DOUBLE toward the
      // round target — its own score again, on top of the +250. An
      // evolution is now worth hunting even for a score-maximiser.
      // (Once per word, even if one word fires several recipes.)
      if (evolutionDouble === 0 && evolution === null) { evolutionDouble = res.score; this.roundScore += res.score; }
      evolution = recipe; // last one fired (usually only one)
    }
    // Evolution near-hint (M2): one component played, the other still
    // unplayed this run — tempt the player toward the recipe.
    let evolutionNear = null;
    if (!evolution) {
      const near = nearRecipe(this.playedThisRun, this.evolutionsFired, W);
      if (near) {
        evolutionNear = { recipe: near.recipe, other: near.other,
          msg: nearMessage(W, near.other) };
        if (!this.nearRecipes.includes(near.recipe.result)) this.nearRecipes.push(near.recipe.result);
      }
    }
    // Boss pool mutations after a valid word.
    let poolChanged = null;
    if (this.boss && this.boss.id === 'thief') {
      const before = this.pool.slice();
      this.pool = ensureMinWord(thiefSteal(this.pool, this.rng), this.rng, 3, this._banishedLetter);
      poolChanged = { kind: 'thief', before, after: this.pool.slice() };
    } else if (this.boss && this.boss.id === 'editor') {
      const before = this.pool.slice();
      this.pool = ensureMinWord(editorEdit(this.pool, this.rng, usedIdx || [], this._banishedLetter), this.rng, 3, this._banishedLetter);
      poolChanged = { kind: 'editor', before, after: this.pool.slice() };
    }
    if (poolChanged) {
      const released = this.revalidateCurrentWord();
      poolChanged.released = released;
    }
    // Zero-playable safety net (C2): on Repeater rounds, if every formable
    // word was already played this round, redraw the pool once (seeded)
    // and tell the player the Rot relents. Other rounds always have a
    // legal move (repeats score x0.5), so the check is Repeater-only.
    let poolRedrawn = null;
    if (!this.gameOver && this.boss && this.boss.id === 'repeater') {
      const redrawn = ensurePlayable(this.pool, this.rng,
        (w) => !this.playedThisRound.includes(w), this._poolMutate, this._banishedLetter);
      if (redrawn) {
        this.pool = redrawn;
        this.currentWord = [];
        poolRedrawn = { kind: 'relent', after: this.pool.slice() };
        poolChanged = poolChanged || poolRedrawn;
      }
    }
    this.currentWord = [];
    // Whisper hints refresh after every pool change (thief/editor steal
    // or rewrite letters the hints named).
    if (!this.gameOver) {
      this.whisperHints = whisperRecipes(this.pool, this.playedThisRun, this.evolutionsFired);
    }
    // Round clear?
    let cleared = false;
    if (this.roundScore >= this.target) {
      cleared = true;
      this.clearRound();
    }
    return {
      ok: true, word: W, score: res.score, coins: res.coins,
      timeBonus: res.timeBonus, notes: res.notes, evolution, evolutionNear,
      evolutionDouble,
      combo: comboMultiplier(this.comboIndex), cleared, poolChanged, poolRedrawn,
    };
  }

  onReject() {
    this.comboIndex = 0;
    this.lastValidAtMs = null;
    this.graveArmed = true;
  }

  // After a pool mutation, drop selected tiles that no longer match the pool
  // (stolen, or edited by The Editor) and re-index the rest (§11.6/§11.7).
  // Returns the released tile indices (for UI flash).
  revalidateCurrentWord() {
    const released = [];
    const kept = [];
    for (const sel of this.currentWord) {
      if (this.pool[sel.idx] !== sel.letter) released.push(sel.idx);
      else kept.push(sel);
    }
    this.currentWord = kept;
    return released;
  }

  // --- Round clear / shop / encounter ---------------------------------------
  clearRound() {
    const timeBonus = Math.floor(this.timeLeft / 3);
    this.addCoins(timeBonus);
    this.stats.roundsCleared++;
    // M3: keep a per-round record for the game-over run-history panel.
    this.roundHistory.push({
      round: this.round, score: this.roundScore, target: this.target,
      words: this.playedThisRound.length, coins: this.coins,
      boss: this.boss ? this.boss.name : null,
    });
    if (this.round === 25 && !this.endless) {
      this.endRun(true, 'THE DICTIONARY ENDURES');
      return;
    }
    this.openShop();
  }

  openShop() {
    this.phase = 'shop';
    this.merchant = this.rng.pick(MERCHANTS);
    this.codex.unlockGallery(this.merchant.id);
    // The Bearer of a Thousand Names (44) sometimes browses the shop.
    this.bearerCameo = this.rng.float() < 0.25;
    if (this.bearerCameo) this.codex.unlockGallery('bearer');
    // M9: the FIRST shop of a run is weighted — no Curse, and a strong
    // opener is guaranteed among the 3 offers. The Curse is held back
    // until the 4th shop in later visits too (a new player cannot yet
    // judge a run-defining trap).
    this.shopOffers = this.shopCount === 0
      ? firstShopOffers(this.rng, this.jokers)
      : shopOffers(this.rng, this.jokers, this.shopCount >= 3);
    this.shopCount++;
    this.shopNumber = this.shopCount; // 1-based visit number (Curse from #4)
    this.shopBought = false;
    this.shopRerolls = 0;
    this.boughtConsumables = new Set();
    this.pendingSwap = null;
    this.pendingBanish = false;
  }

  // Shop reroll (M1/M9): 10 coins, fresh 3 seeded offers, repeatable.
  rerollShop() {
    if (this.phase !== 'shop') return { ok: false, msg: 'Not in the shop' };
    if (this.coins < REROLL_COST) return { ok: false, msg: 'Not enough coins to reroll' };
    const fresh = rerollOffers(this.rng, this.jokers, this.shopOffers.map((o) => o.id), (this.shopNumber || 1) >= 4);
    if (!fresh.length) return { ok: false, msg: 'No other jokers to offer' };
    this.coins -= REROLL_COST;
    this.shopOffers = fresh;
    this.shopRerolls++;
    return { ok: true, offers: fresh };
  }

  // Sell an owned joker (M1/M9): 8 coins back, frees the slot. Selling
  // does not reset the one-buy-per-visit limit.
  sellJoker(id) {
    if (this.phase !== 'shop') return { ok: false, msg: 'Not in the shop' };
    const i = this.jokers.indexOf(id);
    if (i < 0) return { ok: false, msg: 'You do not own that joker' };
    const joker = jokerById(id);
    this.jokers.splice(i, 1);
    this.addCoins(SELL_REFUND);
    return { ok: true, joker };
  }

  buyJoker(id) {
    const joker = jokerById(id);
    if (!joker) return { ok: false, msg: 'No such joker' };
    if (this.shopBought) return { ok: false, msg: 'Already bought this visit' };
    if (!this.shopOffers.find((o) => o.id === id)) return { ok: false, msg: 'Not on offer' };
    if (this.coins < joker.price) return { ok: false, msg: 'Not enough coins' };
    // M9 swap-at-full-slots: a full hand can still take the offered joker
    // by retiring one owned joker (no refund). The UI opens the picker;
    // the purchase completes in swapJoker().
    if (this.jokers.length >= this.maxJokerSlots) {
      this.pendingSwap = id;
      return { ok: false, swap: true, msg: 'Joker slots full — choose one to retire' };
    }
    this.coins -= joker.price;
    this.jokers.push(id);
    this.jokers.sort((a, b) => jokerOrder(a) - jokerOrder(b));
    this.shopOffers = this.shopOffers.filter((o) => o.id !== id);
    this.shopBought = true;
    return { ok: true, joker };
  }

  // M9: complete a swap purchase — retire `retireId`, take the offered
  // joker named by pendingSwap. No refund for the retired joker.
  swapJoker(retireId) {
    if (!this.pendingSwap) return { ok: false, msg: 'No swap in progress' };
    const offerId = this.pendingSwap;
    const joker = jokerById(offerId);
    const i = this.jokers.indexOf(retireId);
    if (!joker || i < 0) { this.pendingSwap = null; return { ok: false, msg: 'Cannot swap that joker' }; }
    if (this.coins < joker.price) { this.pendingSwap = null; return { ok: false, msg: 'Not enough coins' }; }
    const retired = jokerById(retireId);
    this.coins -= joker.price;
    this.jokers.splice(i, 1, offerId);
    this.jokers.sort((a, b) => jokerOrder(a) - jokerOrder(b));
    this.shopOffers = this.shopOffers.filter((o) => o.id !== offerId);
    this.shopBought = true;
    this.pendingSwap = null;
    return { ok: true, joker, retired };
  }

  cancelSwap() { this.pendingSwap = null; }

  // M1 consumables: one of each per shop visit, effects apply next round.
  buyConsumable(id) {
    if (this.phase !== 'shop') return { ok: false, msg: 'Not in the shop' };
    const c = consumableById(id);
    if (!c) return { ok: false, msg: 'No such item' };
    if (this.boughtConsumables.has(id)) return { ok: false, msg: 'Already bought this visit' };
    if (this.coins < c.price) return { ok: false, msg: 'Not enough coins' };
    this.coins -= c.price;
    this.boughtConsumables.add(id);
    if (id === 'redraw') { this.pending.redrawPool = true; return { ok: true, consumable: c }; }
    if (id === 'time10') { this.pending.extraTime += 10; return { ok: true, consumable: c }; }
    if (id === 'golden-page') {
      this.revealRecipes(3);
      this.pending.startScore += 50;
      return { ok: true, consumable: c };
    }
    // Banish: the player picks the letter in the shop (chooseBanishLetter).
    this.pendingBanish = true;
    return { ok: true, consumable: c, needsLetter: true };
  }

  // M1: pick the letter to banish from the next round's pool. `letter`
  // must be one of the just-finished round's pool letters.
  chooseBanishLetter(letter) {
    if (!this.pendingBanish) return { ok: false, msg: 'No banish to choose' };
    const L = (letter || '').toUpperCase();
    if (!this.pool.includes(L)) return { ok: false, msg: 'That letter is not in the pool' };
    this.pending.banishedLetter = L;
    this.pendingBanish = false;
    return { ok: true, letter: L };
  }

  // M1: 6th joker slot, 100 coins, once per run (never past 6 — the Long
  // Neck encounter can also raise the cap, and the two do not stack).
  buySixthSlot() {
    if (this.phase !== 'shop') return { ok: false, msg: 'Not in the shop' };
    if (this.slotBought) return { ok: false, msg: 'The 6th slot is already yours' };
    if (this.maxJokerSlots >= 6) return { ok: false, msg: 'Your hand already holds 6 jokers' };
    if (this.coins < SIXTH_SLOT_COST) return { ok: false, msg: 'Not enough coins' };
    this.coins -= SIXTH_SLOT_COST;
    this.maxJokerSlots = 6;
    this.slotBought = true;
    return { ok: true };
  }

  skipShop() {
    if (this.phase !== 'shop') return;
    // M1: a banish bought but never given a letter banishes the most
    // common letter of the just-finished pool instead of fizzling.
    if (this.pendingBanish) {
      const counts = {};
      for (const L of this.pool) counts[L] = (counts[L] || 0) + 1;
      const letter = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
      this.pending.banishedLetter = letter;
      this.pendingBanish = false;
    }
    this.pendingSwap = null;
    const nextRound = this.round + 1;
    // Boss rounds are followed by Shop only (§3).
    if (this.boss) { this.startRound(nextRound); return; }
    const enc = rollEncounter(this.rng, nextRound, this.usedEncounters);
    if (enc) {
      this.encounter = enc;
      this.usedEncounters.add(enc.id);
      this.codex.unlockGallery(enc.id);
      this.phase = 'encounter';
    } else {
      this.startRound(nextRound);
    }
  }

  chooseEncounter(choiceIdx) {
    if (this.phase !== 'encounter' || !this.encounter) return null;
    const choice = this.encounter.choices[choiceIdx];
    if (!choice) return null;
    choice.apply(this);
    const enc = this.encounter;
    this.encounter = null;
    this.startRound(this.round + 1);
    return { encounter: enc, choice };
  }

  // --- Run end ----------------------------------------------------------------
  endRun(win, reason) {
    this.phase = 'gameover';
    this.gameOver = { win, reason };
    this.inputLocked = true;
    // Special end-of-run encounters (§9): run reached round 10+.
    if (this.stats.maxRound >= 10) {
      this.specialKing = SPECIAL_KING;
      this.codex.unlockGallery('forgotten-king');
      this.specialCurtain = true;
      this.codex.unlockGallery('curtain');
    }
  }

  chooseSpecialKing(choiceIdx) {
    if (!this.specialKing) return null;
    const choice = this.specialKing.choices[choiceIdx];
    if (!choice) return null;
    choice.apply(this);
    const done = this.specialKing;
    this.specialKing = null;
    return { special: done, choice };
  }

  continueEndless() {
    if (!this.gameOver || !this.gameOver.win) return;
    this.endless = true;
    this.gameOver = null;
    this.startRound(26);
  }

  // Deterministic state hash for the harness (§11.13).
  stateHash() {
    const s = [
      this.seed, this.round, this.roundScore, this.target, this.coins,
      this.pool.join(''), this.jokers.join(','), this.playedThisRun.size,
      this.stats.wordsPlayed, this.evolutionsFired.size,
    ].join('|');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(16);
  }
}

// §6 table order (jokers stack multiplicatively in this order).
const JOKER_ORDER = ['king', 'curse', 'timekeeper', 'lexicon', 'vowel-merchant', 'grave-digger', 'twin-tongue', 'first-edition', 'hoarder', 'rotkeeper'];
function jokerOrder(id) { return JOKER_ORDER.indexOf(id); }

export { SPECIAL_KING, SPECIAL_CURTAIN, BEARER_CAMEO };
