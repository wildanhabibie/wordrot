// main.js — boot, game loop, screen state machine, ?shot= staging.
// window.__shotReady is set once a staged frame is painted (kit harness).
import { loadDictionary } from './words.js';
import { Codex, loadSettings, saveSettings } from './codex.js';
import { GameState } from './state.js';
import { jokerById } from './jokers.js';
import { AudioEngine } from './audio.js';
import { Backdrop } from './render.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';
import { loadManifests, loadAllImages, loadManifestImages } from './assets.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // start | play | shop | end | null
const SEED = Math.max(1, parseInt(params.get('seed') || '1', 10) || 1);

let state, ui, audio, input, backdrop;
let storage = null;
let storageUnavailable = false;
try { storage = window.localStorage; } catch { storage = null; }
if (!SHOT && (storage === null || storage === undefined)) storageUnavailable = true; // m1: null storage is a failure, not in-memory mode
if (SHOT) storage = null; // shot mode: in-memory codex, no storage writes
const codex = new Codex(storage, { storageUnavailable });
const settings = loadSettings(storage);
let lastFrame = performance.now();
let shotReady = false;

function saveSettingsNow(s) {
  saveSettings(storage, { ...settings, ...s });
  Object.assign(settings, s);
}

async function boot() {
  await loadDictionary();
  await loadManifests();
  // Every plate the manifest lists (bosses, merchants, encounters, Keeper,
  // Hanged Man, specials) + action poses + layer files — picked up
  // dynamically, so plates the art agent adds later just appear.
  const images = await loadManifestImages();

  state = new GameState(codex, { shotMode: !!SHOT });
  audio = new AudioEngine(settings, saveSettingsNow);

  const canvas = document.getElementById('backdrop');
  backdrop = new Backdrop(canvas);

  const handlers = {
    isMuted: () => audio.muted,
    toggleMute: () => audio.toggleMute(),
    jokerById,
    begin: () => {
      audio.unlock();
      state.startRun(SEED);
      ui.renderArena(state);
      audio.playScreen('arena', 1, state.seed);
      audio.sfx('click');
    },
    newRun: () => {
      state.startRun(SEED);
      ui.renderArena(state);
      audio.playScreen('arena', 1, state.seed);
    },
    openCodex: (from) => {
      state.returnTo = from || 'title';
      ui.renderCodex(state);
      audio.playScreen('codex', state.round, state.seed);
      audio.sfx('page');
    },
    openHowTo: (from) => {
      state.returnTo = from || 'title';
      ui.renderHowTo(from);
      audio.playScreen('howto', state.round, state.seed);
    },
    back: (from) => {
      if (from === 'codex') {
        // C4 (FIX-GAME-3): BACK from the codex returns to wherever the
        // player actually is — the CURRENT phase decides. The old code
        // mapped returnTo 'arena' -> title whenever the phase had moved
        // on (e.g. the run was in the shop), abandoning the run.
        if (state.phase === 'shop') ui.renderShop(state);
        else if (state.phase === 'encounter') ui.renderEncounter(state);
        else if (state.phase === 'gameover') ui.renderGameOver(state);
        else if (state.phase === 'arena') ui.renderArena(state);
        else ui.renderTitle(state);
      }
      else if (from === 'arena' && state.phase === 'arena') ui.renderArena(state);
      else if (from === 'gameover') ui.renderGameOver(state);
      else if (from === 'shop') ui.renderShop(state);
      else if (from === 'encounter') ui.renderEncounter(state);
      else ui.renderTitle(state);
      audio.sfx('click');
    },
    submit: () => input.submit(),
    clearWord: () => input.clearWord(),
    buyJoker: (id) => {
      const res = state.buyJoker(id);
      if (res.ok) {
        audio.sfx('bell'); audio.sfx('coin');
        ui.renderShop(state);
        ui.toast(res.joker.name + ' joins your hand.', 'info');
        ui.flashServingPose();
      } else if (res.swap) {
        // M9: full hand — the shop now shows the retire-one picker.
        audio.sfx('click');
        ui.renderShop(state);
        ui.toast(res.msg, 'warn');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    swapJoker: (retireId) => {
      const res = state.swapJoker(retireId);
      if (res.ok) {
        audio.sfx('bell'); audio.sfx('coin');
        ui.renderShop(state);
        ui.toast(res.retired.name + ' retired. ' + res.joker.name + ' joins your hand.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    cancelSwap: () => {
      state.cancelSwap();
      ui.renderShop(state);
      audio.sfx('click');
    },
    buyConsumable: (id) => {
      const res = state.buyConsumable(id);
      if (res.ok) {
        audio.sfx('coin');
        ui.renderShop(state);
        ui.toast(res.needsLetter
          ? res.consumable.name + ' bought — pick a letter to banish.'
          : res.consumable.name + ' bought. It applies next round.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    chooseBanishLetter: (letter) => {
      const res = state.chooseBanishLetter(letter);
      if (res.ok) {
        audio.sfx('coin');
        ui.renderShop(state);
        ui.toast('The letter ' + res.letter + ' is banished from the next round.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    buySixthSlot: () => {
      const res = state.buySixthSlot();
      if (res.ok) {
        audio.sfx('bell'); audio.sfx('coin');
        ui.renderShop(state);
        ui.toast('A 6th joker slot opens in your hand.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    rerollShop: () => {
      const res = state.rerollShop();
      if (res.ok) {
        audio.sfx('coin');
        ui.renderShop(state);
        ui.toast('The shelves shift. New jokers, 10 coins.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    sellJoker: (id) => {
      const res = state.sellJoker(id);
      if (res.ok) {
        audio.sfx('coin');
        ui.renderShop(state);
        ui.toast(res.joker.name + ' sold for 8 coins.', 'info');
      } else {
        audio.sfx('reject');
        ui.toast(res.msg, 'error');
      }
    },
    skipShop: () => {
      state.skipShop();
      audio.sfx('click');
      if (state.phase === 'encounter') {
        ui.renderEncounter(state);
        audio.playScreen('encounter', state.round, state.seed);
        audio.sfx('encounter');
      } else if (state.phase === 'arena') {
        ui.renderArena(state);
        if (state.boss) audio.playScreen('arena', state.round, state.seed, { intro: 'grim-fanfare' });
        else audio.playScreen('arena', state.round, state.seed);
        if (state.boss) audio.sfx('boss');
      }
    },
    chooseEncounter: (i) => {
      const res = state.chooseEncounter(i);
      if (!res) return;
      audio.sfx('encounter');
      ui.renderArena(state);
      audio.playScreen('arena', state.round, state.seed);
      ui.toast('The stranger departs. ' + res.choice.desc, 'info');
    },
    chooseKing: (i) => {
      const res = state.chooseSpecialKing(i);
      if (!res) return;
      audio.sfx('bell');
      ui.renderGameOver(state);
      ui.toast(res.choice.desc, 'info');
    },
    continueEndless: () => {
      state.continueEndless();
      ui.renderArena(state);
      audio.playScreen('arena', state.round, state.seed);
    },
    closeEvolution: () => { /* overlay dismissed; game continues */ },
  };

  ui = new UI(document.getElementById('app'), images, handlers);
  input = new Input(state, ui, audio, (word, usedIdx, nowMs) => state.submitWord(word, usedIdx, nowMs));
  input.attach();

  // First interaction unlocks audio (autoplay policy).
  const unlockOnce = () => {
    if (audio.unlock()) audio.playScreen(screenForAudio(), state.round || 1, state.seed);
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce);
  window.addEventListener('keydown', unlockOnce);

  window.addEventListener('resize', () => backdrop.resize());

  if (SHOT) {
    await stageShot(SHOT, SEED, { state, ui });
    backdrop.mode = SHOT === 'start' ? 'title' : SHOT === 'end' ? 'plain' : 'arena';
  } else {
    ui.renderTitle(state);
    backdrop.mode = 'title';
  }
  requestAnimationFrame(loop);
}

function screenForAudio() {
  if (!state) return 'title';
  switch (state.phase) {
    case 'arena': return 'arena';
    case 'shop': return 'shop';
    case 'encounter': return 'encounter';
    case 'codex': return 'codex';
    case 'howto': return 'howto';
    case 'gameover': return 'gameover';
    default: return 'title';
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const time = now / 1000;
  if (state) {
    state.tick(dt);
    // Phase/screen sync (C4, FIX-GAME-3): every live phase change must
    // have a render. Handlers render directly (input.submit renders the
    // shop on a live round clear); this is the safety net for any
    // transition a handler misses. It only fires while a GAMEPLAY screen
    // (arena/shop/encounter/gameover) is showing, so it never yanks the
    // player out of the codex, how-to, or title.
    if (!SHOT && (ui.screen === 'arena' || ui.screen === 'shop' || ui.screen === 'encounter' || ui.screen === 'gameover')) {
      if (state.phase === 'shop' && ui.screen !== 'shop') {
        ui.renderShop(state);
        audio.playScreen('shop', state.round, state.seed);
      } else if (state.phase === 'encounter' && ui.screen !== 'encounter') {
        ui.renderEncounter(state);
        audio.playScreen('encounter', state.round, state.seed);
        audio.sfx('encounter');
      } else if (state.phase === 'arena' && ui.screen !== 'arena') {
        ui.renderArena(state);
        if (state.boss) audio.playScreen('arena', state.round, state.seed, { intro: 'grim-fanfare' });
        else audio.playScreen('arena', state.round, state.seed);
        if (state.boss) audio.sfx('boss');
      } else if (state.phase === 'gameover' && ui.screen !== 'gameover') {
        ui.renderGameOver(state);
        audio.playScreen('gameover', state.round, state.seed);
      }
    }
    if (state.phase === 'arena' && ui.screen === 'arena') ui.refreshArenaHud(state, now);
    // Backdrop mode follows the screen.
    backdrop.mode = state.phase === 'title' ? 'title'
      : state.boss && state.phase === 'arena' ? 'boss'
      : state.phase === 'arena' ? 'arena' : 'plain';
    // M-N3: in ?shot=play staging the gaze target is a fixed point on a
    // dragged/selected tile, so a left-vs-right two-frame comparison
    // shows the pupils moved. In live play the real cursor/drag wins.
    const look = state.gazeTarget || input.cursor;
    const drag = input.dragPos || (state.gazeTarget ? state.gazeTarget : null);
    backdrop.cursor = look;
    backdrop.dragPos = drag;
    backdrop.draw(time);
    ui.paintPortraits(time, look, drag);
  }
  if (SHOT && !shotReady) {
    shotReady = true;
    // One more painted frame before signalling, so the harness captures
    // the fully composited screen.
    requestAnimationFrame(() => { window.__shotReady = true; });
  }
}

boot().catch((e) => {
  console.error('[wordrot] boot failed:', e);
  const app = document.getElementById('app');
  if (app) app.innerHTML = '<div class="panel"><h2>THE DICTIONARY IS SEALED</h2><p>The game could not start. Please reload the page.</p></div>';
  window.__shotReady = true; // do not hang the harness on a boot error
});
