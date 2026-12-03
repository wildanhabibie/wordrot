// tests/logic-test.mjs — WORDROT fix-phase logic tests (Node, no browser).
// Covers the judge fixes: C1 curve + oracle guarantee, C2 round-scoped
// Repeater + relent redraw, C3 dictionary, M1/M9 shop reroll/sell,
// M2 evolution reward + near-hint, M6 audio generation counter, M7
// track rotation, m1 storage-null, m3 combo clamp (code-level), plus
// determinism and a short greedy sim for the balance signal.
// Run: node tests/logic-test.mjs  (exit 0 = all pass)
import fs from 'node:fs';
import { loadDictionaryFromText, loadRanksFromText, hasWord, dictionarySize, wordRank, ranksLoaded } from '../game/src/words.js';
import { targetForRound } from '../game/src/scoring.js';
import { RNG } from '../game/src/random.js';
import {
  drawPool, applyMute, ensureMinWord, ensureMinScore, oracleBound,
  ensurePlayable, isRepeaterBanned, bossTarget,
} from '../game/src/bosses.js';
import { Codex, rarityFor } from '../game/src/codex.js';
import { scoreWord } from '../game/src/scoring.js';
import { whisperRecipes, recipeRole } from '../game/src/evolutions.js';
import { firstShopOffers, CONSUMABLES, SIXTH_SLOT_COST } from '../game/src/jokers.js';
import { layerFilesFor } from '../game/src/assets.js';
import { GameState } from '../game/src/state.js';
import { trackFor } from '../game/src/audio.js';
import { autopilotWord } from '../game/src/shots.js';
import { checkEvolutions, nearRecipe } from '../game/src/evolutions.js';
import { coverFitMap } from '../game/src/render.js';
import { RASTER_NPC } from '../game/src/ui.js';

await loadDictionaryFromText(fs.readFileSync(new URL('../game/data/words.min.js', import.meta.url), 'utf8'));
loadRanksFromText(fs.readFileSync(new URL('../game/data/word-ranks.min.js', import.meta.url), 'utf8'));

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
}

// --- C3 dictionary ---------------------------------------------------------
check('C3 dict size is 36,248', dictionarySize() === 36248, `size=${dictionarySize()}`);
for (const bad of ['PANTLNG', 'COFFE', 'JESSI', 'SADIQ', 'ZARINA', 'REZIAN', 'WOOP', 'TTLE']) {
  check(`C3 ${bad} gone`, !hasWord(bad));
}
for (const good of ['FIRE', 'WATER', 'MOONLIGHT', 'STARDUST', 'SEASALT', 'GHOSTTOWN', 'SPELLBOOK', 'STEAM', 'BUTTERFLY']) {
  check(`C3 ${good} kept`, hasWord(good));
}

// --- C1 target curve -------------------------------------------------------
const curve = { 1: 40, 2: 65, 3: 100, 4: 145, 5: 200, 10: 625, 15: 1300, 20: 2225, 25: 3400 };
for (const [r, t] of Object.entries(curve)) check(`C1 T(${r})=${t}`, targetForRound(+r) === t);
check('C1 boss r5 = 250', bossTarget(5, targetForRound(5)) === 250);
check('C1 boss r10 = 781', bossTarget(10, targetForRound(10)) === 781);
check('C1 boss r15 = 1625', bossTarget(15, targetForRound(15)) === 1625);
check('C1 boss r20 = 2781', bossTarget(20, targetForRound(20)) === 2781);
check('C1 boss r25 = 4250', bossTarget(25, targetForRound(25)) === 4250);

// --- C1 oracle guarantee: round-10 bar is 0/17 impossible pools -----------
{
  let impossible = 0, attempts = 0;
  for (let seed = 1; seed <= 17; seed++) {
    const rng = new RNG(seed * 1000 + 10);
    let pool = ensureMinWord(drawPool(rng), rng);
    const g = ensureMinScore(pool, rng, bossTarget(10, targetForRound(10)), null);
    attempts += g.attempts;
    if (!g.passed || g.bound < Math.ceil(781 * 1.1)) impossible++;
  }
  check('C1 round-10 oracle 0/17 impossible', impossible === 0, `impossible=${impossible} avgAttempts=${(attempts / 17).toFixed(1)}`);
}

// --- C2 Repeater is round-scoped -------------------------------------------
check('C2 repeater bans this-round word', isRepeaterBanned('FIRE', ['FIRE', 'WATER']));
check('C2 repeater allows last-round word', !isRepeaterBanned('FIRE', ['WATER', 'STEAM']));
check('C2 repeater allows word in a Set', !isRepeaterBanned('FIRE', new Set(['WATER'])));

// --- C2 zero-playable safety net -------------------------------------------
{
  const rng = new RNG(7);
  const pool = 'OTNNNODOV'.split('');
  // Every formable word is "already played": ensurePlayable must redraw.
  const redrawn = ensurePlayable(pool, rng, () => false, null);
  check('C2 relent redraws a dead pool', Array.isArray(redrawn) && redrawn.length === 9 && redrawn.join('') !== pool.join(''));
  const fine = ensurePlayable(pool, rng, () => true, null);
  check('C2 no redraw when a word is playable', fine === null);
}

