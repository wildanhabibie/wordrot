// ui.js — DOM screens: title, how-to-play, arena, shop, encounter,
// codex (Words + Gallery), game over, evolution overlay, feedback.
// All in-game text is FULL ENGLISH. No emojis.
import {
  paintPortraitOverlay, drawSilhouette, paintWarpPlate, paintEyeLayer,
  drawHangedManFigure, coverFitWindow,
} from './render.js';
import { assetEntry, plateFileFor, actionPoseFileFor, layerFilesFor } from './assets.js';
import { GALLERY } from './codex.js';
import { RECIPES, EVOLUTION_SCORE_BONUS, EVOLUTION_COIN_BONUS, whisperMessage } from './evolutions.js';
import { REROLL_COST, CONSUMABLES, SIXTH_SLOT_COST } from './jokers.js';

// Known plate files (bosses + merchants + specials). Encounter NPC plates
// are resolved dynamically from the manifest (plateFileFor), so plates
// the art agent adds later are picked up with no code change.
export const RASTER_NPC = {
  mute: { file: 'boss-mute.webp' },
  thief: { file: 'boss-thief.webp' },
  repeater: { file: 'boss-repeater.webp' },
  editor: { file: 'boss-editor.webp' },
  forgotten: { file: 'boss-forgotten.webp' },
  'merchant-shadow': { file: 'merchant-shadow-peddler.webp' },
  'merchant-bone': { file: 'merchant-bone-oracle.webp' },
  'merchant-doll': { file: 'merchant-doll-seller.webp' },
  'merchant-bird': { file: 'merchant-bird-apothecary.webp' },
  'merchant-photo': { file: 'merchant-photo-collector.webp' },
  'merchant-teeth': { file: 'merchant-lord-of-teeth.webp' },
  'merchant-candle': { file: 'merchant-candle-seller.webp' },
  keeper: { file: 'keeper.webp' },
  'hanged-man': { file: 'hanged-man.webp' },
  curtain: { file: 'curtain.webp' },
  'forgotten-king': { file: 'forgotten-king.webp' },
  'uninvited-guest': { file: 'uninvited-guest.webp' },
  bearer: { file: 'encounter-bearer.webp' }, // shop cameo + gallery page
  // Encounter plates (FIX-ART handoff §2): one entry per gallery id, so
  // encounter screens and the codex gallery resolve explicitly, not
  // only through the manifest fallback in plateFileFor.
  'eye-tailor': { file: 'encounter-eye-tailor.webp' },
  'second-counter': { file: 'encounter-second-counter.webp' },
  'mother-keys': { file: 'encounter-mother-keys.webp' },
  'rain-child': { file: 'encounter-rain-child.webp' },
  'empty-cradle': { file: 'encounter-empty-cradle.webp' },
  'long-neck': { file: 'encounter-long-neck.webp' },
  'porcelain-man': { file: 'encounter-porcelain-man.webp' },
  'two-shadows': { file: 'encounter-two-shadows.webp' },
  // Wick Child: no face eyes by design — the candle flame at plate
  // (50,14) is the gaze point (FIX-ART handoff §2).
  'wick-child': { file: 'encounter-wick-child.webp', gaze: { x: 50, y: 14 } },
  'blind-librarian': { file: 'encounter-blind-librarian.webp' },
  'well-fisher': { file: 'encounter-well-fisher.webp' },
  'ninth-hand': { file: 'encounter-ninth-hand.webp' },
  'telephone-child': { file: 'encounter-telephone-child.webp' },
  'buried-wing': { file: 'encounter-buried-wing.webp' },
  'painter-emptiness': { file: 'encounter-painter-emptiness.webp' },
};

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export class UI {
  constructor(root, images, handlers) {
    this.root = root;
    this.images = images; // file -> HTMLImageElement | null
    this.h = handlers;
    this.screen = null;
    this.portraits = []; // {canvas, npc} for per-frame painting
    this.hangedCanvases = []; // {canvas} DOM Hanged Man fallbacks
    this.actionPoseEls = []; // stacked action-pose <img>s (boss rule fires)
    this.fallbackSilhouettes = new Set(); // NPC ids still drawn as
    // silhouettes because no plate exists yet (PLATES-NOT-CANVAS-NOTE) —
    // listed in the build report, never silently left.
    this.codexTab = 'words';
    this.codexRarity = '';
    this.codexCategory = '';
    this.codexGalleryFilter = 'all'; // n3: All / Bosses / Merchants / Encounters
    this.toastTimer = null;
    this._lastHud = '';
  }

  // Record a silhouette fallback (missing plate) for the build report.
  _noteFallback(npcId) {
    this.fallbackSilhouettes.add(npcId);
    try { window.__wordrotFallbackSilhouettes = [...this.fallbackSilhouettes]; } catch { /* non-browser */ }
  }

  // Resolve the plate file for an NPC: static map first, then the manifest.
  _plateFile(npcId) {
    const known = RASTER_NPC[npcId];
    if (known && known.file) return known.file;
    return plateFileFor(npcId);
  }

  // --- Portrait components --------------------------------------------------
  // A portrait is, in order of preference:
  //  1. layered plates (bg + pentagram + figure + eye layer) where the art
  //     agent cut them — figure warps, pentagram pulses, real eyes move;
  //  2. a flat plate (warped at runtime when opts.warp) + drawn gaze eyes,
  //     or a cut eye layer moved instead when the manifest provides one;
  //  3. a canvas silhouette fallback (recorded in fallbackSilhouettes).
  // Canvas keeps ONLY abstract ornaments, gaze/blink/sway overlays and
  // animation effects — never a character silhouette by choice.
  portrait(npcId, opts = {}) {
    const wrap = el('div', 'portrait' + (opts.small ? ' small' : ''));
    const file = this._plateFile(npcId);
    const entry = file ? assetEntry(file) : null;
    const img = file ? this.images[file] : null;
    if (img) {
      const layers = layerFilesFor(file);
      const layerImg = (f) => (f ? this.images[f] : null);
      const bgImg = layerImg(layers.bg), figImg = layerImg(layers.fig),
        pentImg = layerImg(layers.pent), eyesImg = layerImg(layers.eyes);
      const eyeLayerFile = entry && entry.eye_layer;
      const eyeLayerImg = eyeLayerFile ? this.images[eyeLayerFile] : null;
      const known = RASTER_NPC[npcId];
      // Focus point for the cover-fit window (render.js): the eye line,
      // so tall plates shift their crop to keep the eyes in frame
      // (Eye Tailor 18.5%, Painter 12.6% would otherwise crop out).
      let focusY = 0.5;
      if (entry && entry.eyes) {
        const ys = [entry.eyes.left, entry.eyes.right].filter(Boolean).map((e) => e.y);
        if (ys.length) focusY = ys.reduce((a, b) => a + b, 0) / ys.length / 100;
      } else if (known && known.gaze) focusY = known.gaze.y / 100;
      const npc = {
        id: npcId,
        eyes: entry ? entry.eyes : null,
        eyeLayerImg: eyeLayerImg || eyesImg || null,
        // Plate dimensions for the cover-fit eye mapping (render.js):
        // without them the overlay assumes the plate fills the box.
        plateW: img.naturalWidth || null,
        plateH: img.naturalHeight || null,
        gaze: known && known.gaze ? known.gaze : null,
        focusY,
      };
      // object-position for tall plates in <img> form (bg/pent layers and
      // the flat plate): the same focus window the warp canvas uses, so
      // every layer of one portrait shows the same crop.
      const focusPos = () => {
        if (!npc.plateW || !npc.plateH) return null;
        const win = coverFitWindow(256, 320, npc.plateW, npc.plateH, npc.focusY);
        if (win.winH >= 1) return null;
        return `50% ${(win.wy0 / (1 - win.winH) * 100).toFixed(1)}%`;
      };
      const focusStyle = focusPos();
      const rec = { npc, live: !!opts.live, phase: (npcId.length * 1.7) % 6 };
      if (figImg && bgImg) {
        // Layered: bg plate, pulsing pentagram, warping figure, eye layer.
        const bg = document.createElement('img');
        bg.src = bgImg.src; bg.alt = npcId; bg.draggable = false; bg.className = 'p-layer p-bg';
        if (focusStyle) bg.style.objectPosition = focusStyle;
        wrap.appendChild(bg);
        if (pentImg) {
          const pent = document.createElement('img');
          pent.src = pentImg.src; pent.alt = ''; pent.draggable = false; pent.className = 'p-layer p-pent';
          if (focusStyle) pent.style.objectPosition = focusStyle;
          wrap.appendChild(pent);
        }
        const warpCv = document.createElement('canvas');
        warpCv.className = 'p-warp';
        warpCv.width = 256; warpCv.height = 320;
        wrap.appendChild(warpCv);
        rec.warpCanvas = warpCv; rec.warpImg = figImg;
      } else if (opts.warp) {
        // Flat plate, runtime slice-warp.
        const warpCv = document.createElement('canvas');
        warpCv.className = 'p-warp';
        warpCv.width = 256; warpCv.height = 320;
        wrap.appendChild(warpCv);
        rec.warpCanvas = warpCv; rec.warpImg = img;
      } else {
        const im = document.createElement('img');
        im.src = img.src; im.alt = npcId; im.draggable = false;
        if (focusStyle) im.style.objectPosition = focusStyle;
        wrap.appendChild(im);
      }
      if (npc.eyeLayerImg) {
        const elImg = document.createElement('img');
        elImg.src = npc.eyeLayerImg.src; elImg.alt = ''; elImg.draggable = false;
        elImg.className = 'p-layer p-eye-layer';
        wrap.appendChild(elImg);
        rec.eyeLayerEl = elImg;
      }
      const cv = document.createElement('canvas');
      cv.className = 'p-overlay';
      cv.width = 256; cv.height = 320;
      wrap.appendChild(cv);
      rec.canvas = cv;
      // Boss action pose (NPC-POSES-NOTE Priority 1): stacked, shown for
      // ~1–2 s when the boss rule fires, then crossfaded back to idle.
      // The pose plate has its OWN eye coordinates (manifest entry).
      const poseFile = actionPoseFileFor(npcId, file);
      const poseImg = poseFile ? this.images[poseFile] : null;
      if (poseImg) {
        const pIm = document.createElement('img');
        pIm.src = poseImg.src; pIm.alt = npcId + ' action'; pIm.draggable = false;
        pIm.className = 'p-action';
        wrap.appendChild(pIm);
        rec.actionPoseEl = pIm;
        const poseEntry = assetEntry(poseFile);
        rec.idleEyes = npc.eyes;
        rec.poseEyes = poseEntry ? poseEntry.eyes : npc.eyes;
        this.actionPoseEls.push(pIm);
      }
      this.portraits.push(rec);
    } else {
      const cv = document.createElement('canvas');
      cv.className = 'p-silhouette';
      cv.width = 256; cv.height = 320;
      wrap.appendChild(cv);
      this._noteFallback(npcId);
      this.portraits.push({ canvas: cv, npc: { id: npcId, silhouette: true } });
    }
    return wrap;
  }

  paintPortraits(time, cursor, dragPos) {
    for (const p of this.portraits) {
      if (p.warpCanvas && p.warpCanvas.isConnected && p.warpImg) {
        paintWarpPlate(p.warpCanvas, p.warpImg, time, p.phase || 0,
          p.npc.focusY != null ? p.npc.focusY : 0.5, p.cropBottom || 0);
      }
      if (!p.canvas || !p.canvas.isConnected) continue;
      if (p.npc.silhouette) drawSilhouette(p.canvas, p.npc.id, time, cursor, dragPos);
      else paintPortraitOverlay(p.canvas, p.npc, time, cursor, dragPos, { pulse: !!p.live });
      if (p.eyeLayerEl && p.eyeLayerEl.isConnected) {
        paintEyeLayer(p.eyeLayerEl, p.npc, time, cursor, dragPos);
      }
    }
    for (const hc of this.hangedCanvases) {
      if (!hc.canvas.isConnected) continue;
      const ctx = hc.canvas.getContext('2d');
      const w = hc.canvas.width, h = hc.canvas.height;
      ctx.clearRect(0, 0, w, h);
      drawHangedManFigure(ctx, w / 2, h * 0.18, w * 0.42, time, dragPos || cursor, w, h);
    }
  }

  // The Hanged Man, small and swaying: the plate (eyes closed, pendulum
  // around the beam anchor at top centre) when present, else a DOM canvas
  // figure painted by paintPortraits. Never draws overlay eyes on him.
  // With the OpenCV layers present (FIX-ART handoff §6), the FIGURE layer
  // swings around the manifest beam anchor while the background stays
  // still — the flat plate (whole image rotating) is only the fallback.
  hangedMan(opts = {}) {
    const wrap = el('div', 'hanged' + (opts.small ? ' small' : ''));
    const img = this.images['hanged-man.webp'];
    const figImg = this.images['hanged-man-fig.webp'];
    const bgImg = this.images['hanged-man-bg.webp'];
    const pentImg = this.images['hanged-man-pent.webp'];
    if (figImg && bgImg) {
      const bg = document.createElement('img');
      bg.src = bgImg.src; bg.alt = ''; bg.draggable = false;
      bg.className = 'hanged-layer hanged-bg';
      wrap.appendChild(bg);
      if (pentImg) {
        const pent = document.createElement('img');
        pent.src = pentImg.src; pent.alt = ''; pent.draggable = false;
        pent.className = 'hanged-layer hanged-pent';
        wrap.appendChild(pent);
      }
      const fig = document.createElement('img');
      fig.src = figImg.src; fig.alt = 'The Hanged Man'; fig.draggable = false;
      fig.className = 'hanged-layer hanged-plate hanged-fig';
      const anchor = (assetEntry('hanged-man-fig.webp') || {}).anchor || { x: 50, y: 3 };
      fig.style.transformOrigin = `${anchor.x}% ${anchor.y}%`;
      wrap.appendChild(fig);
    } else if (img) {
      const im = document.createElement('img');
      im.src = img.src; im.alt = 'The Hanged Man'; im.draggable = false;
      im.className = 'hanged-plate';
      wrap.appendChild(im);
    } else {
      const cv = document.createElement('canvas');
      cv.className = 'hanged-canvas';
      cv.width = 200; cv.height = 260;
      wrap.appendChild(cv);
      this.hangedCanvases.push({ canvas: cv });
      this._noteFallback('hanged-man');
    }
    if (opts.caption) wrap.appendChild(el('div', 'hanged-caption', opts.caption));
    return wrap;
  }

  // Flash the boss action pose + banner for ~1.5 s when a boss rule fires.
  flashBossAction() {
    this._flashActionPoses(true);
  }

  // Flash the merchant serving pose when a purchase succeeds (Priority 2).
  flashServingPose() {
    this._flashActionPoses(false);
  }

  _flashActionPoses(withBanner) {
    for (const p of this.portraits) {
      if (!p.actionPoseEl || !p.actionPoseEl.isConnected) continue;
      p.actionPoseEl.classList.add('show');
      if (p.poseEyes) p.npc.eyes = p.poseEyes; // pose plate's own sockets
      setTimeout(() => {
        p.actionPoseEl.classList.remove('show');
        if (p.idleEyes) p.npc.eyes = p.idleEyes;
      }, 1600);
    }
    if (!withBanner) return;
    const banner = this.root.querySelector('.boss-banner');
    if (banner) {
      banner.classList.add('firing');
      setTimeout(() => banner.classList.remove('firing'), 1600);
    }
  }

  // --- Screen plumbing ------------------------------------------------------
  // --- Shop (M-N4, FIX-GAME-3): compact strip layout so the whole shop
  // fits 763 px with NO page scroll and NO sticky bar over the supplies:
  // joker cards are horizontal strips (name/tier/effect left, BUY right),
  // supplies are compact rows, the merchant thumb is small, the coins
  // line is merged into the shop note, and the action bar is in-flow.
  show(screen) {
    this.screen = screen;
    this.portraits = [];
    this.hangedCanvases = [];
    this.actionPoseEls = [];
    this.root.classList.remove('boss-round');
    this.root.classList.remove('spread');
    this.root.classList.toggle('shop-screen', screen === 'shop');
    // M-N4: How to Play is a fixed-content screen with its own compact
    // styling (game/index.html #app.howto-screen) so it fits 763 px.
    this.root.classList.toggle('howto-screen', screen === 'howto');
    this.root.innerHTML = '';
  }

  toast(msg, kind = 'info') {
    let t = this.root.querySelector('.toast');
    if (!t) { t = el('div', 'toast'); this.root.appendChild(t); }
    t.textContent = msg;
    t.className = 'toast show ' + kind;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.className = 'toast'; }, 2200);
  }

  shakeTiles() {
    const tiles = this.root.querySelector('#tiles');
    if (!tiles) return;
    tiles.classList.remove('shake');
    void tiles.offsetWidth;
    tiles.classList.add('shake');
  }

  muteButton() {
    const b = el('button', 'mute-btn', this.h.isMuted() ? 'SOUND: OFF' : 'SOUND: ON');
    b.addEventListener('click', () => {
      const m = this.h.toggleMute();
      b.textContent = m ? 'SOUND: OFF' : 'SOUND: ON';
    });
    return b;
  }

  // --- Title ------------------------------------------------------------------
  renderTitle(state) {
    this.show('title');
    // The Hanged Man leads the title screen: his plate (or canvas
    // fallback) stands BESIDE the hero image in the first screen, so he
    // is never covered by it again (M4). The hero is resized down to
    // make room; the wordmark sits on a dark backing panel so the
    // pentagram arc never cuts through the letters.
    const topRow = el('div', 'title-hero-row');
    topRow.appendChild(this.hangedMan({}));
    const hero = this.images['title-hero.webp'];
    if (hero) {
      // M-N2: the Keeper hero plate warps like the encounter portraits
      // (same slice-warp amplitude, own phase) — the title's Keeper
      // used to be a frozen flat plate (0.00% region change).
      const cv = document.createElement('canvas');
      cv.className = 'hero-warp';
      cv.width = 384; cv.height = 684;
      topRow.appendChild(cv);
      this.portraits.push({ warpCanvas: cv, warpImg: hero, phase: 1.3,
        // m-N4: crop the baked-in BEGIN / CODEX / HOW TO PLAY strip off
        // the plate's base (bottom ~8%); the real menu buttons sit below.
        cropBottom: 0.08,
        npc: { id: 'keeper-title', focusY: 0.5 } });
    }
    this.root.appendChild(topRow);
    const name = el('div', 'game-title');
    name.innerHTML = '<span class="wordrot">WORDROT</span><span class="subtitle">THE LAST DICTIONARY</span>';
    this.root.appendChild(name);
    this.root.appendChild(el('p', 'tagline', 'The world is losing its words. You keep the last dictionary. Spell — or be forgotten.'));
    const btns = el('div', 'btn-col');
    const begin = el('button', 'btn big', 'BEGIN');
    begin.addEventListener('click', () => this.h.begin());
    const codex = el('button', 'btn', 'CODEX');
    codex.addEventListener('click', () => this.h.openCodex('title'));
    const howto = el('button', 'btn', 'HOW TO PLAY');
    howto.addEventListener('click', () => this.h.openHowTo('title'));
    btns.append(begin, codex, howto);
    this.root.appendChild(btns);
    const foot = el('div', 'foot-row');
    foot.appendChild(this.muteButton());
    foot.appendChild(el('span', 'foot-note', 'Seeded run · No network · Words are weapons'));
    this.root.appendChild(foot);
    // TAG-NOTE: the timmyanjing maker's mark + cross-reference to the
    // Blender edition on Reddit.
    this.root.appendChild(el('div', 'tag-mark', 'A timmyanjing game — the Blender edition plays on Reddit: r/timmyanjing'));
    if (state.codex.failed) this.toast('Collection will not be saved in this browser', 'warn');
  }

  // --- How to play ------------------------------------------------------------
  renderHowTo(from) {
    this.show('howto');
    // M3: the column spreads over the viewport (no black void at the
    // bottom) and the lower panel adds the Keeper's advice + a worked
    // evolution example.
    this.root.classList.add('spread');
    const wrap = el('div', 'panel howto');
    wrap.appendChild(el('h2', '', 'HOW TO PLAY'));
    const lines = [
      ['THE LOOP', '9 letters, one target score. Spell words before the timer runs out — or the Rot wins.'],
      ['SPELLING', 'Click tiles or type. Longer and rarer letters score more. Fast words in a row build a combo, up to x2.5.'],
      ['COINS & SHOP', 'Words earn coins. Between rounds, buy ONE Joker — a passive card that bends the rules. Reroll for 10 coins, or sell one back for 8.'],
      ['EVOLUTION', 'Play BOTH words of a recipe in one run (FIRE + WATER = STEAM): +250 score, +25 coins, a Mythic entry. One half played shows you what to find.'],
      ['BOSSES', 'Every 5th round a Boss rewrites language itself: silenced vowels, stolen letters, banned repeats (this round only), rewritten tiles, worthless common words.'],
      ['CODEX', 'Every new word you find is collected forever, with rarity and a definition. Find them all.'],
      ['WIN', 'Clear round 25 to save the dictionary. Then keep going — the Rot never stops.'],
    ];
    for (const [t, d] of lines) {
      const row = el('div', 'howto-row');
      row.appendChild(el('strong', '', t));
      row.appendChild(el('span', '', d));
      wrap.appendChild(row);
    }
    const back = el('button', 'btn', 'BACK');
    back.addEventListener('click', () => this.h.back(from));
    wrap.appendChild(back);
    this.root.appendChild(wrap);
    // Lower panel: the Keeper's advice + a worked evolution.
    const advice = el('div', 'panel howto-lower');
    // m-N5 (judge 4): no caption on the 48 px advice thumb — 'HE WATCHES'
    // clipped at its right edge ('HE WATCH…'). The advice text beside it
    // already names the Keeper.
    advice.appendChild(this.hangedMan({ small: true }));
    const aText = el('div', 'advice-text');
    aText.appendChild(el('strong', '', "THE KEEPER'S ADVICE"));
    aText.appendChild(el('div', '', 'Long words buy time: 6 letters or more add seconds to the clock.'));
    aText.appendChild(el('div', '', 'Watch the whisper line — the dictionary tells you which recipe your letters can start.'));
    aText.appendChild(el('div', '', 'Spend your coins: supplies and a 6th joker slot wait in every shop.'));
    advice.appendChild(aText);
    this.root.appendChild(advice);
    const demo = el('div', 'panel howto-demo');
    demo.appendChild(el('div', 'demo-label', 'ONE EVOLUTION, WORKED'));
    const demoRow = el('div', 'demo-tiles');
    for (const ch of 'FIRE') demoRow.appendChild(el('span', 'tile demo-tile', ch));
    demoRow.appendChild(el('span', 'demo-plus', '+'));
    for (const ch of 'WATER') demoRow.appendChild(el('span', 'tile demo-tile', ch));
    demoRow.appendChild(el('span', 'demo-plus', '='));
    for (const ch of 'STEAM') demoRow.appendChild(el('span', 'tile demo-tile evo', ch));
    demo.appendChild(demoRow);
    demo.appendChild(el('div', 'demo-note', 'STEAM: +250 score, +25 coins, and the word itself counts double.'));
    this.root.appendChild(demo);
  }

  // --- Arena ------------------------------------------------------------------
  renderArena(state) {
    this.show('arena');
    // Boss rounds get a compact lower panel + banner thumb (M8: keep the
    // whole round, incl. the Hanged Man lower panel, inside 763 px).
    this.root.classList.toggle('boss-round', !!state.boss);
    const s = state;
    // Header: round, timer, coins, mute.
    const head = el('div', 'arena-head');
    head.appendChild(el('div', 'round-label', 'ROUND ' + s.round + (s.boss ? ' — BOSS' : '')));
    const coins = el('div', 'coins', 'COINS ' + s.coins);
    coins.id = 'coin-count';
    head.appendChild(coins);
    head.appendChild(this.muteButton());
    this.root.appendChild(head);

    // Boss banner with the boss portrait as a left thumb (keeps boss
    // rounds within the 763 px viewport; the separate boss row overflowed).
    if (s.boss) {
      const banner = el('div', 'boss-banner');
      banner.appendChild(this.portrait(s.boss.id, { small: true, warp: true, live: true }));
      const bText = el('div', 'boss-text');
      bText.appendChild(el('strong', '', s.boss.name.toUpperCase() + ' — ' + s.boss.face.toUpperCase()));
      bText.appendChild(el('span', '', s.boss.rule));
      banner.appendChild(bText);
      this.root.appendChild(banner);
    }

    // Timer bar + score vs target.
    const timerWrap = el('div', 'timer-wrap');
    const timerBar = el('div', 'timer-bar'); timerBar.id = 'timer-bar';
    const timerText = el('div', 'timer-text', Math.ceil(s.timeLeft) + 's'); timerText.id = 'timer-text';
    timerWrap.append(timerBar, timerText);
    this.root.appendChild(timerWrap);
    const scoreRow = el('div', 'score-row');
    scoreRow.appendChild(el('div', 'score', 'SCORE '));
    const sc = el('span', 'score-num', String(s.roundScore)); sc.id = 'score-num';
    scoreRow.appendChild(sc);
    // m-N3: the target carries the same visual weight as the score — it
    // is the number that decides the run, not small grey type.
    const tg = el('div', 'target');
    tg.appendChild(document.createTextNode(' / TARGET '));
    tg.appendChild(el('span', 'target-num', String(s.target)));
    scoreRow.appendChild(tg);
    const combo = el('div', 'combo', 'COMBO x' + (1 + 0.25 * Math.min(s.comboIndex, 6)).toFixed(2));
    combo.id = 'combo-label';
    scoreRow.appendChild(combo);
    this.root.appendChild(scoreRow);
    const comboWrap = el('div', 'combo-wrap');
    const comboBar = el('div', 'combo-bar'); comboBar.id = 'combo-bar';
    comboWrap.appendChild(comboBar);
    this.root.appendChild(comboWrap);

    // Current word + submit.
    const wordRow = el('div', 'word-row');
    const cur = el('div', 'current-word', ''); cur.id = 'current-word';
    wordRow.appendChild(cur);
    const submit = el('button', 'btn submit-btn', 'SUBMIT'); submit.id = 'submit-btn';
    submit.addEventListener('click', () => this.h.submit());
    const clear = el('button', 'btn ghost', 'CLEAR'); clear.id = 'clear-btn';
    clear.addEventListener('click', () => this.h.clearWord());
    wordRow.append(submit, clear);
    this.root.appendChild(wordRow);

    // Letter tiles.
    const tiles = el('div', 'tiles'); tiles.id = 'tiles';
    s.pool.forEach((letter, i) => {
      const t = el('button', 'tile', letter);
      t.dataset.idx = String(i);
      t.dataset.letter = letter;
      tiles.appendChild(t);
    });
    this.root.appendChild(tiles);
    const hint = el('div', 'hint', 'Click tiles or type. Enter submits. Backspace removes a letter.');
    this.root.appendChild(hint);
    // M2 whisper line: recipes the pool can start right now, named
    // before any component is played. Refreshed after every submit.
    const whisper = el('div', 'whisper'); whisper.id = 'whisper';
    this.root.appendChild(whisper);
    this.updateWhisper(state);

    // Active jokers.
    if (s.jokers.length) {
      const jr = el('div', 'joker-row');
      jr.appendChild(el('span', 'joker-label', 'JOKERS:'));
      for (const id of s.jokers) {
        const j = this.h.jokerById(id);
        const chip = el('span', 'joker-chip', j ? j.name : id);
        chip.title = j ? j.effect : '';
        jr.appendChild(chip);
      }
      this.root.appendChild(jr);
    }

    // Played words.
    const played = el('div', 'played');
    played.appendChild(el('div', 'played-label', 'WORDS PLAYED'));
    const list = el('div', 'played-list'); list.id = 'played-list';
    for (const w of s.playedThisRound.slice(-8)) list.appendChild(el('span', 'played-word', w));
    if (!s.playedThisRound.length) list.appendChild(el('span', 'played-empty', 'None yet — spell your first word.'));
    played.appendChild(list);
    this.root.appendChild(played);

    // Lower panel (M3): fills the arena's empty lower half on EVERY round
    // — the Hanged Man swaying small beside a discovered-words ticker,
    // over the now clearly visible pentagram. Not only on boss rounds.
    const lower = el('div', 'arena-lower');
    lower.appendChild(this.hangedMan({ small: true, caption: 'THE HANGED MAN WATCHES' }));
    const tickWrap = el('div', 'ticker-wrap');
    tickWrap.appendChild(el('div', 'ticker-label', 'DISCOVERED IN THIS RUN'));
    const tick = el('div', 'ticker'); tick.id = 'ticker';
    tickWrap.appendChild(tick);
    // m-N1: the codex count has an id so refreshArenaHud can update it
    // live after every submit (it used to freeze at the round-start value).
    const tickCount = el('div', 'ticker-count', 'Codex: ' + s.codex.wordCount() + ' words collected');
    tickCount.id = 'ticker-count';
    tickWrap.appendChild(tickCount);
    lower.appendChild(tickWrap);
    this.root.appendChild(lower);
    this.updateTicker(s);

    // Codex shortcut.
    const codexBtn = el('button', 'btn ghost small-btn', 'CODEX');
    codexBtn.addEventListener('click', () => this.h.openCodex('arena'));
    this.root.appendChild(codexBtn);
    this._lastHud = '';
  }

  // M2 whisper line (see renderArena): up to 2 recipes the current pool
  // can start, named before any component is played.
  updateWhisper(state) {
    const w = this.root.querySelector('#whisper');
    if (!w) return;
    const hints = state.whisperHints || [];
    w.textContent = hints.length
      ? hints.map((h) => whisperMessage(h)).join('  ·  ')
      : '';
    w.classList.toggle('show', hints.length > 0);
  }

  // Discovered-words ticker: the run's recent words, latest first.
  updateTicker(state) {
    const tick = this.root.querySelector('#ticker');
    if (!tick) return;
    const words = [...state.playedThisRun].slice(-10).reverse();
    tick.innerHTML = '';
    if (!words.length) {
      tick.appendChild(el('span', 'ticker-empty', 'No words yet — the dictionary waits.'));
      return;
    }
    for (const w of words) tick.appendChild(el('span', 'ticker-word', w));
  }

  // Light per-frame HUD update (timer bar, combo bar, score, coins).
  refreshArenaHud(state, nowMs) {
    const bar = this.root.querySelector('#timer-bar');
    if (!bar) return;
    // M-N1: banked time can push timeLeft above timeLimit; the bar clamps.
    const frac = Math.max(0, Math.min(1, state.timeLeft / state.timeLimit));
    bar.style.width = (frac * 100).toFixed(1) + '%';
    bar.classList.toggle('low', frac < 0.25);
    const tt = this.root.querySelector('#timer-text');
    if (tt) tt.textContent = Math.ceil(state.timeLeft) + 's';
    const sc = this.root.querySelector('#score-num');
    if (sc) sc.textContent = String(state.roundScore);
    const cc = this.root.querySelector('#coin-count');
    if (cc) cc.textContent = 'COINS ' + state.coins;
    const cl = this.root.querySelector('#combo-label');
    if (cl) cl.textContent = 'COMBO x' + (1 + 0.25 * Math.min(state.comboIndex, 6)).toFixed(2);
    const cb = this.root.querySelector('#combo-bar');
    if (cb) {
      let fracC = 0;
      if (state.lastValidAtMs != null) {
        const win = state.comboWindowMs();
        fracC = Math.max(0, Math.min(1, 1 - (nowMs - state.lastValidAtMs) / win)); // m3: clamp to [0,1]
      }
      cb.style.width = (fracC * 100).toFixed(1) + '%';
    }
    const cur = this.root.querySelector('#current-word');
    if (cur) {
      const word = state.currentWord.map((s) => s.letter).join('');
      if (cur.textContent !== word) cur.textContent = word || '—';
    }
    // m-N1: the arena codex count updates live as words are discovered.
    const tc = this.root.querySelector('#ticker-count');
    if (tc) tc.textContent = 'Codex: ' + state.codex.wordCount() + ' words collected';
    const sub = this.root.querySelector('#submit-btn');
    if (sub) sub.disabled = state.currentWord.length < 3;
  }

  // After a successful submit: clear tile selection, refresh the played
  // list and the HUD (the tiles themselves only rebuild on pool mutation).
  afterSubmit(state) {
    const tiles = this.root.querySelectorAll('.tile.selected');
    tiles.forEach((t) => t.classList.remove('selected'));
    const list = this.root.querySelector('#played-list');
    if (list) {
      list.innerHTML = '';
      for (const w of state.playedThisRound.slice(-8)) list.appendChild(el('span', 'played-word', w));
      if (!state.playedThisRound.length) list.appendChild(el('span', 'played-empty', 'None yet — spell your first word.'));
    }
    this.updateTicker(state);
    this.updateWhisper(state);
    this.refreshArenaHud(state, performance.now());
  }

  // Re-render tiles after a pool mutation (thief/editor), preserving selection.
  refreshTiles(state) {
    const tiles = this.root.querySelector('#tiles');
    if (!tiles) return;
    const selected = new Set(state.currentWord.map((s) => s.idx));
    tiles.innerHTML = '';
    state.pool.forEach((letter, i) => {
      const t = el('button', 'tile' + (selected.has(i) ? ' selected' : ''), letter);
      t.dataset.idx = String(i);
      t.dataset.letter = letter;
      tiles.appendChild(t);
    });
    const list = this.root.querySelector('#played-list');
    if (list) {
      list.innerHTML = '';
      for (const w of state.playedThisRound.slice(-8)) list.appendChild(el('span', 'played-word', w));
    }
  }

  floatScore(word, score, notes, timeBonus) {
    const cur = this.root.querySelector('#current-word');
    if (!cur) return;
    // Valid word: bone flash on the word box + rising score popup.
    cur.classList.add('flash-valid');
    setTimeout(() => cur.classList.remove('flash-valid'), 350);
    // M-N1: long words buy time — show the "+2s" next to the points so
    // the time economy is visible in a still.
    const f = el('div', 'float-score', '+' + score + '  ' + word + (timeBonus ? '  +' + timeBonus + 's' : ''));
    if (notes && notes.length) f.title = notes.join(', ');
    cur.parentElement.appendChild(f);
    setTimeout(() => f.remove(), 1400);
  }

  // --- Shop -------------------------------------------------------------------
  renderShop(state) {
    this.show('shop');
    this.root.appendChild(el('h2', 'screen-title', 'THE SHOP'));
    const m = state.merchant;
    const shopRow = el('div', 'shop-row');
    const mWrap = el('div', 'merchant');
    if (m) {
      mWrap.appendChild(this.portrait(m.id, { small: true, warp: true, live: true }));
      const mText = el('div', 'merchant-text');
      mText.appendChild(el('div', 'merchant-name', m.name));
      mText.appendChild(el('div', 'merchant-flavor', m.flavor));
      mWrap.appendChild(mText);
    }
    shopRow.appendChild(mWrap);
    this.root.appendChild(shopRow);
    if (state.bearerCameo) {
      this.root.appendChild(el('div', 'cameo', 'A customer in a thousand masks browses the shelves. He buys nothing, and pays for everything.'));
    }
    // M-N4: coins merged into the shop note — one line, not two.
    this.root.appendChild(el('div', 'shop-note', 'Buy ONE joker, or skip. Your slots: ' + state.jokers.length + '/' + state.maxJokerSlots + ' · COINS ' + state.coins));
    // Owned jokers — sell one back for 8 coins, freeing its slot (M1/M9).
    if (state.jokers.length) {
      const owned = el('div', 'owned-row');
      owned.appendChild(el('span', 'joker-label', 'YOUR JOKERS:'));
      for (const id of state.jokers) {
        const j = this.h.jokerById(id);
        const chip = el('span', 'owned-joker', (j ? j.name : id) + ' ');
        const sell = el('button', 'sell-btn', 'SELL +8');
        sell.addEventListener('click', () => this.h.sellJoker(id));
        chip.appendChild(sell);
        owned.appendChild(chip);
      }
      this.root.appendChild(owned);
    }
    const cards = el('div', 'joker-cards');
    for (const offer of state.shopOffers) {
      const card = el('div', 'joker-card tier-' + offer.tier.toLowerCase());
      card.appendChild(el('div', 'joker-name', offer.name));
      card.appendChild(el('div', 'joker-tier', offer.tier + ' — ' + offer.price + ' COINS'));
      card.appendChild(el('div', 'joker-effect', offer.effect));
      if (offer.warning) card.appendChild(el('div', 'joker-warning', offer.warning));
      const buy = el('button', 'btn buy-btn', 'BUY ' + offer.price);
      // M9: do NOT disable BUY on full slots — clicking it opens the
      // retire-one swap picker instead of refusing outright.
      buy.disabled = state.coins < offer.price || state.shopBought;
      buy.addEventListener('click', () => this.h.buyJoker(offer.id));
      card.appendChild(buy);
      cards.appendChild(card);
    }
    if (!state.shopOffers.length) cards.appendChild(el('div', 'shop-note', 'No jokers left to offer — the shelves are bare.'));
    this.root.appendChild(cards);
    // M9 swap-at-full-slots: buying with a full hand opens a picker to
    // retire one owned joker (no refund) for the offered one.
    if (state.pendingSwap) {
      const swap = el('div', 'panel swap-panel');
      const offered = this.h.jokerById(state.pendingSwap);
      swap.appendChild(el('strong', '', 'YOUR HAND IS FULL — RETIRE ONE JOKER FOR ' + (offered ? offered.name.toUpperCase() : 'THE OFFER') + '?'));
      swap.appendChild(el('div', 'swap-note', 'The retired joker is gone. No refund.'));
      for (const id of state.jokers) {
        const j = this.h.jokerById(id);
        const row = el('div', 'swap-row');
        row.appendChild(el('span', '', (j ? j.name : id) + ' — ' + (j ? j.effect : '')));
        const ret = el('button', 'btn ghost swap-btn', 'RETIRE');
        ret.addEventListener('click', () => this.h.swapJoker(id));
        row.appendChild(ret);
        swap.appendChild(row);
      }
      const cancel = el('button', 'btn ghost', 'KEEP MY HAND');
      cancel.addEventListener('click', () => this.h.cancelSwap());
      swap.appendChild(cancel);
      this.root.appendChild(swap);
    }
    // M1 banish letter picker: choose which pool letter never returns
    // next round (letters of the round just played).
    if (state.pendingBanish) {
      const ban = el('div', 'panel banish-panel');
      ban.appendChild(el('strong', '', 'BANISH A LETTER — PICK ONE FROM THE LAST POOL'));
      const letters = el('div', 'banish-letters');
      for (const L of [...new Set(state.pool)]) {
        const b = el('button', 'btn ghost banish-letter', L);
        b.addEventListener('click', () => this.h.chooseBanishLetter(L));
        letters.appendChild(b);
      }
      ban.appendChild(letters);
      this.root.appendChild(ban);
    }
    // M1 consumables row (every shop) + the 6th joker slot for sale.
    const cons = el('div', 'consumables');
    cons.appendChild(el('div', 'cons-label', 'SUPPLIES — EVERY VISIT, NEXT ROUND'));
    const consRow = el('div', 'cons-row');
    for (const c of CONSUMABLES) {
      const bought = state.boughtConsumables && state.boughtConsumables.has(c.id);
      const card = el('div', 'cons-card');
      card.appendChild(el('div', 'cons-name', c.name));
      card.appendChild(el('div', 'cons-effect', c.effect));
      const buy = el('button', 'btn ghost cons-btn', bought ? 'BOUGHT' : 'BUY ' + c.price);
      buy.disabled = bought || state.coins < c.price;
      buy.addEventListener('click', () => this.h.buyConsumable(c.id));
      card.appendChild(buy);
      consRow.appendChild(card);
    }
    cons.appendChild(consRow);
    // 6th joker slot: 60 coins, once per run.
    if (!state.slotBought && state.maxJokerSlots < 6) {
      const slot = el('div', 'slot-card');
      slot.appendChild(el('div', 'cons-name', '6TH JOKER SLOT'));
      slot.appendChild(el('div', 'cons-effect', 'One more joker in your hand, for the rest of the run. Once per run.'));
      const buy = el('button', 'btn ghost cons-btn', 'BUY ' + SIXTH_SLOT_COST);
      buy.disabled = state.coins < SIXTH_SLOT_COST;
      buy.addEventListener('click', () => this.h.buySixthSlot());
      slot.appendChild(buy);
      cons.appendChild(slot);
    } else if (state.maxJokerSlots >= 6) {
      cons.appendChild(el('div', 'cons-note', 'Your hand holds 6 jokers — the widest it goes.'));
    }
    this.root.appendChild(cons);
    // Reroll (M1/M9): 10 coins for 3 fresh seeded offers, repeatable.
    // Bottom actions share one sticky row so both fit in 763 px (M8).
    const actions = el('div', 'shop-actions');
    const reroll = el('button', 'btn ghost reroll-btn', 'REROLL — 10 COINS');
    reroll.disabled = state.coins < REROLL_COST;
    reroll.addEventListener('click', () => this.h.rerollShop());
    const skip = el('button', 'btn big skip-btn', 'SKIP — NEXT ROUND');
    skip.addEventListener('click', () => this.h.skipShop());
    actions.append(reroll, skip);
    this.root.appendChild(actions);
  }

  // --- Encounter ----------------------------------------------------------------
  renderEncounter(state) {
    this.show('encounter');
    // M3: spread the column so the encounter does not end in a black void.
    this.root.classList.add('spread');
    const enc = state.encounter;
    this.root.appendChild(el('h2', 'screen-title', 'A STRANGER'));
    // M-N4: the encounter portrait is capped at 170 px wide (212 tall)
    // so the whole encounter fits 763 px — the full 256 px plate (320
    // tall) pushed the lower panel below the fold.
    const encPortrait = el('div', 'enc-portrait');
    encPortrait.appendChild(this.portrait(enc.id, { warp: true, live: true }));
    this.root.appendChild(encPortrait);
    this.root.appendChild(el('div', 'enc-name', enc.name));
    for (const line of enc.lines) this.root.appendChild(el('p', 'enc-line', line));
    const choices = el('div', 'btn-col');
    enc.choices.forEach((c, i) => {
      const b = el('button', 'btn choice-btn', c.label + ' — ' + c.desc);
      b.addEventListener('click', () => this.h.chooseEncounter(i));
      choices.appendChild(b);
    });
    this.root.appendChild(choices);
    // Lower panel (M3): the Hanged Man presides over the meeting, with
    // the run's standing beside him.
    const lower = el('div', 'enc-lower');
    lower.appendChild(this.hangedMan({ small: true, caption: 'HE WATCHES' }));
    const lText = el('div', 'enc-lower-text');
    lText.appendChild(el('div', 'enc-lower-line', 'Round ' + state.round + ' of the run — ' + state.coins + ' coins in hand.'));
    lText.appendChild(el('div', 'enc-lower-line', 'Codex: ' + state.codex.wordCount() + ' words · ' + state.codex.gallery.size + ' faces met.'));
    lText.appendChild(el('div', 'enc-lower-line', 'Choose well. Strangers remember.'));
    lower.appendChild(lText);
    this.root.appendChild(lower);
  }

  // --- Codex ----------------------------------------------------------------------
  renderCodex(state) {
    this.show('codex');
    this.root.appendChild(el('h2', 'screen-title', 'THE CODEX'));
    const tabs = el('div', 'tabs');
    const tw = el('button', 'tab' + (this.codexTab === 'words' ? ' active' : ''), 'WORDS (' + state.codex.wordCount() + ')');
    tw.addEventListener('click', () => { this.codexTab = 'words'; this.renderCodex(state); });
    const tg = el('button', 'tab' + (this.codexTab === 'gallery' ? ' active' : ''), 'GALLERY (' + state.codex.gallery.size + '/' + GALLERY.length + ')');
    tg.addEventListener('click', () => { this.codexTab = 'gallery'; this.renderCodex(state); });
    tabs.append(tw, tg);
    this.root.appendChild(tabs);

    if (this.codexTab === 'words') {
      const filters = el('div', 'filters');
      const rSel = el('select', 'filter');
      rSel.innerHTML = '<option value="">All rarities</option><option>Common</option><option>Uncommon</option><option>Rare</option><option>Mythic</option>';
      rSel.value = this.codexRarity;
      rSel.addEventListener('change', () => { this.codexRarity = rSel.value; this.renderCodex(state); });
      const cSel = el('select', 'filter');
      cSel.innerHTML = '<option value="">All categories</option><option>Elemental</option><option>Celestial</option><option>Dark</option><option>Mundane</option>';
      cSel.value = this.codexCategory;
      cSel.addEventListener('change', () => { this.codexCategory = cSel.value; this.renderCodex(state); });
      filters.append(rSel, cSel);
      this.root.appendChild(filters);
      const words = state.codex.wordsBy({
        rarity: this.codexRarity || null,
        category: this.codexCategory || null,
      });
      const list = el('div', 'codex-words');
      if (!words.length) {
        // M3: the empty state spreads over the viewport and gains a
        // codex-progress panel with the Hanged Man presiding — no void.
        this.root.classList.add('spread');
        list.appendChild(el('div', 'codex-empty', 'No words discovered yet. Spell words in a run to collect them.'));
        const prog = el('div', 'panel codex-progress');
        prog.appendChild(this.hangedMan({ small: true, caption: 'HE KEEPS THE COUNT' }));
        const pText = el('div', 'progress-text');
        pText.appendChild(el('strong', '', 'THE COLLECTION SO FAR'));
        pText.appendChild(el('div', '', state.codex.wordCount() + ' of 36,248 words discovered.'));
        pText.appendChild(el('div', '', state.codex.gallery.size + ' of ' + GALLERY.length + ' faces met.'));
        pText.appendChild(el('div', '', state.stats.evolutionsFound + ' evolutions found this run.'));
        pText.appendChild(el('div', '', 'Every word you spell is kept forever — even the small ones.'));
        prog.appendChild(pText);
        list.appendChild(prog);
        // Empty state (M3): fill the void with a gallery preview strip —
        // the faces you have met so far, or locked silhouettes to chase.
        const strip = el('div', 'gallery-strip');
        strip.appendChild(el('div', 'strip-label', 'FACES YOU HAVE MET'));
        const stripRow = el('div', 'strip-row');
        for (const page of GALLERY.slice(0, 6)) {
          const cell = el('div', 'strip-cell');
          if (state.codex.hasGallery(page.id)) {
            cell.appendChild(this.portrait(page.id, { small: true }));
            cell.appendChild(el('div', 'strip-name', page.name));
          } else {
            cell.appendChild(el('div', 'gallery-locked strip-locked', '?'));
            cell.appendChild(el('div', 'strip-name', '???'));
          }
          stripRow.appendChild(cell);
        }
        strip.appendChild(stripRow);
        strip.appendChild(el('div', 'strip-note', 'Open the GALLERY tab to see all ' + GALLERY.length + ' faces.'));
        list.appendChild(strip);
      }
      for (const [w, v] of words.slice(0, 300)) {
        const row = el('div', 'codex-word');
        row.appendChild(el('strong', '', w));
        row.appendChild(el('span', 'rarity rarity-' + v.rarity.toLowerCase(), v.rarity));
        row.appendChild(el('span', 'cat', v.category));
        row.appendChild(el('span', 'def', v.def));
        row.appendChild(el('span', 'found', 'Round ' + v.round));
        list.appendChild(row);
      }
      this.root.appendChild(list);
      if (state.nearRecipes.length) {
        const near = el('div', 'revealed near-recipes');
        near.appendChild(el('strong', '', 'RECIPES NEAR — ONE WORD AWAY'));
        for (const result of state.nearRecipes) {
          const recipe = RECIPES.find((x) => x.result === result);
          if (recipe) near.appendChild(el('div', '', recipe.a + ' + ' + recipe.b + ' = ' + recipe.result + ' — find the missing word!'));
        }
        this.root.appendChild(near);
      }
      if (state.revealedRecipes.length) {
        const rev = el('div', 'revealed');
        rev.appendChild(el('strong', '', 'REVEALED RECIPES'));
        for (const r of state.revealedRecipes) {
          const recipe = RECIPES.find((x) => x.result === r);
          if (recipe) rev.appendChild(el('div', '', recipe.a + ' + ' + recipe.b + ' = ' + recipe.result));
        }
        this.root.appendChild(rev);
      }
    } else {
      // n3: gallery filter — All / Bosses / Merchants / Encounters.
      // (The Keeper and the Hanged Man are grouped with Encounters:
      // they are met in play, not bought in the shop or fought as bosses.)
      const filters = el('div', 'filters');
      const gSel = el('select', 'filter');
      gSel.innerHTML = '<option value="all">All faces</option><option value="bosses">Bosses</option><option value="merchants">Merchants</option><option value="encounters">Encounters</option>';
      gSel.value = this.codexGalleryFilter;
      gSel.addEventListener('change', () => { this.codexGalleryFilter = gSel.value; this.renderCodex(state); });
      filters.appendChild(gSel);
      this.root.appendChild(filters);
      const BOSS_IDS = new Set(['mute', 'thief', 'repeater', 'editor', 'forgotten']);
      const MERCHANT_IDS = new Set(['merchant-shadow', 'merchant-bone', 'merchant-doll', 'merchant-bird', 'merchant-photo', 'merchant-teeth', 'merchant-candle']);
      const pages = GALLERY.filter((page) => {
        if (this.codexGalleryFilter === 'bosses') return BOSS_IDS.has(page.id);
        if (this.codexGalleryFilter === 'merchants') return MERCHANT_IDS.has(page.id);
        if (this.codexGalleryFilter === 'encounters') return !BOSS_IDS.has(page.id) && !MERCHANT_IDS.has(page.id);
        return true;
      });
      const grid = el('div', 'gallery-grid');
      for (const page of pages) {
        const unlocked = state.codex.hasGallery(page.id);
        const card = el('div', 'gallery-card' + (unlocked ? '' : ' locked'));
        if (unlocked) {
          card.appendChild(this.portrait(page.id, { small: true }));
          card.appendChild(el('div', 'gallery-name', page.name));
          card.appendChild(el('div', 'gallery-symbol', 'Symbol: ' + page.symbol));
          card.appendChild(el('div', 'gallery-lore', page.lore));
        } else {
          card.appendChild(el('div', 'gallery-locked', '?'));
          card.appendChild(el('div', 'gallery-name', '???'));
          card.appendChild(el('div', 'gallery-lore', 'Not yet met.'));
        }
        grid.appendChild(card);
      }
      this.root.appendChild(grid);
    }
    const back = el('button', 'btn', 'BACK');
    back.addEventListener('click', () => this.h.back('codex'));
    this.root.appendChild(back);
  }

  // --- Game over ------------------------------------------------------------------
  renderGameOver(state) {
    this.show('gameover');
    // M3: spread the column + add a run-history panel and the words of
    // this run, so the ending screen is a full page, not a third of one.
    this.root.classList.add('spread');
    const go = state.gameOver;
    const title = el('h2', 'screen-title ' + (go.win ? 'win' : 'lose'), go.win ? 'THE DICTIONARY ENDURES' : 'THE ROT WINS');
    this.root.appendChild(title);
    this.root.appendChild(el('p', 'go-reason', go.reason));
    if (state.specialCurtain) {
      const cur = el('div', 'curtain-watch');
      cur.appendChild(this.portrait('curtain', { small: true }));
      cur.appendChild(el('div', 'curtain-note', 'Something behind a curtain is watching you.'));
      this.root.appendChild(cur);
    }
    if (state.specialKing) {
      const king = el('div', 'panel king-panel');
      king.appendChild(this.portrait('forgotten-king', { small: true }));
      king.appendChild(el('div', 'enc-name', 'The Forgotten King'));
      for (const line of state.specialKing.lines || []) king.appendChild(el('p', 'enc-line', line));
      const ch = el('div', 'btn-col');
      state.specialKing.choices.forEach((c, i) => {
        const b = el('button', 'btn choice-btn', c.label + ' — ' + c.desc);
        b.addEventListener('click', () => this.h.chooseKing(i));
        ch.appendChild(b);
      });
      king.appendChild(ch);
      this.root.appendChild(king);
    }
    const stats = el('div', 'panel stats');
    const st = state.stats;
    const rows = [
      ['Rounds cleared', String(st.roundsCleared)],
      ['Words played', String(st.wordsPlayed)],
      ['Best word', st.bestWord ? st.bestWord + ' (+' + st.bestScore + ')' : '—'],
      ['Evolutions found', String(st.evolutionsFound)],
      ['Coins earned', String(st.coinsEarned)],
      ['New codex entries', String(st.newCodex)],
      ['Reached round', String(st.maxRound)],
    ];
    for (const [k, v] of rows) {
      const r = el('div', 'stat-row');
      r.appendChild(el('span', '', k));
      r.appendChild(el('strong', '', v));
      stats.appendChild(r);
    }
    // Lower panel (M3): stats beside the small swaying Hanged Man, so
    // the game-over screen is not a third empty black.
    const goLower = el('div', 'go-lower');
    goLower.appendChild(this.hangedMan({ small: true, caption: 'HE IS STILL SWINGING' }));
    goLower.appendChild(stats);
    this.root.appendChild(goLower);
    // Run history (M3): every cleared round, with its score and words.
    if (state.roundHistory.length) {
      const hist = el('div', 'panel run-history');
      hist.appendChild(el('strong', '', 'RUN HISTORY'));
      for (const h of state.roundHistory) {
        const row = el('div', 'stat-row');
        row.appendChild(el('span', '', 'Round ' + h.round + (h.boss ? ' — ' + h.boss : '')));
        row.appendChild(el('strong', '', h.score + ' / ' + h.target + ' · ' + h.words + ' word' + (h.words === 1 ? '' : 's')));
        hist.appendChild(row);
      }
      this.root.appendChild(hist);
    }
    // Words of this run (M3): the dictionary remembers what you saved.
    const runWords = [...state.playedThisRun];
    if (runWords.length) {
      const rw = el('div', 'panel run-words');
      rw.appendChild(el('strong', '', 'WORDS OF THIS RUN (' + runWords.length + ')'));
      const chips = el('div', 'played-list');
      for (const w of runWords.slice(0, 30)) chips.appendChild(el('span', 'played-word', w));
      if (runWords.length > 30) chips.appendChild(el('span', 'played-empty', '…and ' + (runWords.length - 30) + ' more.'));
      rw.appendChild(chips);
      this.root.appendChild(rw);
    }
    const btns = el('div', 'btn-col');
    if (go.win && !state.endless) {
      const cont = el('button', 'btn', 'CONTINUE — ENDLESS ROUNDS');
      cont.addEventListener('click', () => this.h.continueEndless());
      btns.appendChild(cont);
    }
    const again = el('button', 'btn big', 'NEW RUN');
    again.addEventListener('click', () => this.h.newRun());
    const codex = el('button', 'btn', 'CODEX');
    codex.addEventListener('click', () => this.h.openCodex('gameover'));
    btns.append(again, codex);
    this.root.appendChild(btns);
    // TAG-NOTE: the timmyanjing maker's mark on the game-over line too.
    this.root.appendChild(el('div', 'tag-mark', 'A timmyanjing game — the Blender edition plays on Reddit: r/timmyanjing'));
  }

  // --- Evolution reveal overlay -----------------------------------------------------
  showEvolution(recipe) {
    const ov = el('div', 'evolution-overlay');
    ov.appendChild(el('div', 'evo-label', 'WORD EVOLUTION'));
    ov.appendChild(el('div', 'evo-words', recipe.a + ' + ' + recipe.b));
    ov.appendChild(el('div', 'evo-result', recipe.result));
    ov.appendChild(el('div', 'evo-def', recipe.def));
    ov.appendChild(el('div', 'evo-bonus', '+' + EVOLUTION_SCORE_BONUS + ' SCORE · +' + EVOLUTION_COIN_BONUS + ' COINS · MYTHIC CODEX ENTRY'));
    const btn = el('button', 'btn big', 'CONTINUE');
    btn.addEventListener('click', () => { ov.remove(); this.h.closeEvolution(); });
    ov.appendChild(btn);
    document.body.appendChild(ov);
    // Auto-dismiss after 4 s in case the player never clicks (keeps the
    // harness moving); a real player usually clicks first.
    setTimeout(() => { if (ov.isConnected) { ov.remove(); this.h.closeEvolution(); } }, 4000);
  }
}
