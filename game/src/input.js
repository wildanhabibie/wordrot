// input.js — keyboard + pointer input for the arena: click/tap tiles,
// typing, drag across tiles, debounce, submit lock (§11.12).
// Tracks the cursor and any dragged tile for the eye-tracking system.

export class Input {
  constructor(state, ui, audio, onSubmit) {
    this.state = state;
    this.ui = ui;
    this.audio = audio;
    this.onSubmit = onSubmit; // (word, usedIdx, nowMs) -> result
    this.cursor = { x: -9999, y: -9999 };
    this.dragPos = null;
    this.dragging = false;
    this.dragAdded = new Set();
    this.lastTileAdd = new Map();
    this.submitLockUntil = 0;
    this._bound = false;
  }

  attach() {
    if (this._bound) return;
    this._bound = true;
    window.addEventListener('pointermove', (e) => {
      this.cursor.x = e.clientX; this.cursor.y = e.clientY;
      if (this.dragging) this.dragPos = { x: e.clientX, y: e.clientY };
    }, { passive: true });
    window.addEventListener('pointerup', () => {
      this.dragging = false; this.dragPos = null; this.dragAdded.clear();
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
    const tiles = () => document.querySelector('#tiles');
    document.addEventListener('pointerdown', (e) => {
      const t = e.target.closest && e.target.closest('.tile');
      if (!t || !tiles() || !tiles().contains(t)) return;
      if (this.state.phase !== 'arena') return;
      e.preventDefault();
      this.dragging = true;
      this.dragPos = { x: e.clientX, y: e.clientY };
      this.dragAdded.clear();
      this.toggleTile(Number(t.dataset.idx));
    });
    document.addEventListener('pointerover', (e) => {
      if (!this.dragging) return;
      const t = e.target.closest && e.target.closest('.tile');
      if (!t) return;
      const idx = Number(t.dataset.idx);
      if (!this.dragAdded.has(idx)) this.addTile(idx);
    });
  }

  // Add a tile to the current word (debounced: one press cannot add a tile twice).
  addTile(idx) {
    const s = this.state;
    if (s.phase !== 'arena' || s.inputLocked || s.gameOver) return false;
    const now = performance.now();
    const last = this.lastTileAdd.get(idx) || 0;
    if (now - last < 60) return false; // debounce per tile (§11.12)
    if (s.currentWord.some((c) => c.idx === idx)) return false;
    if (idx < 0 || idx >= s.pool.length) return false;
    this.lastTileAdd.set(idx, now);
    s.currentWord.push({ idx, letter: s.pool[idx] });
    this.dragAdded.add(idx);
    this.markTile(idx, true);
    this.audio.sfx('tile');
    this.ui.refreshArenaHud(s, now);
    return true;
  }

  removeTile(idx) {
    const s = this.state;
    const i = s.currentWord.findIndex((c) => c.idx === idx);
    if (i < 0) return false;
    s.currentWord.splice(i, 1);
    this.markTile(idx, false);
    this.audio.sfx('tile-drop');
    this.ui.refreshArenaHud(s, performance.now());
    return true;
  }

  toggleTile(idx) {
    if (this.state.currentWord.some((c) => c.idx === idx)) this.removeTile(idx);
    else this.addTile(idx);
  }

  markTile(idx, selected) {
    const t = document.querySelector(`.tile[data-idx="${idx}"]`);
    if (t) t.classList.toggle('selected', selected);
  }

  clearWord() {
    const s = this.state;
    for (const c of s.currentWord) this.markTile(c.idx, false);
    s.currentWord = [];
    this.audio.sfx('tile-drop');
    this.ui.refreshArenaHud(s, performance.now());
  }

  submit() {
    const s = this.state;
    const now = performance.now();
    if (now < this.submitLockUntil) return; // submit locked while scoring (~250 ms)
    if (s.phase !== 'arena' || s.inputLocked || s.gameOver) return;
    const word = s.currentWord.map((c) => c.letter).join('');
    const usedIdx = s.currentWord.map((c) => c.idx);
    if (word.length < 3) {
      this.ui.toast('Too short — words need 3 letters or more', 'warn');
      this.ui.shakeTiles();
      return;
    }
    this.submitLockUntil = now + 250;
    const res = this.onSubmit(word, usedIdx, now);
    if (!res) return;
    if (res.ok) {
      this.audio.sfx('submit', { len: word.length });
      if (res.coins) this.audio.sfx('coin');
      this.ui.floatScore(res.word, res.score, res.notes, res.timeBonus);
      this.ui.afterSubmit(s);
      if (res.evolutionNear) this.ui.toast(res.evolutionNear.msg + '  (' + res.evolutionNear.recipe.a + ' + ' + res.evolutionNear.recipe.b + ' = ' + res.evolutionNear.recipe.result + ')', 'info');
      if (res.evolution) {
        this.audio.playEvolutionOverlay(s.round, s.seed);
        this.ui.showEvolution(res.evolution);
      }
      if (res.poolChanged) {
        this.ui.refreshTiles(s);
        if (res.poolChanged.kind === 'relent') {
          this.ui.toast('The Rot relents — the letters shift.', 'warn');
        } else if (res.poolChanged.released && res.poolChanged.released.length) {
          this.ui.toast(res.poolChanged.kind === 'thief'
            ? 'The Thief stole a letter!' : 'The Editor rewrote a letter!', 'warn');
          // Boss rule fired: crossfade to the action pose (when it exists).
          this.ui.flashBossAction();
        }
      }
      // C4 (FIX-GAME-3): a live round clear moves the state machine to
      // the shop (or to game over on round 25), and the screen MUST
      // follow in the same submit — the old code left the stale arena
      // on screen with dead input. Render + start the shop track here
      // (the same pair the BACK handler uses); the main loop's
      // phase/screen sync is the safety net for any transition missed.
      if (s.phase === 'shop') {
        this.ui.renderShop(s);
        this.audio.playScreen('shop', s.round, s.seed);
      } else if (s.phase === 'gameover') {
        this.ui.renderGameOver(s);
        this.audio.playScreen('gameover', s.round, s.seed);
      }
      this.ui.refreshArenaHud(s, now);
    } else {
      this.audio.sfx('reject');
      this.ui.shakeTiles();
      this.ui.toast(res.msg || 'Rejected', 'error');
      // Repeater ban = the boss rule firing: crossfade to the action pose.
      if (res.msg && res.msg.indexOf('banned') !== -1) this.ui.flashBossAction();
      this.ui.refreshArenaHud(s, now);
    }
  }

  onKey(e) {
    const s = this.state;
    if (s.phase !== 'arena' || s.inputLocked || s.gameOver) return;
    if (e.key === 'Enter') { e.preventDefault(); this.submit(); return; }
    if (e.key === 'Backspace') {
      e.preventDefault();
      const last = s.currentWord[s.currentWord.length - 1];
      if (last) this.removeTile(last.idx);
      return;
    }
    if (e.key === 'Escape') { this.clearWord(); return; }
    const ch = e.key.toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;
    // Type: use the first unused pool tile with that letter.
    const used = new Set(s.currentWord.map((c) => c.idx));
    for (let i = 0; i < s.pool.length; i++) {
      if (s.pool[i] === ch && !used.has(i)) { this.addTile(i); return; }
    }
    // No tile left with that letter: brief feedback.
    this.ui.toast('No ' + ch + ' tile left', 'warn');
  }
}
