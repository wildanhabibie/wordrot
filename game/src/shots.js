// shots.js — ?shot=start|play|shop|end staging for the kit harness.
// Uses the REAL rules (state.js) + a simple greedy autopilot so every
// staged frame shows genuine gameplay. Same seed -> same frame.
// In shot mode the codex is in-memory and the timer is frozen.
import { canForm } from './words.js';
import { baseScore, scoreWord } from './scoring.js';
import { hasWord } from './words.js';
import { ENCOUNTERS } from './encounters.js';
import { recipeRole } from './evolutions.js';

// Cache: all formable words for a pool, best-first. One dictionary scan per
// pool state (the pool only changes on a new round or a boss mutation),
// so the autopilot stays fast even across a 5-round staged run.
const formableCache = new Map();
function formableForPool(pool) {
  const key = pool.join('');
  let list = formableCache.get(key);
  if (!list) {
    list = [];
    // words.js exposes the dictionary only through its helpers; scan via
    // bestFormable-like walk using the module's exported scan.
    list = scanFormable(pool);
    formableCache.set(key, list);
  }
  return list;
}

// Full scan: every dictionary word formable from this pool, best score first.
// (Kept here because it needs the raw word list; words.js exposes it.)
import { dictionaryWords } from './words.js';
function scanFormable(pool) {
  const words = dictionaryWords();
  const out = [];
  for (const w of words) {
    if (w.length < 3) continue;
    const W = w.toUpperCase();
    if (!canForm(W, pool)) continue;
    out.push({ word: W, score: baseScore(W) });
  }
  out.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word));
  return out;
}

// Greedy autopilot: play the best-scoring formable word not yet played
// this round. "Best" means the word's TRUE score right now — combo,
// jokers, codex bonus, repeat fade — not its base value: a competent
// greedy player reads the score the word will actually pay (and the
// King joker means a 6-letter word is worth more than a 5-letter word
// with a higher base). Evolution-aware (M2, FIX-GAME-2): a word that
// completes a recipe is worth its score twice over plus +250, and a
// recipe component is worth steering toward — so the autopilot (and any
// greedy player reading the whisper line) now finds evolutions instead
// of walking past them. When the distinct words run out, repeats are
// played at their faded value (except on The Repeater, where repeats
// are banned outright). Returns the result of submitWord, or null.
export function autopilotWord(state, nowMs) {
  const skip = new Set(state.playedThisRound);
  // Repeater (C2): the ban is round-scoped, so only this round's words
  // are skipped — words from earlier rounds are playable again.
  const list = formableForPool(state.pool);
  // The combo this word would land on: the streak advances if the gap
  // from the last valid word is inside the window, else it restarts.
  const nextCombo = state.lastValidAtMs != null && nowMs - state.lastValidAtMs <= state.comboWindowMs()
    ? Math.min(state.comboIndex + 1, 6) : 0;
  const bossId = state.boss ? state.boss.id : null;
  const pickBest = (allowRepeats) => {
    let best = null, bestEff = -1;
    for (const e of list) {
      if (!allowRepeats && skip.has(e.word)) continue;
      if (allowRepeats && bossId === 'repeater') continue;
      // Value the evolution at its TRUE worth, not a fantasy bonus: a
      // completing word scores twice plus +250, a component is worth the
      // expected value of the recipe it starts — about half a completion
      // (double + 250 ≈ 300–600 for a typical completing word), so +150.
      // (The first version used +10000 / +500, which made the autopilot
      // play weak component words first and collapsed the greedy median
      // from 20 to 13 rounds; +40 with true-score ranking found too few
      // evolutions, 9 per 30-run batch, so the nudge was raised to +150.)
      const role = recipeRole(e.word, state.playedThisRun, state.evolutionsFired);
      const ctx = {
        comboIndex: nextCombo,
        jokers: state.jokers || [],
        inCodex: state.codex ? state.codex.has(e.word) : false,
        firstWordOfRound: state.playedThisRound.length === 0,
        neverPlayedThisRun: !state.playedThisRun.has(e.word),
        graveArmed: state.graveArmed,
        repeatCount: state.playedThisRoundCount[e.word] || 0,
        bossId,
      };
      const trueScore = scoreWord(e.word, ctx).score;
      const eff = role === 'completes' ? trueScore * 2 + 250
        : role === 'component' ? trueScore + 150 : trueScore;
      if (eff > bestEff) { bestEff = eff; best = e; }
    }
    return best;
  };
  let best = pickBest(false);
  if (!best) best = pickBest(true);
  if (!best) return null;
  const usedIdx = pickIndices(state.pool, best.word);
  if (!usedIdx) return null;
  state.currentWord = usedIdx.map((idx) => ({ idx, letter: state.pool[idx] }));
  return state.submitWord(best.word, usedIdx, nowMs);
}