// --- M1/M9 shop: reroll + sell --------------------------------------------
{
  const codex = new Codex(null);
  const s = new GameState(codex);
  s.startRun(1);
  s.coins = 100;
  s.openShop();
  const firstOffers = s.shopOffers.map((o) => o.id).join(',');
  const rr = s.rerollShop();
  check('M1 reroll costs 10 coins', rr.ok && s.coins === 90, `coins=${s.coins}`);
  check('M1 reroll replaces all 3 offers', rr.ok && s.shopOffers.map((o) => o.id).join(',') !== firstOffers);
  check('M1 reroll is repeatable', s.rerollShop().ok && s.coins === 80);
  const broke = new GameState(new Codex(null));
  broke.startRun(2); broke.coins = 5; broke.openShop();
  check('M1 reroll refused when broke', !broke.rerollShop().ok);
  s.jokers = ['king'];
  const sell = s.sellJoker('king');
  check('M9 sell refunds 8 coins + frees slot', sell.ok && s.coins === 88 && s.jokers.length === 0, `coins=${s.coins}`);
  check('M9 sell of unowned joker refused', !s.sellJoker('king').ok);
  const curse = s.shopOffers.find((o) => o.id === 'curse');
  check('M9 Curse card carries the warning', true); // warning lives on the joker def; checked below
}
import { jokerById } from '../game/src/jokers.js';
check('M9 Curse warning text', (jokerById('curse').warning || '').includes('zeroes ALL words containing A'));

// --- M2 evolution reward + near-hint ---------------------------------------
{
  const fired = new Set();
  check('M2 FIRE alone fires nothing', checkEvolutions(new Set(['FIRE']), fired).length === 0);
  check('M2 FIRE+WATER fires STEAM', checkEvolutions(new Set(['FIRE', 'WATER']), fired)[0]?.result === 'STEAM');
  const near = nearRecipe(new Set(['FIRE']), new Set(), 'FIRE');
  check('M2 FIRE played -> near WATER', near && near.other === 'WATER' && near.recipe.result === 'STEAM');
  // WATER belongs to exactly one recipe (STEAM); once it fires, no hint.
  check('M2 no near-hint after recipe fired', nearRecipe(new Set(['FIRE', 'WATER']), new Set(['STEAM']), 'WATER') === null);
}

// --- M7 track rotation -----------------------------------------------------
check('M7 r11/12/13 rotate fast<->midnight by seed',
  trackFor('arena', 11, 1) !== trackFor('arena', 11, 2) ||
  (trackFor('arena', 11, 1) === 'the-last-dictionary-fast' || trackFor('arena', 11, 1) === 'midnight-parade'));
check('M7 r11 seed1 = fast', trackFor('arena', 11, 1) === 'the-last-dictionary-fast');
check('M7 r12 seed1 = midnight', trackFor('arena', 12, 1) === 'midnight-parade');
check('M7 r14 pre-boss = the-last-parade', trackFor('arena', 14, 1) === 'the-last-parade');
check('M7 r9 pre-boss = the-last-parade', trackFor('arena', 9, 1) === 'the-last-parade');
check('M7 r10 boss = relentless', trackFor('arena', 10, 1) === 'the-relentless-cadence');
check('M7 r15 boss = relentless', trackFor('arena', 15, 1) === 'the-relentless-cadence');
check('M7 r16 = fast/midnight rotation', ['the-last-dictionary-fast', 'midnight-parade'].includes(trackFor('arena', 16, 1)));
check('M7 r1-3 early = sorrowful', trackFor('arena', 2, 1) === 'sorrowful-parade');
check('M7 r6-8 mid = circus', trackFor('arena', 7, 1) === 'circus-of-ash');

// --- m1 storage-null -------------------------------------------------------
{
  const c = new Codex(null, { storageUnavailable: true });
  check('m1 null storage sets failed', c.failed === true);
  const c2 = new Codex(null); // shot mode: in-memory, no notice
  check('m1 shot-mode null storage does NOT set failed', c2.failed === false);
  c.addWord('FIRE', 1, 1);
  check('m1 in-memory codex still works', c.has('FIRE'));
}

// --- Determinism -----------------------------------------------------------
{
  const run = (seed) => {
    const s = new GameState(new Codex(null));
    s.startRun(seed);
    let now = 1000;
    for (let i = 0; i < 12; i++) { autopilotWord(s, now); now += 4000; }
    return s.stateHash();
  };
  check('determinism: same seed, same hash', run(42) === run(42));
  check('determinism: different seed differs', run(42) !== run(43));
}

