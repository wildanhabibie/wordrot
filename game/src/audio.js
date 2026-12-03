// audio.js — §14 WebAudio engine: music tracks (decoded from .ogg.b64),
// procedural ambient drone + synthesized SFX, separate buses, 1.5 s
// crossfade, mute persisted. Audio NEVER touches the seeded RNG or game
// state; the arena track rotation is derived from the run seed only.
// Any failure (no AudioContext, decode error, missing file) -> silent
// operation, never an error.
import { loadB64Bytes, loadManifests, audioEntry } from './assets.js';

const CROSSFADE = 1.5;

// Track mapping (see docs/AUDIO-NOTES.md). Decided 3 Dec 2026 (M7):
// arena rounds 11–14 rotate the-last-dictionary-fast <-> midnight-parade
// by seed; pre-boss rounds (r%5==4) play the-last-parade; boss rounds
// play the-relentless-cadence. Rounds 16+ (non-boss, non-pre-boss) use
// the same 11+ fast/midnight rotation.
export function trackFor(screen, round, seed, shopVisit, codexVisit) {
  switch (screen) {
    case 'title': return 'ashes-of-the-dictionary';
    case 'gameover': return 'ashes-of-the-dictionary-variation';
    case 'howto': return 'phantom-carousel-v2';
    case 'codex': return ((seed + (codexVisit || 0)) % 2 === 0) ? 'phantom-carousel' : 'discovery-collection';
    case 'shop': return ((seed + (shopVisit || 0)) % 2 === 0) ? 'grand-guignol-waltz' : 'the-jokers-vault';
    case 'encounter': return 'the-jesters-lament';
    case 'arena': {
      if (!round) return 'sorrowful-parade';
      if (round % 5 === 0) return 'the-relentless-cadence';
      if (round % 5 === 4) return 'the-last-parade';
      if (round <= 3) return 'sorrowful-parade';
      if (round >= 6 && round <= 8) return 'circus-of-ash';
      // 11+ (non-boss, non-pre-boss): seed rotation fast <-> midnight.
      return ((seed + round) % 2 === 0) ? 'the-last-dictionary-fast' : 'midnight-parade';
    }
    default: return null;
  }
}

export class AudioEngine {
  constructor(settings, onSettingsChange) {
    this.ctx = null;
    this.ok = false;
    this.muted = !!(settings && settings.muted);
    this.musicVol = (settings && settings.musicVol != null) ? settings.musicVol : 0.5;
    this.sfxVol = (settings && settings.sfxVol != null) ? settings.sfxVol : 0.6;
    this.onSettingsChange = onSettingsChange || (() => {});
    this.currentTrack = null;
    this.currentSource = null;
    this.currentGain = null;
    this.introSource = null;
    this.buffers = new Map(); // track -> AudioBuffer | null (failed)
    this.rawBytes = new Map(); // track -> Uint8Array
    this.droneStarted = false;
    this.shopVisit = 0;
    this.codexVisit = 0;
    this.evolutionOverlay = false;
    this._trackGen = 0; // generation counter (M6): a stale async decode
    // must never start a track — or stop the live one — after a newer
    // playScreen request has superseded it.
  }