function pickIndices(pool, word) {
  const used = new Set();
  const idxs = [];
  for (const ch of word) {
    let found = -1;
    for (let i = 0; i < pool.length; i++) {
      if (!used.has(i) && pool[i] === ch) { found = i; break; }
    }
    if (found < 0) return null;
    used.add(found);
    idxs.push(found);
  }
  return idxs;
}

// Play words until the round target is reached (or the pool yields nothing).
export function autopilotClearRound(state, nowMs, maxWords = 40) {
  let guard = 0;
  while (state.phase === 'arena' && state.roundScore < state.target && guard < maxWords) {
    const res = autopilotWord(state, nowMs + guard * 100);
    if (!res) break; // no formable word left (should not happen: §2 guarantee)
    guard++;
  }
  return guard;
}

// Clear a round like a competent player: distinct words first, then
// repeats at x0.5 when the distinct words run out (low-vowel boss pools
// can run dry on distinct words long before the target). Used by the
// boss staging, where a stall would strand the shot on round 5.
export function autopilotClearRoundSmart(state, nowMs, maxWords = 80) {
  let guard = 0;
  while (state.phase === 'arena' && state.roundScore < state.target && guard < maxWords) {
    const res = autopilotWord(state, nowMs + guard * 100);
    if (res && res.ok) { guard++; continue; }
    const skip = state.boss && state.boss.id === 'repeater' ? new Set(state.playedThisRound) : null;
    const list = formableScored(state.pool, skip);
    const best = list[0];
    if (!best) break;
    const usedIdx = pickIndices(state.pool, best.word);
    if (!usedIdx) break;
    state.currentWord = usedIdx.map((idx) => ({ idx, letter: state.pool[idx] }));
    const r2 = state.submitWord(best.word, usedIdx, nowMs + guard * 100);
    if (!r2 || !r2.ok) break;
    guard++;
  }
  return guard;
}

// m-N2 (FIX-GAME-3): the ?shot=play staging must show a NON-EMPTY whisper
// line — the dossier's one gameplay frame has to show the evolution
// mechanic. The old staging played the best word whatever it was, and the
// autopilot had already played ICE (a recipe component), leaving the
// whisper with nothing to say. This variant plays the best word that is
// NOT a recipe component/completer, so a component the pool can start
// stays on the table for the whisper line to name.
export function autopilotWordNoComponent(state, nowMs) {
  const list = formableForPool(state.pool);
  const skip = new Set(state.playedThisRound);
  let best = null, bestScore = -1;
  for (const e of list) {
    if (skip.has(e.word)) continue;
    const role = recipeRole(e.word, state.playedThisRun, state.evolutionsFired);
    if (role === 'component' || role === 'completes') continue;
    const ctx = {
      comboIndex: state.lastValidAtMs != null && nowMs - state.lastValidAtMs <= state.comboWindowMs()
        ? Math.min(state.comboIndex + 1, 6) : 0,
      jokers: state.jokers || [], inCodex: state.codex ? state.codex.has(e.word) : false,
      firstWordOfRound: state.playedThisRound.length === 0,
      neverPlayedThisRun: !state.playedThisRun.has(e.word),
      graveArmed: state.graveArmed, repeatCount: state.playedThisRoundCount[e.word] || 0,
      bossId: state.boss ? state.boss.id : null,
    };
    const s = scoreWord(e.word, ctx).score;
    if (s > bestScore) { bestScore = s; best = e; }
  }
  if (!best) return autopilotWord(state, nowMs); // no safe word: fall back
  const usedIdx = pickIndices(state.pool, best.word);
  if (!usedIdx) return null;
  state.currentWord = usedIdx.map((idx) => ({ idx, letter: state.pool[idx] }));
  return state.submitWord(best.word, usedIdx, nowMs);
}