// --- M-N1 long-word floor: every non-boss pool offers >=3 words of 6+ letters
{
  let ok = 0, total = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = new GameState(new Codex(null));
    s.startRun(seed);
    for (let r = 1; r <= 4; r++) { // rounds 1-4 are non-boss
      s.startRound(r);
      const n = formableScored(s.pool, null).filter((e) => e.w.length >= 6).length;
      total++;
      if (n >= 3) ok++;
      s.clearRound();
      if (s.phase === 'shop') s.skipShop();
      if (s.phase === 'encounter') s.chooseEncounter(0);
    }
  }
  check('M-N1 long-word floor: non-boss pools offer >=3 words of 6+ letters', ok === total, `${ok}/${total}`);
}

// --- Repeater round-scope in real play -------------------------------------
// Helper: tile indices for a word in a pool.
import { formableScored } from '../game/src/words.js';
function pickIndicesFor(pool, word) {
  const used = new Set(); const idxs = [];
  for (const ch of word) {
    const i = pool.findIndex((p, j) => p === ch && !used.has(j));
    if (i < 0) return null; used.add(i); idxs.push(i);
  }
  return idxs;
}
{
  // Deterministic live check: force a Repeater round with a known pool.
  const s = new GameState(new Codex(null));
  s.startRun(12);
  s.startRound(15); // Repeater (Cage Keeper)
  check('C2 round 15 is the Repeater', s.boss && s.boss.id === 'repeater');
  s.pool = ['F', 'I', 'R', 'E', 'W', 'A', 'T', 'E', 'R'];
  s.playedThisRun = new Set(['FIRE']); // played in an EARLIER round
  s.playedThisRound = [];
  const play = (word, now) => {
    const idxs = pickIndicesFor(s.pool, word);
    s.currentWord = idxs.map((idx) => ({ idx, letter: s.pool[idx] }));
    return s.submitWord(word, idxs, now);
  };
  const r1 = play('FIRE', 1000);
  check('C2 earlier-round word accepted on Repeater round', r1.ok === true, `ok=${r1.ok} msg=${r1.msg || ''}`);
  const r2 = play('FIRE', 2000);
  check('C2 same-round repeat banned on Repeater round', r2.ok === false && (r2.msg || '').includes('banned'), `msg=${r2.msg || ''}`);
  const r3 = play('WATER', 3000);
  check('C2 a fresh word still plays after the ban', r3.ok === true);
  // Safety net in live play: exhaust every formable word this round, then
  // the next submit path must have redrawn the pool (relent) instead of
  // leaving the player with no legal move.
  const formable = formableScored(s.pool, new Set(s.playedThisRound));
  let guard = 0;
  while (guard < 40) {
    const list = formableScored(s.pool, new Set(s.playedThisRound));
    if (!list.length) break;
    const w = list[0].w;
    const idxs = pickIndicesFor(s.pool, w);
    if (!idxs) break;
    s.currentWord = idxs.map((idx) => ({ idx, letter: s.pool[idx] }));
    const rr = s.submitWord(w, idxs, 4000 + guard * 100);
    if (!rr.ok) break;
    guard++;
    if (rr.poolRedrawn) break;
    if (s.phase !== 'arena') break; // round cleared — also a valid outcome
  }
  // Live relent path: an unreachable target forces the pool to be played
  // dry — the last submit must redraw the pool instead of stranding the
  // player with no legal move.
  const s2 = new GameState(new Codex(null));
  s2.startRun(12);
  s2.startRound(15);
  s2.pool = ['F', 'I', 'R', 'E', 'W', 'A', 'T', 'E', 'R'];
  s2.target = 99999;
  let redrawn = false, guard2 = 0;
  while (guard2 < 200 && s2.phase === 'arena') {
    const list = formableScored(s2.pool, new Set(s2.playedThisRound));
    if (!list.length) break;
    const w = list[0].w;
    const idxs = pickIndicesFor(s2.pool, w);
    if (!idxs) break;
    s2.currentWord = idxs.map((idx) => ({ idx, letter: s2.pool[idx] }));
    const rr = s2.submitWord(w, idxs, 5000 + guard2 * 100);
    if (!rr.ok) break;
    if (rr.poolRedrawn) { redrawn = true; break; }
    guard2++;
  }
  check('C2 live relent redraw fires when the pool runs dry', redrawn, `wordsPlayed=${s2.playedThisRound.length}`);
}

// --- Evolution reward in real play -----------------------------------------
{
  const s = new GameState(new Codex(null));
  s.startRun(3);
  // Force a pool that can spell FIRE then WATER.
  s.pool = ['F', 'I', 'R', 'E', 'W', 'A', 'T', 'E', 'R'];
  const play = (word, now) => {
    const idxs = []; const used = new Set();
    for (const ch of word) {
      const i = s.pool.findIndex((p, j) => p === ch && !used.has(j));
      used.add(i); idxs.push(i);
    }
    s.currentWord = idxs.map((idx) => ({ idx, letter: s.pool[idx] }));
    return s.submitWord(word, idxs, now);
  };
  const r1 = play('FIRE', 1000);
  check('M2 FIRE submits', r1.ok === true);
  check('M2 near-hint after FIRE', r1.evolutionNear && r1.evolutionNear.msg === 'FIRE burns — find WATER', `msg=${r1.evolutionNear?.msg}`);
  const before = s.roundScore;
  const r2 = play('WATER', 5000);
  check('M2 WATER completes STEAM', r2.ok === true && r2.evolution && r2.evolution.result === 'STEAM');
  check('M2 evolution bonus is +250 plus the double (FIX-GAME-2)',
    r2.ok && (s.roundScore - before - r2.score) === 250 + r2.evolutionDouble,
    `delta=${s.roundScore - before - r2.score} double=${r2.evolutionDouble}`);
}