  // Create the context on the first player interaction (autoplay policy).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.ok; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.ok = false; return false; }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -12;
      this.limiter.ratio.value = 8;
      this.master.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVol;
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVol;
      this.sfxBus.connect(this.master);
      // Shared white-noise buffer for SFX.
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ok = true;
      this.startDrone();
      return true;
    } catch {
      this.ok = false;
      return false;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    this.onSettingsChange({ muted: this.muted, musicVol: this.musicVol, sfxVol: this.sfxVol });
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  async loadTrack(track) {
    if (this.buffers.has(track)) return this.buffers.get(track);
    let entry = null;
    try {
      await loadManifests();
      entry = audioEntry(track);
    } catch { /* ignore */ }
    if (!entry) { this.buffers.set(track, null); return null; }
    const bytes = await loadB64Bytes('audio/' + entry.file);
    if (!bytes) { this.buffers.set(track, null); console.warn('[wordrot] audio missing:', track); return null; }
    this.rawBytes.set(track, bytes);
    if (!this.ctx) return 'pending'; // decode once the context exists
    try {
      const buf = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
      this.buffers.set(track, buf);
      return buf;
    } catch {
      this.buffers.set(track, null);
      console.warn('[wordrot] audio decode failed:', track);
      return null;
    }
  }

  async _ensureBuffer(track) {
    const b = await this.loadTrack(track);
    if (b === 'pending' && this.ctx) {
      const bytes = this.rawBytes.get(track);
      if (!bytes) return null;
      try {
        const buf = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
        this.buffers.set(track, buf);
        return buf;
      } catch { this.buffers.set(track, null); return null; }
    }
    return b;
  }

  // Start (crossfading from) the track for a screen. `intro` plays a
  // one-shot first (boss entrance: grim-fanfare), then the main track.
  // M6: every request takes a generation token; any async step that
  // finishes after a newer request is dropped silently.
  async playScreen(screen, round, seed, opts = {}) {
    if (!this.ok) return;
    const gen = ++this._trackGen;
    const track = trackFor(screen, round, seed, this.shopVisit, this.codexVisit);
    if (!track || track === this.currentTrack) return;
    if (screen === 'shop') this.shopVisit++;
    if (screen === 'codex') this.codexVisit++;
    if (opts.intro) {
      const introBuf = await this._ensureBuffer(opts.intro);
      if (gen !== this._trackGen) return; // superseded while decoding
      if (introBuf) {
        this._stopCurrent();
        const src = this.ctx.createBufferSource();
        src.buffer = introBuf;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.5);
        src.connect(g); g.connect(this.musicBus);
        src.start();
        this.introSource = src;
        const main = track;
        src.onended = () => {
          this.introSource = null;
          if (gen === this._trackGen) this._startTrack(main, true, gen);
        };
        this.currentTrack = track;
        return;
      }
    }
    this._startTrack(track, true, gen);
  }

  async _startTrack(track, loop, gen) {
    const myGen = (gen != null) ? gen : ++this._trackGen;
    const buf = await this._ensureBuffer(track);
    if (myGen !== this._trackGen) return; // a newer request superseded us
    if (!buf || !this.ctx) return; // falls back to ambient drone only
    this._stopCurrent();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!loop;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, CROSSFADE / 3);
    src.connect(g); g.connect(this.musicBus);
    src.start();
    this.currentSource = src;
    this.currentGain = g;
    this.currentTrack = track;
  }

  _stopCurrent() {
    if (this.introSource) { try { this.introSource.stop(); } catch {} this.introSource = null; }
    if (this.currentSource && this.currentGain) {
      const src = this.currentSource, g = this.currentGain;
      g.gain.setTargetAtTime(0, this.ctx.currentTime, CROSSFADE / 3);
      setTimeout(() => { try { src.stop(); } catch {} }, CROSSFADE * 1000 + 200);
      this.currentSource = null; this.currentGain = null;
    }
  }

  // Evolution reveal: word-evolution plays once over the arena track.
  async playEvolutionOverlay(arenaRound, seed) {
    if (!this.ok) return;
    const gen = ++this._trackGen;
    const buf = await this._ensureBuffer('word-evolution');
    if (gen !== this._trackGen) return; // superseded while decoding
    if (!buf) { this.sfx('evolution'); return; }
    this._stopCurrent();
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = false;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.5);
    src.connect(g); g.connect(this.musicBus);
    src.start();
    this.currentSource = src; this.currentGain = g;
    this.currentTrack = 'word-evolution';
    src.onended = () => {
      if (gen !== this._trackGen) return;
      this.currentSource = null; this.currentGain = null; this.currentTrack = null;
      this.playScreen('arena', arenaRound, seed);
    };
  }

  // --- Procedural ambient drone (very quiet, under the music) --------------
  startDrone() {
    if (!this.ok || this.droneStarted) return;
    try {
      this.droneStarted = true;
      const o1 = this.ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
      const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55.7;
      const g = this.ctx.createGain(); g.gain.value = 0.015;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.008;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      o1.connect(g); o2.connect(g); g.connect(this.musicBus);
      o1.start(); o2.start(); lfo.start();
      // Whisper: band-passed noise, barely audible, slowly wandering.
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 6;
      const ng = this.ctx.createGain(); ng.gain.value = 0.004;
      const wlfo = this.ctx.createOscillator(); wlfo.frequency.value = 0.11;
      const wg = this.ctx.createGain(); wg.gain.value = 400;
      wlfo.connect(wg); wg.connect(bp.frequency);
      n.connect(bp); bp.connect(ng); ng.connect(this.musicBus);
      n.start(); wlfo.start();
    } catch { /* silent */ }
  }

  // --- Synthesized SFX -------------------------------------------------------
  _tone(freq, dur, type = 'sine', vol = 0.25, when = 0, slideTo = null) {
    if (!this.ok) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.sfxBus);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch { /* silent */ }
  }
  _noise(dur, vol, freq, type = 'lowpass', when = 0) {
    if (!this.ok) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.sfxBus);
      src.start(t0); src.stop(t0 + dur + 0.05);
    } catch { /* silent */ }
  }

  sfx(name, opts = {}) {
    if (!this.ok || this.muted) return;
    try {
      switch (name) {
        case 'tile': this._tone(660, 0.07, 'triangle', 0.18); break;
        case 'tile-drop': this._tone(440, 0.06, 'triangle', 0.14); break;
        case 'submit': {
          const n = Math.max(3, Math.min(9, opts.len || 3));
          for (let i = 0; i < n; i++) this._tone(392 * Math.pow(2, i / 12), 0.12, 'sine', 0.2, i * 0.05);
          break;
        }
        case 'reject': this._noise(0.25, 0.3, 300); this._tone(110, 0.25, 'sawtooth', 0.12); break;
        case 'coin': this._tone(1318, 0.09, 'sine', 0.2); this._tone(1760, 0.14, 'sine', 0.18, 0.07); break;
        case 'bell': this._tone(1568, 0.5, 'sine', 0.2); this._tone(2093, 0.4, 'sine', 0.1, 0.02); break;
        case 'evolution': [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.9, 'sine', 0.16, i * 0.12)); break;
        case 'boss': this._tone(55, 1.2, 'sawtooth', 0.25, 0, 48); this._tone(58, 1.2, 'sawtooth', 0.2); break;
        case 'encounter': this._tone(880, 0.4, 'sine', 0.15); this._tone(1174, 0.5, 'sine', 0.12, 0.15); break;
        case 'page': this._noise(0.18, 0.2, 1800, 'highpass'); break;
        case 'click': this._tone(800, 0.05, 'triangle', 0.15); break;
        default: this._tone(600, 0.06, 'triangle', 0.12);
      }
    } catch { /* silent */ }
  }
}