export async function stageShot(shot, seed, ctx) {
  const { state, ui } = ctx;
  state.shotMode = true;
  state.frozen = true;
  if (shot === 'start') {
    state.phase = 'title';
    ui.renderTitle(state);
    return;
  }
  if (shot === 'encounter') {
    // Stage the Eye Tailor encounter (deterministic, for FIX-ART
    // verification): a real round-1 clear, then the encounter screen.
    state.startRun(seed);
    autopilotClearRoundSmart(state, 1000);
    if (state.phase === 'shop') state.skipShop();
    const enc = ENCOUNTERS.find((e) => e.id === 'eye-tailor');
    state.encounter = enc;
    state.usedEncounters.add(enc.id);
    state.codex.unlockGallery(enc.id);
    state.phase = 'encounter';
    ui.renderEncounter(state);
    return;
  }
  if (shot === 'play') {
    state.startRun(seed);
    // Stage mid-run (round 12+, target 865) so three real words cannot
    // clear the round: the frame shows a live arena, not a cleared one.
    // m-N2: try rounds 12..16 until the whisper line is non-empty — the
    // staged words never play a recipe component, so the whisper always
    // has a component to name when the pool offers one.
    let now = 1000;
    for (let r = 12; r <= 16; r++) {
      state.startRound(r);
      for (let i = 0; i < 3; i++) {
        const res = autopilotWordNoComponent(state, now);
        if (!res || !res.ok) break;
        now += 5000; // inside the 12 s combo window
      }
      if (state.whisperHints && state.whisperHints.length) break;
    }
    // Leave a partial word on the tiles (first 2 letters of the next best
    // non-component word, so the whisper's component stays unplayed).
    const skip2 = new Set(state.playedThisRound);
    const next = formableForPool(state.pool).find((e) => {
      if (skip2.has(e.word)) return false;
      return recipeRole(e.word, state.playedThisRun, state.evolutionsFired) !== 'component';
    }) || formableForPool(state.pool).find((e) => !skip2.has(e.word));
    if (next) {
      const idxs = pickIndices(state.pool, next.word);
      if (idxs) {
        state.currentWord = idxs.slice(0, 2).map((idx) => ({ idx, letter: state.pool[idx] }));
      }
    }
    state.timeLeft = 62; // deterministic mid-round clock
    state.phase = 'arena';
    ui.renderArena(state);
    // Mark the selected tiles.
    for (const sel of state.currentWord) {
      const t = document.querySelector(`.tile[data-idx="${sel.idx}"]`);
      if (t) t.classList.add('selected');
    }
    // M-N3: deterministic gaze target — the eyes look at the selected
    // tile being dragged, so the dossier still shows the pupils moved
    // (left-vs-right two-frame comparison).
    const selTile = document.querySelector('.tile.selected');
    if (selTile) {
      const r = selTile.getBoundingClientRect();
      state.gazeTarget = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    ui.refreshArenaHud(state, now);
    return;
  }
  if (shot === 'shop') {
    state.startRun(seed);
    autopilotClearRound(state, 1000);
    // clearRound opens the shop; if the autopilot somehow did not clear,
    // force the round score to the target and clear manually.
    if (state.phase === 'arena') {
      state.roundScore = state.target;
      state.clearRound();
    }
    state.coins = Math.max(state.coins, 34);
    if (state.phase === 'shop') ui.renderShop(state);
    else ui.renderArena(state);
    return;
  }
  if (shot === 'boss') {
    state.startRun(seed);
    // Play through rounds 1-9, then stage mid-round-10 (The Thief):
    // the boss banner, boss portrait + action pose, and the Hanged Man
    // lower panel are all visible in one frame.
    let now = 1000;
    for (let r = 1; r <= 9; r++) {
      autopilotClearRoundSmart(state, now);
      if (state.phase === 'shop') {
        const affordable = [...state.shopOffers].reverse().find((o) => o.id !== 'curse' && state.coins >= o.price);
        if (affordable) state.buyJoker(affordable.id);
        state.skipShop();
      }
      if (state.phase === 'encounter') state.chooseEncounter(0);
      now += 1000;
      if (state.phase !== 'arena') break;
    }
    if (state.phase === 'arena' && state.round === 10) {
      autopilotWord(state, now); // one word: triggers a Thief steal
      state.timeLeft = 71;
      state.phase = 'arena';
      ui.renderArena(state);
      ui.refreshArenaHud(state, now);
      return;
    }
    // Fallback: whatever round we reached, render it.
    ui.renderArena(state);
    return;
  }
  if (shot === 'end') {
    state.startRun(seed);
    // Play through rounds 1-4, then fail the round-5 boss on time.
    let now = 1000;
    for (let r = 1; r <= 4; r++) {
      autopilotClearRound(state, now);
      if (state.phase === 'shop') {
        // Buy the first affordable offer for a lived-in shop history.
        const affordable = state.shopOffers.find((o) => state.coins >= o.price);
        if (affordable) state.buyJoker(affordable.id);
        state.skipShop();
      }
      if (state.phase === 'encounter') state.chooseEncounter(0);
      now += 1000;
      if (state.phase !== 'arena') break;
    }
    if (state.phase === 'arena' && state.round === 5) {
      state.timeLeft = 0;
      state.endRun(false, 'The Rot wins — time ran out.');
    } else if (state.phase !== 'gameover') {
      state.endRun(false, 'The Rot wins — time ran out.');
    }
    ui.renderGameOver(state);
    return;
  }
  // Unknown shot: fall back to the title.
  state.phase = 'title';
  ui.renderTitle(state);
}

export { hasWord };