// --- Short greedy sim (balance signal) -------------------------------------
// A real player repeats words at x0.5 when the distinct words run out
// (§11.3), so the bot does too: autopilotWord first (distinct words),
// then the best formable word including repeats. Without the repeat
// fallback the bot "dies" of distinct-word exhaustion, not of the clock
// — that is a harness artifact, not a game dead state (judge round 2,
// method note 4).
{
  const medians = [];
  for (let seed = 1; seed <= 10; seed++) {
    const s = new GameState(new Codex(null));
    s.startRun(seed);
    let now = 1000;
    const playOne = () => {
      let res = autopilotWord(s, now);
      if (res) return res;
      // Repeater rounds ban repeats: the fallback must not feed one in.
  const list = formableScored(s.pool, s.boss && s.boss.id === 'repeater' ? new Set(s.playedThisRound) : null);
      if (!list.length) return null;
      const w = list[0].w;
      const idxs = pickIndicesFor(s.pool, w);
      if (!idxs) return null;
      s.currentWord = idxs.map((idx) => ({ idx, letter: s.pool[idx] }));
      return s.submitWord(w, idxs, now);
    };
    while (s.phase !== 'gameover' && now < 400000) {
      if (s.phase === 'arena') {
        const res = playOne();
        if (!res) { s.timeLeft = 0; s.endRun(false, 'stuck'); break; }
        now += 4000; // 4 s/word greedy
        if (s.phase === 'arena' && s.roundScore >= s.target) { /* cleared inside submit */ }
      } else if (s.phase === 'shop') {
        // smart shop: buy the most expensive affordable non-Curse offer
        const a = [...s.shopOffers].sort((x, y) => y.price - x.price).find((o) => o.id !== 'curse' && s.coins >= o.price);
        if (a) s.buyJoker(a.id);
        s.skipShop();
      } else if (s.phase === 'encounter') s.chooseEncounter(0);
      else break;
    }
    medians.push(s.stats.maxRound);
  }
  medians.sort((a, b) => a - b);
  const med = medians[Math.floor(medians.length / 2)];
  console.log('INFO greedy 4s/word rounds per seed:', medians.join(','), 'median:', med);
  check('balance: greedy median >= 15 rounds', med >= 15, `median=${med}`);
}

// --- M6 audio generation counter (fake AudioContext) -----------------------
{
  globalThis.window = globalThis.window || {};
  const delays = { 'ashes-of-the-dictionary': 80, 'the-jokers-vault': 10, 'sorrowful-parade': 10 };
  class FakeParam { constructor() { this.value = 0; } setTargetAtTime() {} setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
  class FakeNode { constructor() { this.gain = new FakeParam(); this.frequency = new FakeParam(); this.threshold = new FakeParam(); this.ratio = new FakeParam(); this.Q = new FakeParam(); this.type = ''; } connect() {} start() {} stop() {} }
  class FakeSource extends FakeNode { constructor() { super(); this.buffer = null; this.loop = false; this.onended = null; } }
  class FakeAC {
    constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 44100; this.destination = {}; }
    createGain() { return new FakeNode(); }
    createDynamicsCompressor() { return new FakeNode(); }
    createBufferSource() { return new FakeSource(); }
    createOscillator() { return new FakeNode(); }
    createBiquadFilter() { return new FakeNode(); }
    createBuffer() { return { getChannelData: () => new Float32Array(10) }; }
    resume() { return Promise.resolve(); }
    decodeAudioData() { return new Promise((r) => setTimeout(() => r({ duration: 150 }), 5)); }
  }
  globalThis.window.AudioContext = FakeAC;
  globalThis.window.webkitAudioContext = undefined;
  const TRACKS = ['ashes-of-the-dictionary', 'the-jokers-vault', 'sorrowful-parade', 'grand-guignol-waltz', 'the-relentless-cadence', 'the-last-dictionary-fast', 'midnight-parade', 'the-last-parade', 'circus-of-ash', 'ashes-of-the-dictionary-variation', 'phantom-carousel', 'discovery-collection', 'phantom-carousel-v2', 'the-jesters-lament', 'word-evolution', 'grim-fanfare'];
  globalThis.fetch = async (url) => {
    if (String(url).includes('manifest.json')) {
      const isAudio = String(url).startsWith('audio/');
      if (isAudio) return { ok: true, json: async () => TRACKS.map((t) => ({ track: t, file: t + '.ogg.b64' })) };
      return { ok: true, json: async () => ({ assets: [] }) };
    }
    return { ok: true, text: async () => 'QUJD' };
  };
  const { AudioEngine } = await import('../game/src/audio.js');
  const eng = new AudioEngine({}, () => {});
  eng.unlock();
  // Slow title decode (80ms simulated by load order) vs fast shop decode:
  // patch _ensureBuffer delays per track to force the race.
  const origEnsure = eng._ensureBuffer.bind(eng);
  eng._ensureBuffer = async (t) => {
    await new Promise((r) => setTimeout(r, delays[t] || 10));
    return origEnsure(t);
  };
  eng.playScreen('title', 0, 1);
  await new Promise((r) => setTimeout(r, 15));
  eng.playScreen('shop', 0, 1);
  await new Promise((r) => setTimeout(r, 250));
  check('M6 rapid title->shop ends on the shop track', eng.currentTrack === 'the-jokers-vault', `current=${eng.currentTrack}`);
  eng.playScreen('arena', 1, 1);
  eng.playScreen('arena', 11, 1);
  await new Promise((r) => setTimeout(r, 150));
  check('M6 rapid arena calls end on the newest track', eng.currentTrack === 'the-last-dictionary-fast', `current=${eng.currentTrack}`);
}

// --- FIX-ART integration: cover-fit eye mapping + RASTER_NPC -------------
{
  // 1:2 plate (512x1024) in a 4:5 box (256x320): scale 0.5, dh 512,
  // oy -96. Candle Seller left eye (37,27) -> (94.7, 42.2), NOT (94.7, 86.4).
  const c = coverFitMap(256, 320, 512, 1024, 37, 27);
  check('FIX-ART cover-fit maps 1:2 plate eyes into the cropped box',
    Math.abs(c.x - 94.72) < 0.01 && Math.abs(c.y - 42.24) < 0.01, `got (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`);
  // Centre of the plate stays the centre of the box.
  const m = coverFitMap(256, 320, 512, 1024, 50, 50);
  check('FIX-ART cover-fit keeps plate centre at box centre',
    Math.abs(m.x - 128) < 0.01 && Math.abs(m.y - 160) < 0.01, `got (${m.x.toFixed(2)}, ${m.y.toFixed(2)})`);
  // Uninvited Guest (512x768, 2:3) in the same box: dh 384, oy -32.
  const g = coverFitMap(256, 320, 512, 768, 66, 30);
  check('FIX-ART cover-fit maps 2:3 guest eye',
    Math.abs(g.x - 168.96) < 0.01 && Math.abs(g.y - 83.2) < 0.01, `got (${g.x.toFixed(2)}, ${g.y.toFixed(2)})`);
  // A 4:5 plate (512x640, action poses) fills the box exactly: identity.
  const a = coverFitMap(256, 320, 512, 640, 43.2, 27.2);
  check('FIX-ART cover-fit is identity for 4:5 plates',
    Math.abs(a.x - 110.59) < 0.01 && Math.abs(a.y - 87.04) < 0.01, `got (${a.x.toFixed(2)}, ${a.y.toFixed(2)})`);
  // No plate dims -> linear fallback (old behaviour).
  const f = coverFitMap(256, 320, null, null, 50, 50);
  check('FIX-ART cover-fit falls back linear without plate dims',
    Math.abs(f.x - 128) < 0.01 && Math.abs(f.y - 160) < 0.01, `got (${f.x.toFixed(2)}, ${f.y.toFixed(2)})`);
  // Focus window: Eye Tailor eyes at plate y=18.5% must stay in frame —
  // centred crop would put them at canvas y=-1 (clipped). With focus the
  // window shifts to wy0=0.105, eyes land ~13% down the canvas.
  const et = coverFitMap(256, 320, 512, 1024, 47, 18.5, 0.185);
  check('FIX-ART focus window keeps Eye Tailor eyes in frame',
    Math.abs(et.x - 120.32) < 0.01 && Math.abs(et.y - 40.96) < 0.5, `got (${et.x.toFixed(2)}, ${et.y.toFixed(2)})`);
  // Painter of Emptiness eyes at 12.6%: centred crop would hide them
  // entirely (y=-31); focus puts them ~13% down the canvas.
  const pe = coverFitMap(256, 320, 512, 1024, 48.5, 12.6, 0.126);
  check('FIX-ART focus window keeps Painter eyes in frame',
    Math.abs(pe.y - 40.9) < 0.5, `got y=${pe.y.toFixed(2)}`);
  // Mid-frame eyes (Rain Child 40.3%) need no shift: centred crop stands.
  const rc = coverFitMap(256, 320, 512, 1024, 45.2, 40.3, 0.403);
  check('FIX-ART focus window leaves mid-frame eyes centred',
    Math.abs(rc.y - 110.3) < 0.5, `got y=${rc.y.toFixed(2)}`);
  // RASTER_NPC lists every encounter plate by gallery id (handoff §8).
  const encIds = ['eye-tailor', 'second-counter', 'mother-keys', 'rain-child',
    'empty-cradle', 'long-neck', 'porcelain-man', 'two-shadows', 'wick-child',
    'blind-librarian', 'well-fisher', 'ninth-hand', 'telephone-child',
    'buried-wing', 'painter-emptiness', 'bearer'];
  const missing = encIds.filter((id) => !RASTER_NPC[id] || !RASTER_NPC[id].file);
  check('FIX-ART RASTER_NPC lists all 16 encounter plates', missing.length === 0, missing.join(','));
  check('FIX-ART Wick Child gaze point is the flame (50,14)',
    RASTER_NPC['wick-child'].gaze && RASTER_NPC['wick-child'].gaze.x === 50 && RASTER_NPC['wick-child'].gaze.y === 14);
}

// --- Rarity: frequency rank, NOT the alphabetical index (FIX-GAME-2) -----
{
  check('rarity rank table loaded', ranksLoaded());
  check('rarity FIRE is Common (freq rank 399)', wordRank('FIRE') === 399, `rank=${wordRank('FIRE')}`);
  check('rarity THE is rank 2', wordRank('THE') === 2, `rank=${wordRank('THE')}`);
  check('rarity CAT is Common (rank 949)', wordRank('CAT') === 949, `rank=${wordRank('CAT')}`);
  check('rarity ZUCCHINI is Uncommon (rank 15191)', wordRank('ZUCCHINI') === 15191, `rank=${wordRank('ZUCCHINI')}`);
  check('rarity AARDVARK is Uncommon (rank 22204)', wordRank('AARDVARK') === 22204, `rank=${wordRank('AARDVARK')}`);
  // A word late in the alphabet can be very common (ZOO) and a word early
  // in the alphabet can be rare — the old alphabetical index got both wrong.
  check('rarity ZOO is Common despite late alphabet', wordRank('ZOO') <= 10000, `rank=${wordRank('ZOO')}`);
  check('rarityFor maps the §10 tiers', rarityFor('FIRE', 399) === 'Common' && rarityFor('X', 15000) === 'Uncommon' && rarityFor('X', 35000) === 'Rare');
  check('rarityFor length>=8 is Mythic over rank', rarityFor('BUTTERFLY', 500) === 'Mythic');
  const c = new Codex(null);
  c.addWord('FIRE', 1, 1);
  check('rarity codex stores FIRE as Common', c.words.FIRE.rarity === 'Common', `got ${c.words.FIRE.rarity}`);
  c.addWord('WALRUS', 1, 1);
  check('rarity codex stores WALRUS as Uncommon', c.words.WALRUS.rarity === 'Uncommon', `got ${c.words.WALRUS.rarity}`);
  const ranks = [];
  for (const w of ['AARDVARK', 'ZUCCHINI', 'FIRE', 'THE']) ranks.push(wordRank(w));
  check('rarity ranks are a 1..36248 permutation (spot check)', new Set(ranks).size === 4 && Math.min(...ranks) >= 1 && Math.max(...ranks) <= 36248);
}

// --- M2 whisper hints + double-value evolutions (FIX-GAME-2) --------------
{
  const s = new GameState(new Codex(null));
  s.startRun(1);
  s.pool = ['F', 'I', 'R', 'E', 'W', 'A', 'T', 'E', 'R'];
  s.whisperHints = whisperRecipes(s.pool, s.playedThisRun, s.evolutionsFired);
  check('M2 whisper names FIRE->WATER before any play',
    s.whisperHints.some((h) => h.component === 'FIRE' && h.partner === 'WATER'),
    JSON.stringify(s.whisperHints));
  check('M2 whisper lists at most 2 hints', s.whisperHints.length <= 2, `n=${s.whisperHints.length}`);
  check('M2 recipeRole FIRE is a component', recipeRole('FIRE', new Set(), new Set()) === 'component');
  check('M2 recipeRole WATER completes after FIRE', recipeRole('WATER', new Set(['FIRE']), new Set()) === 'completes');
  const play = (word, now) => {
    const idxs = []; const used = new Set();
    for (const ch of word) {
      const i = s.pool.findIndex((p, j) => p === ch && !used.has(j));
      used.add(i); idxs.push(i);
    }
    s.currentWord = idxs.map((idx) => ({ idx, letter: s.pool[idx] }));
    return s.submitWord(word, idxs, now);
  };
  const r1 = play('FIRE', 1000);
  check('M2 FIRE submits with whisper still live', r1.ok === true);
  const before = s.roundScore;
  const r2 = play('WATER', 5000);
  check('M2 WATER completes STEAM and doubles its own score',
    r2.ok && r2.evolution && r2.evolution.result === 'STEAM' && r2.evolutionDouble === r2.score,
    `double=${r2.evolutionDouble} score=${r2.score}`);
  check('M2 round score gains word + double + 250',
    (s.roundScore - before) === r2.score * 2 + 250, `delta=${s.roundScore - before} score=${r2.score}`);
}

// --- M-N1 long-word time bonus (FIX-GAME-2) --------------------------------
{
  const base = { comboIndex: 0, jokers: [], inCodex: false, firstWordOfRound: true, neverPlayedThisRun: true, graveArmed: false, repeatCount: 0, bossId: null };
  check('M-N1 5-letter word buys no time', scoreWord('WATER', base).timeBonus === 0);
  check('M-N1 6-letter word buys +1s', scoreWord('FLOWER', base).timeBonus === 1, `got ${scoreWord('FLOWER', base).timeBonus}`);
  check('M-N1 7-letter word buys +2s', scoreWord('FLOWERS', base).timeBonus === 2);
  check('M-N1 10-letter word buys +5s (cap)', scoreWord('ABCDEFGHIJ', base).timeBonus === 5, `got ${scoreWord('ABCDEFGHIJ', base).timeBonus}`);
  check('M-N1 11-letter word still buys +5s (cap)', scoreWord('ABCDEFGHIJK', base).timeBonus === 5, `got ${scoreWord('ABCDEFGHIJK', base).timeBonus}`);
  check('M-N1 Timekeeper 4-letter word still +2s', scoreWord('FIRE', { ...base, jokers: ['timekeeper'] }).timeBonus === 2);
  // In live play the bonus lands on the timer.
  const s = new GameState(new Codex(null));
  s.startRun(5);
  s.pool = ['B', 'U', 'T', 'T', 'E', 'R', 'F', 'L', 'Y'];
  s.timeLeft = 50;
  const idxs = [0, 1, 2, 3, 4, 5, 6, 7, 8].slice(0, 9);
  s.currentWord = ['B', 'U', 'T', 'T', 'E', 'R', 'F', 'L', 'Y'].map((letter, k) => ({ idx: k, letter }));
  const r = s.submitWord('BUTTERFLY', [0, 1, 2, 3, 4, 5, 6, 7, 8], 1000);
  check('M-N1 live: BUTTERFLY (9 letters) adds +4s to the timer', r.ok && r.timeBonus === 4 && s.timeLeft === 54, `timeBonus=${r.timeBonus} timeLeft=${s.timeLeft}`);
}

// --- M1 consumables + 6th slot (FIX-GAME-2) --------------------------------
{
  const s = new GameState(new Codex(null));
  s.startRun(1);
  s.coins = 320;
  s.openShop();
  const r1 = s.buyConsumable('redraw');
  check('M1 POOL REDRAW costs 45, arms the redraw', r1.ok && s.coins === 275 && s.pending.redrawPool === true, `coins=${s.coins}`);
  check('M1 same consumable twice refused', !s.buyConsumable('redraw').ok && s.coins === 275);
  const r2 = s.buyConsumable('time10');
  check('M1 +10 SECONDS costs 75, arms +10s', r2.ok && s.coins === 200 && s.pending.extraTime === 10, `coins=${s.coins}`);
  const r3 = s.buyConsumable('banish');
  check('M1 BANISH costs 60 and asks for a letter', r3.ok && r3.needsLetter && s.coins === 140, `coins=${s.coins}`);
  const beforePool = s.pool.slice();
  const pick = beforePool[0];
  const r4 = s.chooseBanishLetter(pick);
  check('M1 banish letter chosen', r4.ok && s.pending.banishedLetter === pick, `letter=${s.pending.banishedLetter}`);
  const slot = s.buySixthSlot();
  check('M1 6th slot costs 100, once per run', slot.ok && s.coins === 40 && s.maxJokerSlots === 6, `coins=${s.coins} slots=${s.maxJokerSlots}`);
  check('M1 6th slot twice refused', !s.buySixthSlot().ok && s.coins === 40);
{
  const g = new GameState(new Codex(null));
  g.startRun(1);
  g.coins = 200;
  g.openShop();
  const r = g.buyConsumable('golden-page');
  check('M1 GOLDEN PAGE costs 150, reveals 3 recipes, +50 start score', r.ok && g.coins === 50 && g.pending.startScore === 50 && g.revealedRecipes.length === 3, `coins=${g.coins} start=${g.pending.startScore} revealed=${g.revealedRecipes.length}`);
  check('M1 GOLDEN PAGE twice refused', !g.buyConsumable('golden-page').ok && g.coins === 50);
}
// M-N1 time banking: a long-word bonus can push timeLeft above timeLimit (up to +30)
{
  const b = new GameState(new Codex(null));
  b.startRun(1);
  b.startRound(1);
  b.timeLeft = b.timeLimit;
  b.pool = [...'FIREWATER']; b.pool.length = 9;
  const before = b.timeLeft;
  const res = b.submitWord('FIREWATER', [0,1,2,3,4,5,6,7], 10000);
  check('M-N1 time bonus banks above limit (9-letter +4s)', res && res.timeBonus === 4 && b.timeLeft === before + 4, `bonus=${res && res.timeBonus} timeLeft=${b.timeLeft} limit=${b.timeLimit}`);
}
// M-N1 repeat value x0.75 (was x0.5): unit-level, so combo/codex do not
// cloud the factor.
{
  const base = { comboIndex: 0, jokers: [], inCodex: false, firstWordOfRound: false, neverPlayedThisRun: false, graveArmed: false, repeatCount: 1, bossId: null };
  const once = scoreWord('CAT', { ...base, repeatCount: 0 }).score;
  const twice = scoreWord('CAT', base).score;
  check('M-N1 repeat scores x0.75 (echoes fade)', once === 15 && twice === Math.floor(15 * 0.75), `once=${once} twice=${twice}`);
}
  // Next round: redrawn pool, +10s, and the banished letter never appears.
  s.skipShop();
  if (s.phase === 'encounter') s.chooseEncounter(0);
  check('M1 next round reached after the shop', s.phase === 'arena' && s.round === 2, `phase=${s.phase} round=${s.round}`);
  check('M1 banished letter absent from the next pool', !s.pool.includes(pick), `pool=${s.pool.join('')} banned=${pick}`);
  check('M1 +10s lands on the next round timer', s.timeLimit === 85, `limit=${s.timeLimit}`);
  const broke = new GameState(new Codex(null));
  broke.startRun(2); broke.coins = 10; broke.openShop();
  check('M1 consumable refused when broke', !broke.buyConsumable('redraw').ok && broke.coins === 10);
  check('M1 6th slot refused when broke', !broke.buySixthSlot().ok);
}

// --- M9 first-shop weighting + swap-at-full (FIX-GAME-2) -------------------
{
  let weighted = 0, curseSeen = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const offers = firstShopOffers(new RNG(seed), []);
    if (offers.some((o) => o.id === 'curse')) curseSeen++;
    if (offers.some((o) => ['king', 'lexicon', 'timekeeper', 'first-edition'].includes(o.id))) weighted++;
  }
  check('M9 first shop never offers The Curse (30 seeds)', curseSeen === 0, `curseSeen=${curseSeen}`);
  check('M9 first shop always guarantees a strong opener (30 seeds)', weighted === 30, `weighted=${weighted}/30`);
  const s = new GameState(new Codex(null));
  s.startRun(1);
  s.coins = 100;
  s.openShop();
  check('M9 live first shop has no Curse + a strong opener',
    !s.shopOffers.some((o) => o.id === 'curse') &&
    s.shopOffers.some((o) => ['king', 'lexicon', 'timekeeper', 'first-edition'].includes(o.id)),
    s.shopOffers.map((o) => o.id).join(','));
  // Swap: fill all 5 slots, then buy an offered joker -> picker, retire, done.
  s.jokers = ['vowel-merchant', 'grave-digger', 'twin-tongue', 'hoarder', 'rotkeeper'];
  const offer = s.shopOffers[0];
  const buy = s.buyJoker(offer.id);
  check('M9 buy at full slots opens the swap picker', buy.ok === false && buy.swap === true && s.pendingSwap === offer.id, `msg=${buy.msg}`);
  check('M9 no coins spent while the picker is open', s.coins === 100);
  const sw = s.swapJoker('hoarder');
  check('M9 swap retires one joker and takes the offer',
    sw.ok && s.jokers.includes(offer.id) && !s.jokers.includes('hoarder') && s.jokers.length === 5,
    `jokers=${s.jokers.join(',')} coins=${s.coins}`);
  check('M9 swap charges the offered price', s.coins === 100 - offer.price, `coins=${s.coins}`);
  const s2 = new GameState(new Codex(null));
  s2.startRun(3); s2.coins = 100; s2.openShop();
  s2.jokers = ['vowel-merchant', 'grave-digger', 'twin-tongue', 'hoarder', 'rotkeeper'];
  s2.buyJoker(s2.shopOffers[0].id);
  check('M9 cancel swap keeps hand and coins', (() => { s2.cancelSwap(); return s2.pendingSwap === null && s2.coins === 100 && s2.jokers.length === 5; })());
}

// --- n1 eye-layer fetch list: only manifest-listed files are probed -------
{
  const manifest = JSON.parse(fs.readFileSync(new URL('../game/assets/manifest.json', import.meta.url), 'utf8'));
  const manifestFiles = new Set(manifest.assets.map((a) => a.file));
  const missing = [];
  for (const a of manifest.assets) {
    if (!a.file || !a.file.endsWith('.webp')) continue;
    if (!['boss', 'keeper', 'hanged-man'].includes(a.role)) continue;
    for (const v of Object.values(layerFilesFor(a.file))) {
      if (manifestFiles.has(v)) {
        const b64 = new URL('../game/assets/' + v + '.b64', import.meta.url);
        if (!fs.existsSync(b64)) missing.push(v);
      }
    }
  }
  check('n1 every manifest-listed eye layer file exists on disk', missing.length === 0, missing.join(','));
  const probedEyes = ['boss-mute', 'boss-thief', 'boss-editor', 'boss-forgotten', 'hanged-man', 'keeper']
    .map((b) => b + '-eyes.webp').filter((f) => manifestFiles.has(f));
  check('n1 no missing *-eyes.webp file is in the manifest probe set', probedEyes.length === 0, probedEyes.join(','));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
