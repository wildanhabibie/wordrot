// render.js — canvas art: pentagram backdrop, procedural Hanged Man,
// watching eyes over raster plates, procedural silhouette portraits and
// signature moving parts (§13). Palette only: #0A0A0C black, #D92323 red,
// #2440C8 cobalt, #E8E0CC bone.
export const BLACK = '#0A0A0C';
export const RED = '#D92323';
export const COBALT = '#2440C8';
export const BONE = '#E8E0CC';

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// Gaze vector (dx, dy in [-1,1]) from an eye position toward a target point.
export function gazeToward(eyeX, eyeY, tx, ty, maxShift = 1) {
  const dx = tx - eyeX, dy = ty - eyeY;
  const d = Math.hypot(dx, dy) || 1;
  const m = Math.min(d / 120, 1) * maxShift;
  return { x: (dx / d) * m, y: (dy / d) * m };
}

export function drawPentagram(ctx, cx, cy, r, alpha = 1, lineWidth = 2) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = RED;
  ctx.lineWidth = lineWidth;
  ctx.shadowColor = RED; ctx.shadowBlur = r * 0.08;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = r * 0.05;
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    pts.push([cx + r * 0.86 * Math.cos(a), cy + r * 0.86 * Math.sin(a)]);
  }
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath(); ctx.stroke();
  ctx.restore();
}

export function drawEye(ctx, cx, cy, rx, ry, gaze, blink = 0, opts = {}) {
  const open = 1 - clamp(blink, 0, 0.92);
  // M-N3 (FIX-GAME-2): the whole eyeball travels with the gaze — the
  // sclera shifts up to 0.3*rx and the iris a further 0.7*rx, so the
  // pupil moves ~1*rx from centre to extreme (visible in a still).
  // The iris is dark red (#7A1E1E), never signal red.
  const sx = gaze.x * rx * 0.3, sy = gaze.y * ry * 0.3;
  ctx.save();
  ctx.translate(cx + sx, cy + sy);
  ctx.scale(1, Math.max(0.08, open));
  // Sclera — deliberately small, with a dark rim and an upper lid line,
  // so the eyes read as eyes in a face, not stuck-on googly dots (M5).
  ctx.fillStyle = opts.sclera || BONE;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,10,12,0.9)';
  ctx.lineWidth = Math.max(1, rx * 0.12);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  // Upper lid line.
  ctx.strokeStyle = 'rgba(10,10,12,0.75)';
  ctx.lineWidth = Math.max(1, rx * 0.14);
  ctx.beginPath(); ctx.ellipse(0, -ry * 0.12, rx * 0.95, ry * 0.8, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  // Iris (dark red by default — M-N3; signal red read as traffic lights).
  const ix = gaze.x * rx * 0.7, iy = gaze.y * ry * 0.7;
  ctx.fillStyle = opts.iris || '#7A1E1E';
  ctx.beginPath(); ctx.arc(ix, iy, rx * 0.38, 0, Math.PI * 2); ctx.fill();
  // Pupil
  ctx.fillStyle = BLACK;
  ctx.beginPath(); ctx.arc(ix, iy, rx * 0.19, 0, Math.PI * 2); ctx.fill();
  // Glint
  ctx.fillStyle = 'rgba(232,224,204,0.9)';
  ctx.beginPath(); ctx.arc(ix - rx * 0.13, iy - ry * 0.15, rx * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Closed-eye line (The Hanged Man's plate has closed eyes by design —
// never draw open overlay eyes on him).
export function drawClosedEye(ctx, cx, cy, rx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(10,10,12,0.85)';
  ctx.lineWidth = Math.max(1, rx * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke();
  ctx.restore();
}

export function blinkAmount(time, phase = 0) {
  const t = (time * 0.9 + phase) % 4.2;
  return t < 0.14 ? Math.sin((t / 0.14) * Math.PI) : 0;
}

// --- Backdrop ---------------------------------------------------------------
export class Backdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cursor = { x: -9999, y: -9999 };
    this.dragPos = null;
    this.mode = 'plain';
    this._grain = null;
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = window.innerWidth; this.h = window.innerHeight;
  }
  _grainPattern() {
    if (this._grain) return this._grain;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const v = Math.random();
      g.fillStyle = v > 0.5 ? 'rgba(232,224,204,0.05)' : 'rgba(0,0,0,0.12)';
      g.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4);
    }
    this._grain = this.ctx.createPattern(c, 'repeat');
    return this._grain;
  }
  draw(time) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = BLACK; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.42;
    // Pentagram pulse: scale ±1.6% + alpha breathe (LAYER-SEPARATION-NOTE).
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.1);
    // M-N2: the pentagram's centre drifts a few px against the warp
    // phase, so the background never shares one motion with the figure.
    const driftX = Math.sin(time * 0.3) * 6, driftY = Math.cos(time * 0.23) * 4;
    if (this.mode === 'title') {
      drawPentagram(ctx, cx + driftX, cy + driftY, Math.min(w, h) * 0.42 * (1 + 0.016 * (pulse - 0.5) * 2), 0.9, 2.5);
    } else if (this.mode === 'boss') {
      // M-N2: the boss-round pentagram pulses visibly now (scale ±1.6% +
      // alpha), not a flat 0.55 watermark.
      drawPentagram(ctx, cx + driftX, h * 0.16 + driftY, Math.min(w, h) * 0.2 * (1 + 0.016 * (pulse - 0.5) * 2), 0.45 + 0.2 * pulse, 1.5);
    } else {
      // Arena/plain: the pentagram is clearly visible now (was a 0.14
      // watermark — HUMAN-FEEDBACK #2), breathing with the pulse.
      drawPentagram(ctx, cx + driftX, cy + driftY, Math.min(w, h) * 0.5 * (1 + 0.016 * (pulse - 0.5) * 2), 0.28 + 0.08 * pulse, 1.5);
    }
    // M-N2: parallax drift field — bone motes drifting across the whole
    // frame, corners included, so the backdrop is never a frozen black
    // plate behind a moving figure. The motes sit on a jittered GRID
    // (not a hash scatter): every region of the frame — each corner
    // included — always holds at least one mote, so a 1.2 s frame
    // comparison reads a change in every corner, not just where a mote
    // happens to be. (FIX-GAME-2 round 5: the first field was a hash
    // scatter, so a corner usually held no mote at all and read 0.00%.)
    ctx.save();
    const cols = Math.max(4, Math.ceil(w / 90)), rows = Math.max(4, Math.ceil(h / 150));
    let mi = 0;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++, mi++) {
        const i = mi;
        const jx = (((i * 2654435761) % 1000) / 1000 - 0.5) * 40;
        const jy = (((i * 40503 + 7919) % 1000) / 1000 - 0.5) * 60;
        const dx = Math.sin(time * 0.3 + i * 1.7) * 14;
        const dy = Math.cos(time * 0.25 + i * 2.3) * 11;
        const px = (((gx + 0.5) * (w / cols) + jx + dx) % w + w) % w;
        const py = (((gy + 0.5) * (h / rows) + jy + dy) % h + h) % h;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(217,35,35,0.25)' : 'rgba(232,224,204,0.18)';
        ctx.beginPath(); ctx.arc(px, py, i % 5 === 0 ? 2.3 : 1.7, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Four corner motes, pinned near the frame's corners: the grid's cells
    // are wider than a 60 px corner box, so a grid mote only sometimes
    // falls inside one — these four guarantee every corner always has a
    // drifting mote in it, so a 1.2 s frame comparison reads a change in
    // every background corner (M-N2 bar).
    for (let ci = 0; ci < 4; ci++) {
      // The top-left mote sits at x=12, not 28: on the title the Hanged
      // Man plate covers x>=25 there, so a mote at 28 hides behind the
      // plate and the corner reads 0.00% — the 25 px strip at the screen
      // edge is the visible backdrop.
      const cx0 = ci === 0 ? 12 : ci % 2 === 0 ? 28 : w - 28;
      const cy0 = ci < 2 ? 28 : h - 28;
      const px = cx0 + Math.sin(time * 0.3 + ci * 1.7) * 14;
      const py = cy0 + Math.cos(time * 0.25 + ci * 2.3) * 11;
      ctx.fillStyle = ci % 2 === 0 ? 'rgba(232,224,204,0.22)' : 'rgba(217,35,35,0.28)';
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Halftone dots along the bottom edge.
    ctx.save(); ctx.fillStyle = 'rgba(217,35,35,0.10)';
    const step = 14;
    for (let y = h - 60; y < h; y += step) {
      for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) {
        const r = 1 + ((h - y) / 60) * 2.2;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    // Grain overlay.
    ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = this._grainPattern(); ctx.fillRect(0, 0, w, h); ctx.restore();
    // Vignette.
    const vg = ctx.createRadialGradient(cx, h / 2, Math.min(w, h) * 0.35, cx, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  // The Hanged Man, drawn standalone for DOM canvases (title slot and
  // arena lower panel) when the plate image is not available. The plate
  // (game/assets/hanged-man.webp) is preferred; this canvas figure is the
  // graceful fallback. Eyes are CLOSED by design — never draw open
  // overlay eyes on him; his gaze is carried by the margin eyes and the
  // pendulum sway. `target` is the cursor/drag point in canvas coords.
  _drawHangedMan(ctx, cx, cy, s, time) {
    drawHangedManFigure(ctx, cx, cy, s, time, this.dragPos || this.cursor, this.w, this.h);
  }
}

// Standalone Hanged Man figure (exported for DOM canvases in ui.js).
// (cx, cy) = beam anchor (top centre); s = figure scale; target = the
// cursor/drag point in the same coordinate space as (cx, cy) — used only
// for the sway phase here, since his eyes stay closed.
export function drawHangedManFigure(ctx, cx, cy, s, time, target, vw, vh) {
  const sway = Math.sin(time * 0.55) * 0.09 + Math.sin(time * 0.23) * 0.03;
  ctx.save();
  ctx.translate(cx, cy - s * 0.55);
  ctx.rotate(sway);
  // Beam
  ctx.strokeStyle = '#3A2E22'; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(s * 0.55, 0); ctx.stroke();
  // Rope from beam down to the ankle
  ctx.strokeStyle = BONE; ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.55); ctx.stroke();
  // Inverted figure: ankle at top, head at bottom.
  const hipY = s * 0.95, headY = s * 1.55;
  // Legs (one bent, one tied up)
  ctx.strokeStyle = BONE; ctx.lineWidth = s * 0.07;
  ctx.beginPath(); ctx.moveTo(0, s * 0.55); ctx.lineTo(-s * 0.1, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, s * 0.55); ctx.lineTo(s * 0.16, hipY - s * 0.08); ctx.stroke();
  // Torso (robe)
  ctx.fillStyle = BONE;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, hipY); ctx.lineTo(s * 0.2, hipY);
  ctx.lineTo(s * 0.14, headY - s * 0.18); ctx.lineTo(-s * 0.14, headY - s * 0.18);
  ctx.closePath(); ctx.fill();
  // Vines + leaves over the hips
  ctx.strokeStyle = '#1E5C2E'; ctx.lineWidth = s * 0.025;
  for (let i = 0; i < 5; i++) {
    const vx = -s * 0.16 + i * s * 0.08;
    ctx.beginPath(); ctx.moveTo(vx, hipY - s * 0.05);
    ctx.quadraticCurveTo(vx + s * 0.05, hipY + s * 0.1, vx - s * 0.02, hipY + s * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#2E7A3E';
    ctx.beginPath(); ctx.ellipse(vx + s * 0.02, hipY + s * 0.14, s * 0.035, s * 0.02, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // Head (inverted: chin up) with hood; eyes CLOSED — two short lines.
  const hx = 0, hy = headY;
  ctx.fillStyle = BONE;
  ctx.beginPath(); ctx.arc(hx, hy, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BLACK;
  ctx.beginPath(); ctx.arc(hx, hy - s * 0.03, s * 0.115, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  drawClosedEye(ctx, hx - s * 0.045, hy + s * 0.01, s * 0.03);
  drawClosedEye(ctx, hx + s * 0.045, hy + s * 0.01, s * 0.03);
  ctx.restore();
}

// --- Flat-plate runtime warp (LAYER-SEPARATION-NOTE simplification) -------
// Non-rigid slice warp for a single raster plate: displacement varies by
// height (head sways most, base nearly still) plus a low cloth ripple —
// the figure bends, never rotates as one rigid piece. `phase` staggers
// independent elements (eyes/gaze, pentagram pulse, warp) so nothing
// moves in lockstep. Cover-fits the image into the canvas, with the same
// focus-aware vertical window as coverFitWindow (so the warp and the
// eye overlay agree on where the plate's features land).
export function paintWarpPlate(canvas, img, time, phase = 0, focusY = 0.5, cropBottom = 0) {
  if (!img) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  // m-N4: cropBottom cuts a fraction off the source image's base — the
  // title hero plate has BEGIN / CODEX / HOW TO PLAY baked into its
  // bottom band, duplicating the real menu buttons below it.
  const srcH = (img.naturalHeight || img.height) * (1 - cropBottom);
  const { ox, oy, dw, dh } = coverFitWindow(w, h, img.naturalWidth || img.width, srcH, focusY);
  // Parallax drift: the whole plate drifts a few px AGAINST the warp
  // phase, so the figure never shares one motion with its background.
  const drift = Math.sin(time * 0.4 + phase) * 2;
  const slices = 24;
  const sh = h / slices;
  for (let i = 0; i < slices; i++) {
    const dy0 = i * sh;
    const ny = dy0 / h; // 0 = top (head), 1 = bottom (base)
    const sway = (1 - ny) * (1 - ny) * Math.sin(time * 0.55 + phase) * (w * 0.022)
      + Math.sin(ny * 9 + time * 2.3 + phase) * 1.2;
    let sy = ((dy0 - oy) / dh) * srcH;
    let shSrc = (sh / dh) * srcH;
    if (sy < 0) { shSrc += sy; sy = 0; }
    if (sy + shSrc > srcH) shSrc = srcH - sy;
    if (shSrc <= 0) continue;
    ctx.drawImage(img, 0, sy, img.width, shSrc, ox + sway + drift * 0.4, dy0, dw, sh + 1);
  }
}

// Cover-fit mapping: a raster plate is cover-fit into its box (warp
// canvas and object-fit:cover <img> alike), so a plate-% point lands at
// ox + px*dw, oy + py*dh — NOT at px*w, py*h. For a 1:2 plate in a 4:5
// box the top/bottom ~19% is cropped, which used to push every drawn
// eye ~14% too low (FIX-ART integration). `focusY` (plate fraction,
// default 0.5 = centred) shifts the vertical window only enough to keep
// the focus point (the eye line) >= 8% inside the visible window —
// without it, plates whose eyes sit near the top (Eye Tailor 18.5%,
// Painter of Emptiness 12.6%) would have their eyes cropped out of
// the frame entirely. Pure functions — unit-tested.
export function coverFitWindow(w, h, pw, ph, focusY = 0.5) {
  if (!pw || !ph) return { ox: 0, oy: 0, dw: w, dh: h, wy0: 0, winH: 1 };
  const s = Math.max(w / pw, h / ph);
  const dw = pw * s, dh = ph * s;
  const ox = (w - dw) / 2;
  const winH = h / dh; // visible window height, in plate fraction
  let wy0 = (1 - winH) / 2; // centred window
  const margin = 0.08;
  if (focusY < wy0 + margin) wy0 = Math.max(0, focusY - margin);
  if (focusY > wy0 + winH - margin) wy0 = Math.min(1 - winH, focusY - (winH - margin));
  return { ox, oy: -wy0 * dh, dw, dh, wy0, winH };
}

export function coverFitOffset(w, h, pw, ph, focusY = 0.5) {
  const { ox, oy, dw, dh } = coverFitWindow(w, h, pw, ph, focusY);
  return { ox, oy, dw, dh };
}

export function coverFitMap(w, h, pw, ph, px, py, focusY = 0.5) {
  const { ox, oy, dw, dh } = coverFitWindow(w, h, pw, ph, focusY);
  return { x: ox + (px / 100) * dw, y: oy + (py / 100) * dh };
}
export function drawFlicker(ctx, w, h, time) {
  const a = 0.035 + 0.02 * Math.sin(time * 9) + 0.012 * Math.sin(time * 23 + 1);
  ctx.save();
  ctx.globalAlpha = Math.max(0.01, a);
  const g = ctx.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.45, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(217,35,35,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Pentagram pulse overlay for live portraits (scale ±1.6% + alpha).
export function drawPentagramPulse(ctx, w, h, time, phase = 0) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.2 + phase);
  drawPentagram(ctx, w / 2, h * 0.42, (Math.min(w, h) * 0.42) * (1 + 0.016 * (pulse - 0.5) * 2), 0.10 + 0.08 * pulse, 1.5);
}

// --- Portrait overlays ------------------------------------------------------
// Paint animated eyes + signature parts over a raster plate. `box` is the
// portrait element's rect in page coordinates; the canvas is positioned
// exactly over it. `eyes` are {left:{x,y}, right:{x,y}|null} in percent.
// opts.pulse: live portrait (arena/shop/encounter) — pentagram pulse +
// candlelight flicker on their own timing. When the manifest provides a
// cut EYE LAYER (npc.eyeLayerImg), the real eye layer is moved instead
// (see paintEyeLayer) and no dots are drawn here.
export function paintPortraitOverlay(canvas, npc, time, cursor, dragPos, opts = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!npc) return;
  const target = dragPos || cursor;
  const rect = canvas.getBoundingClientRect();
  const tx = target.x - rect.left, ty = target.y - rect.top;
  const idle = { x: Math.sin(time * 0.4) * 0.3, y: Math.cos(time * 0.31) * 0.2 };
  const gazeAt = (px, py) => {
    const g = gazeToward(px, py, tx, ty);
    if (tx < -500) return idle; // cursor off-screen: slow drift
    return { x: g.x * 0.85 + idle.x * 0.15, y: g.y * 0.85 + idle.y * 0.15 };
  };
  // M-N3: overlay eyes sized to the plate's OWN painted eyes — measured
  // on the plates (Candle Seller's face eyes are ~4% of the plate width
  // across), so the overlay diameter is ~4% of the portrait width, not
  // ~3x the painted eye. rx = 2% of the canvas width.
  const eyeR = Math.max(4, w * 0.02);
  // Never draw overlay eyes on the Hanged Man (closed by design) or the
  // Faceless Widow (no eyes by design); both ship eyes: null in the
  // manifest, so this is a belt-and-braces guard for silhouette fallbacks.
  const noEyes = npc.id === 'hanged-man' || npc.id === 'forgotten';
  // Eye positions are plate-%: map them through the plate's cover-fit
  // into this canvas (see coverFitMap) — drawing at px*w, py*h would sit
  // ~14% too low on a 1:2 plate in a 4:5 box. The focus point is the eye
  // line, so the window shift that keeps the eyes in frame (coverFitWindow)
  // applies to the overlay exactly as it does to the warp.
  const focusY = npc.focusY != null ? npc.focusY : 0.5;
  const mapPt = (px, py) => coverFitMap(w, h, npc.plateW, npc.plateH, px, py, focusY);
  if (npc.eyes && !npc.eyeLayerImg && !noEyes) {
    const blink = blinkAmount(time, npc.id.length);
    if (npc.eyes.left) {
      const { x: ex, y: ey } = mapPt(npc.eyes.left.x, npc.eyes.left.y);
      drawEye(ctx, ex, ey, eyeR, eyeR * 0.72, gazeAt(ex, ey), blink);
    }
    if (npc.eyes.right) {
      const { x: ex, y: ey } = mapPt(npc.eyes.right.x, npc.eyes.right.y);
      drawEye(ctx, ex, ey, eyeR, eyeR * 0.72, gazeAt(ex, ey), blink);
    }
  }
  if (npc.gaze) {
    // Gaze point with no face eyes (the Wick Child's candle flame at
    // plate (50,14)): the flame leans toward the warmest thing nearby.
    const { x: gx, y: gy } = mapPt(npc.gaze.x, npc.gaze.y);
    const fl = 1 + Math.sin(time * 9) * 0.2 + Math.sin(time * 23) * 0.1;
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.ellipse(gx, gy, 4, 8 * fl, 0, 0, Math.PI * 2); ctx.fill();
    drawEye(ctx, gx, gy, 3.5, 3, gazeAt(gx, gy), 0, { iris: BLACK, sclera: RED });
  }
  if (opts.pulse) drawPentagramPulse(ctx, w, h, time, npc.id.length);
  if (opts.pulse) drawFlicker(ctx, w, h, time);
  // Signature moving parts per character (§13).
  switch (npc.id) {
    case 'repeater': { // the Cage Keeper's bird flutters
      const bx = w * 0.78, by = h * 0.2 + Math.sin(time * 6) * 3;
      const flap = Math.sin(time * 14) * 0.9;
      ctx.strokeStyle = BONE; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - 10, by - 8 - flap * 8, bx - 18, by - 4 - flap * 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 10, by - 8 + flap * 8, bx + 18, by - 4 + flap * 10); ctx.stroke();
      ctx.fillStyle = BONE;
      ctx.beginPath(); ctx.ellipse(bx, by, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'editor': { // the Walking Book's writing rewrites itself
      ctx.fillStyle = 'rgba(232,224,204,0.75)';
      ctx.font = `${Math.max(9, w * 0.05)}px serif`;
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      for (let i = 0; i < 8; i++) {
        const ch = letters[Math.floor(((time * 3 + i * 7) % 26))];
        ctx.fillText(ch, w * (0.3 + (i % 4) * 0.12), h * (0.55 + Math.floor(i / 4) * 0.12));
      }
      break;
    }
    case 'merchant-candle': { // the eyed candle flame flickers
      const fx = w * 0.68, fy = h * 0.12;
      const fl = 1 + Math.sin(time * 9) * 0.2 + Math.sin(time * 23) * 0.1;
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.ellipse(fx, fy, 5, 9 * fl, 0, 0, Math.PI * 2); ctx.fill();
      drawEye(ctx, fx, fy, 3.5, 3, gazeAt(fx, fy), 0, { iris: BLACK, sclera: RED });
      break;
    }
    case 'merchant-doll': { // the doll's button eyes
      ctx.fillStyle = BLACK;
      ctx.beginPath(); ctx.arc(w * 0.37, h * 0.53, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.47, h * 0.53, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'forgotten': // the mirror stays empty — draw nothing.
    default: break;
  }
}

// Move a cut EYE LAYER element (real eyes from the plate) with the
// gaze + blink, instead of drawing dots. `el` is the layer <img> (same
// box as the plate); `npc.eyes` holds the socket percentages.
// The blink squashes around the eye line (transform-origin = the mapped
// eye midpoint), not the layer's centre — otherwise the eyes would jump
// toward the middle of the plate on every blink.
export function paintEyeLayer(el, npc, time, cursor, dragPos) {
  if (!el || !npc.eyes) return;
  const rect = el.getBoundingClientRect();
  const target = dragPos || cursor;
  const tx = target.x - rect.left, ty = target.y - rect.top;
  const idle = { x: Math.sin(time * 0.4) * 0.3, y: Math.cos(time * 0.31) * 0.2 };
  let gx = idle.x, gy = idle.y;
  if (tx > -500 && npc.eyes.left) {
    // Gaze is computed from the eye's MAPPED position (cover-fit), not
    // its raw plate-% position, so the layer looks where the eyes are.
    const focusY = npc.focusY != null ? npc.focusY : 0.5;
    const ep = coverFitMap(rect.width, rect.height, npc.plateW, npc.plateH,
      npc.eyes.left.x, npc.eyes.left.y, focusY);
    const g = gazeToward(ep.x, ep.y, tx, ty);
    gx = g.x * 0.85 + idle.x * 0.15;
    gy = g.y * 0.85 + idle.y * 0.15;
  }
  // Eye midpoint, mapped through the layer's cover-fit, as the blink origin.
  const mx = npc.eyes.right
    ? (npc.eyes.left.x + npc.eyes.right.x) / 2 : npc.eyes.left.x;
  const my = npc.eyes.right
    ? (npc.eyes.left.y + npc.eyes.right.y) / 2 : npc.eyes.left.y;
  const focusY = npc.focusY != null ? npc.focusY : 0.5;
  const mid = coverFitMap(rect.width, rect.height, npc.plateW, npc.plateH, mx, my, focusY);
  el.style.transformOrigin = `${(mid.x / rect.width * 100).toFixed(1)}% ${(mid.y / rect.height * 100).toFixed(1)}%`;
  const blink = blinkAmount(time, npc.id.length);
  const shiftX = (gx * rect.width * 0.03).toFixed(2);
  const shiftY = (gy * rect.height * 0.03).toFixed(2);
  el.style.transform = `translate(${shiftX}px, ${shiftY}px) scaleY(${Math.max(0.08, 1 - blink).toFixed(2)})`;
}
// Each character gets a distinct silhouette + prop + signature animation.
export function drawSilhouette(canvas, npcId, time, cursor, dragPos) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#111114'; ctx.fillRect(0, 0, w, h);
  drawPentagram(ctx, w / 2, h * 0.3, w * 0.32, 0.25, 1);
  const target = dragPos || cursor;
  const rect = canvas.getBoundingClientRect();
  const tx = target.x - rect.left, ty = target.y - rect.top;
  const cx = w / 2;
  const gaze = (ex, ey) => gazeToward(ex, ey, tx, ty);
  const blink = blinkAmount(time, npcId.length);

  // Shared helpers.
  const robe = (topY, width, color = BONE) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - width / 2, h);
    ctx.lineTo(cx - width * 0.32, topY);
    ctx.lineTo(cx + width * 0.32, topY);
    ctx.lineTo(cx + width / 2, h);
    ctx.closePath(); ctx.fill();
  };
  const head = (x, y, r, color = BONE) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  const hood = (x, y, r) => {
    ctx.fillStyle = BLACK;
    ctx.beginPath(); ctx.arc(x, y - r * 0.2, r * 1.25, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - r * 1.25, y - r * 0.2); ctx.lineTo(x - r * 0.4, y + r * 1.6); ctx.lineTo(x + r * 0.4, y + r * 1.6); ctx.lineTo(x + r * 1.25, y - r * 0.2); ctx.closePath(); ctx.fill();
  };

  switch (npcId) {
    case 'eye-tailor': { // tall figure; coat eyes move independently
      robe(h * 0.42, w * 0.5, '#1A1A1E');
      head(cx, h * 0.3, w * 0.1);
      ctx.fillStyle = BLACK; ctx.beginPath(); ctx.arc(cx, h * 0.28, w * 0.11, Math.PI, 0); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const ex = cx - w * 0.16 + i * w * 0.08;
        const ey = h * (0.55 + (i % 2) * 0.12);
        const g = { x: Math.sin(time * 1.3 + i * 2.1) * 0.8, y: Math.cos(time * 0.9 + i) * 0.6 };
        drawEye(ctx, ex, ey, 9, 6, g, blinkAmount(time, i));
      }
      break;
    }
    case 'second-counter': { // pocket watch with backwards hands
      robe(h * 0.45, w * 0.46);
      head(cx, h * 0.32, w * 0.09);
      const wx = cx + w * 0.14, wy = h * 0.55;
      ctx.strokeStyle = BONE; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy, w * 0.11, 0, Math.PI * 2); ctx.stroke();
      const a1 = -time * 0.5, a2 = time * 0.11;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a1) * w * 0.09, wy + Math.sin(a1) * w * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a2) * w * 0.06, wy + Math.sin(a2) * w * 0.06); ctx.stroke();
      break;
    }
    case 'mother-keys': { // ring of keys, gently swinging
      robe(h * 0.42, w * 0.52, '#1E1E26');
      hood(cx, h * 0.3, w * 0.09);
      const swing = Math.sin(time * 0.8) * 0.12;
      ctx.save(); ctx.translate(cx + w * 0.16, h * 0.52); ctx.rotate(swing);
      ctx.strokeStyle = BONE; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, w * 0.07, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * w * 0.07, Math.sin(a) * w * 0.07);
        ctx.lineTo(Math.cos(a) * w * 0.12, Math.sin(a) * w * 0.12 + 8); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'rain-child': { // small figure under her own cloud, rain falling
      head(cx, h * 0.42, w * 0.07);
      robe(h * 0.52, w * 0.3, COBALT);
      ctx.fillStyle = '#3A3A44';
      ctx.beginPath(); ctx.ellipse(cx, h * 0.2, w * 0.2, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(36,64,200,0.8)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const rx = cx - w * 0.18 + i * w * 0.07;
        const ry = h * 0.26 + ((time * 60 + i * 23) % 40);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 8); ctx.stroke();
      }
      break;
    }
    case 'empty-cradle': { // cradle rocking by itself
      ctx.strokeStyle = BONE; ctx.lineWidth = 3;
      const rock = Math.sin(time * 0.9) * 0.1;
      ctx.save(); ctx.translate(cx, h * 0.62); ctx.rotate(rock);
      ctx.beginPath(); ctx.moveTo(-w * 0.22, 0); ctx.quadraticCurveTo(0, h * 0.12, w * 0.22, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.22, -h * 0.06); ctx.lineTo(w * 0.22, -h * 0.06); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.18, h * 0.06); ctx.lineTo(-w * 0.14, h * 0.1); ctx.moveTo(w * 0.18, h * 0.06); ctx.lineTo(w * 0.14, h * 0.1); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = BONE; ctx.beginPath(); ctx.arc(cx - w * 0.05, h * 0.2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(cx + w * 0.04, h * 0.24, 2.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'long-neck': { // neck stretches with cursor distance
      const dist = clamp(Math.hypot(tx - cx, ty - h * 0.3) / 300, 0.3, 1.6);
      const neckLen = h * 0.12 * dist;
      robe(h * 0.5, w * 0.48);
      ctx.strokeStyle = BONE; ctx.lineWidth = w * 0.05; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, h * 0.5); ctx.lineTo(cx, h * 0.5 - neckLen); ctx.stroke();
      head(cx, h * 0.5 - neckLen - w * 0.07, w * 0.07);
      drawEye(ctx, cx - w * 0.028, h * 0.5 - neckLen - w * 0.07, 5, 3.5, gaze(cx, h * 0.3), blink);
      drawEye(ctx, cx + w * 0.028, h * 0.5 - neckLen - w * 0.07, 5, 3.5, gaze(cx, h * 0.3), blink);
      break;
    }
    case 'porcelain-man': { // pale figure, crack lines across the face
      robe(h * 0.45, w * 0.46, '#D8D0BC');
      head(cx, h * 0.32, w * 0.09, '#EFE8D4');
      ctx.strokeStyle = BLACK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.05, h * 0.26); ctx.lineTo(cx, h * 0.3); ctx.lineTo(cx - w * 0.02, h * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + w * 0.06, h * 0.28); ctx.lineTo(cx + w * 0.03, h * 0.33); ctx.stroke();
      drawEye(ctx, cx - w * 0.035, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      drawEye(ctx, cx + w * 0.035, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      break;
    }
    case 'two-shadows': { // second shadow moves on its own
      robe(h * 0.45, w * 0.44);
      head(cx, h * 0.32, w * 0.09);
      ctx.fillStyle = 'rgba(10,10,12,0.85)';
      ctx.beginPath(); ctx.ellipse(cx - w * 0.1 + Math.sin(time * 0.7) * w * 0.06, h * 0.92, w * 0.2, h * 0.03, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(36,64,200,0.35)';
      ctx.beginPath(); ctx.ellipse(cx + w * 0.16 + Math.cos(time * 0.5) * w * 0.08, h * 0.9, w * 0.16, h * 0.025, 0, 0, Math.PI * 2); ctx.fill();
      drawEye(ctx, cx - w * 0.035, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      drawEye(ctx, cx + w * 0.035, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      break;
    }
    case 'wick-child': { // candle head melts, flame flickers
      robe(h * 0.5, w * 0.4, '#1A1A1E');
      const melt = Math.sin(time * 0.6) * 2;
      ctx.fillStyle = BONE;
      ctx.fillRect(cx - w * 0.05, h * 0.3, w * 0.1, h * 0.18 + melt);
      const fl = 1 + Math.sin(time * 9) * 0.25 + Math.sin(time * 21) * 0.12;
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.ellipse(cx, h * 0.26, 6, 12 * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = BONE;
      ctx.beginPath(); ctx.ellipse(cx - w * 0.06, h * 0.42, 3, 6 + melt, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'blind-librarian': { // closed eyes, open book
      robe(h * 0.45, w * 0.5, '#1E1E26');
      head(cx, h * 0.32, w * 0.09);
      ctx.strokeStyle = BONE; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.05, h * 0.31); ctx.lineTo(cx - w * 0.02, h * 0.31); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + w * 0.02, h * 0.31); ctx.lineTo(cx + w * 0.05, h * 0.31); ctx.stroke();
      ctx.fillStyle = BONE;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.16, h * 0.62); ctx.lineTo(cx, h * 0.56); ctx.lineTo(cx + w * 0.16, h * 0.62); ctx.lineTo(cx, h * 0.7); ctx.closePath(); ctx.fill();
      break;
    }
    case 'well-fisher': { // line sways down into a well
      robe(h * 0.45, w * 0.46);
      head(cx, h * 0.32, w * 0.09);
      ctx.strokeStyle = BONE; ctx.lineWidth = 2;
      const sway = Math.sin(time * 0.7) * w * 0.03;
      ctx.beginPath(); ctx.moveTo(cx + w * 0.2, h * 0.5); ctx.quadraticCurveTo(cx + w * 0.22 + sway, h * 0.68, cx + w * 0.18 + sway, h * 0.86); ctx.stroke();
      ctx.strokeStyle = RED; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx + w * 0.18 + sway, h * 0.88, w * 0.12, h * 0.02, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'ninth-hand': { // nine hands wave in turn
      robe(h * 0.5, w * 0.5, '#1A1A1E');
      head(cx, h * 0.3, w * 0.08);
      for (let i = 0; i < 9; i++) {
        const hx = cx - w * 0.2 + (i % 3) * w * 0.2;
        const hy = h * (0.55 + Math.floor(i / 3) * 0.12) + Math.sin(time * 3 + i * 0.9) * 5;
        ctx.fillStyle = BONE;
        ctx.beginPath(); ctx.ellipse(hx, hy, 7, 10, Math.sin(time * 2 + i) * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = BONE; ctx.lineWidth = 1.5;
        for (let f = 0; f < 3; f++) {
          ctx.beginPath(); ctx.moveTo(hx - 4 + f * 4, hy - 9); ctx.lineTo(hx - 4 + f * 4, hy - 14); ctx.stroke();
        }
      }
      break;
    }
    case 'uninvited-guest': { // figure in a doorless doorway
      ctx.strokeStyle = RED; ctx.lineWidth = 3;
      ctx.strokeRect(cx - w * 0.22, h * 0.18, w * 0.44, h * 0.62);
      robe(h * 0.45, w * 0.34, '#141416');
      head(cx, h * 0.32, w * 0.08);
      drawEye(ctx, cx - w * 0.03, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      drawEye(ctx, cx + w * 0.03, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      break;
    }
    case 'telephone-child': { // dead phone, cord sways
      head(cx, h * 0.36, w * 0.07);
      robe(h * 0.48, w * 0.34, COBALT);
      ctx.fillStyle = BLACK;
      ctx.fillRect(cx + w * 0.08, h * 0.3, w * 0.06, h * 0.12);
      ctx.strokeStyle = BONE; ctx.lineWidth = 1.5;
      const sw = Math.sin(time * 1.1) * 4;
      ctx.beginPath(); ctx.moveTo(cx + w * 0.11, h * 0.42); ctx.quadraticCurveTo(cx + w * 0.16 + sw, h * 0.55, cx + w * 0.1, h * 0.66); ctx.stroke();
      drawEye(ctx, cx - w * 0.028, h * 0.35, 4.5, 3, gaze(cx, h * 0.35), blink);
      drawEye(ctx, cx + w * 0.028, h * 0.35, 4.5, 3, gaze(cx, h * 0.35), blink);
      break;
    }
    case 'buried-wing': { // body still, shadow wings beat slowly
      robe(h * 0.45, w * 0.46, '#141416');
      head(cx, h * 0.32, w * 0.09);
      const beat = Math.sin(time * 1.4) * 0.35;
      ctx.fillStyle = 'rgba(36,64,200,0.4)';
      ctx.save(); ctx.translate(cx, h * 0.55); ctx.rotate(-0.5 - beat);
      ctx.beginPath(); ctx.ellipse(-w * 0.16, 0, w * 0.18, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.translate(cx, h * 0.55); ctx.rotate(0.5 + beat);
      ctx.beginPath(); ctx.ellipse(w * 0.16, 0, w * 0.18, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'painter-emptiness': { // painting appears gradually in the frame
      const appear = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.25));
      ctx.strokeStyle = BONE; ctx.lineWidth = 3;
      ctx.strokeRect(cx - w * 0.24, h * 0.2, w * 0.48, h * 0.5);
      ctx.save(); ctx.globalAlpha = appear;
      ctx.fillStyle = '#1E1E26';
      ctx.fillRect(cx - w * 0.22, h * 0.22, w * 0.44, h * 0.46);
      head(cx, h * 0.42, w * 0.08, BONE);
      drawEye(ctx, cx - w * 0.032, h * 0.41, 5, 3.5, gaze(cx, h * 0.41), blink);
      drawEye(ctx, cx + w * 0.032, h * 0.41, 5, 3.5, gaze(cx, h * 0.41), blink);
      ctx.restore();
      ctx.fillStyle = BONE; ctx.beginPath(); ctx.arc(cx + w * 0.28, h * 0.75, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'forgotten-king': { // seated king, cracked crown
      robe(h * 0.5, w * 0.56, '#1E1E26');
      head(cx, h * 0.32, w * 0.09);
      ctx.strokeStyle = BONE; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.1, h * 0.24); ctx.lineTo(cx - w * 0.07, h * 0.16); ctx.lineTo(cx - w * 0.03, h * 0.22);
      ctx.lineTo(cx, h * 0.14); ctx.lineTo(cx + w * 0.03, h * 0.22); ctx.lineTo(cx + w * 0.07, h * 0.16); ctx.lineTo(cx + w * 0.1, h * 0.24);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - w * 0.02, h * 0.16); ctx.lineTo(cx + w * 0.02, h * 0.2); ctx.stroke();
      break;
    }
    case 'curtain': { // silhouette recedes as the cursor approaches; eyes track
      const d = clamp(Math.hypot(tx - cx, ty - h * 0.4) / 400, 0, 1);
      const scale = 0.75 + d * 0.35;
      ctx.save(); ctx.translate(cx, h * 0.5); ctx.scale(scale, scale); ctx.translate(-cx, -h * 0.5);
      ctx.fillStyle = '#141416';
      ctx.fillRect(cx - w * 0.26, h * 0.12, w * 0.52, h * 0.7);
      ctx.fillStyle = BLACK;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.26, h * 0.12); ctx.lineTo(cx, h * 0.3); ctx.lineTo(cx - w * 0.1, h * 0.82); ctx.lineTo(cx - w * 0.26, h * 0.82); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + w * 0.26, h * 0.12); ctx.lineTo(cx, h * 0.3); ctx.lineTo(cx + w * 0.1, h * 0.82); ctx.lineTo(cx + w * 0.26, h * 0.82); ctx.closePath(); ctx.fill();
      ctx.restore();
      drawEye(ctx, cx - w * 0.05, h * 0.34, 7, 5, gaze(cx - w * 0.05, h * 0.34), blink);
      drawEye(ctx, cx + w * 0.05, h * 0.34, 7, 5, gaze(cx + w * 0.05, h * 0.34), blink);
      break;
    }
    case 'bearer': { // mask changes between frames
      robe(h * 0.45, w * 0.5, '#1A1A1E');
      const maskIdx = Math.floor(time / 2) % 3;
      const my = h * 0.3;
      if (maskIdx === 0) { // horned mask
        ctx.fillStyle = BONE;
        ctx.beginPath(); ctx.ellipse(cx, my, w * 0.1, h * 0.07, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - w * 0.08, my - h * 0.04); ctx.lineTo(cx - w * 0.13, my - h * 0.12); ctx.lineTo(cx - w * 0.05, my - h * 0.06); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + w * 0.08, my - h * 0.04); ctx.lineTo(cx + w * 0.13, my - h * 0.12); ctx.lineTo(cx + w * 0.05, my - h * 0.06); ctx.closePath(); ctx.fill();
      } else if (maskIdx === 1) { // blank oval
        ctx.fillStyle = BONE;
        ctx.beginPath(); ctx.ellipse(cx, my, w * 0.09, h * 0.075, 0, 0, Math.PI * 2); ctx.fill();
      } else { // many-eyed mask
        ctx.fillStyle = BONE;
        ctx.beginPath(); ctx.ellipse(cx, my, w * 0.1, h * 0.07, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) drawEye(ctx, cx - w * 0.06 + i * w * 0.06, my, 4, 3, gaze(cx, my), 0, { iris: BLACK });
      }
      break;
    }
    case 'keeper': { // hooded Keeper with a floating open dictionary
      robe(h * 0.45, w * 0.48);
      hood(cx, h * 0.3, w * 0.09);
      drawEye(ctx, cx - w * 0.032, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      drawEye(ctx, cx + w * 0.032, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      // Open dictionary floating before him.
      ctx.fillStyle = BONE;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, h * 0.56); ctx.lineTo(cx, h * 0.52);
      ctx.lineTo(cx + w * 0.14, h * 0.56); ctx.lineTo(cx, h * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = BLACK; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(cx - w * 0.11, h * (0.55 + i * 0.015)); ctx.lineTo(cx - w * 0.02, h * (0.545 + i * 0.015)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + w * 0.02, h * (0.545 + i * 0.015)); ctx.lineTo(cx + w * 0.11, h * (0.55 + i * 0.015)); ctx.stroke();
      }
      break;
    }
    case 'hanged-man': { // small inverted figure hanging from a beam
      const sway = Math.sin(time * 0.55) * 0.08;
      ctx.save(); ctx.translate(cx, h * 0.2); ctx.rotate(sway);
      ctx.strokeStyle = '#3A2E22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-w * 0.2, 0); ctx.lineTo(w * 0.2, 0); ctx.stroke();
      ctx.strokeStyle = BONE; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h * 0.14); ctx.stroke();
      ctx.fillStyle = BONE;
      ctx.beginPath();
      ctx.moveTo(-w * 0.07, h * 0.14); ctx.lineTo(w * 0.07, h * 0.14);
      ctx.lineTo(w * 0.05, h * 0.3); ctx.lineTo(-w * 0.05, h * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1E5C2E'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-w * 0.05, h * 0.2); ctx.quadraticCurveTo(0, h * 0.26, w * 0.04, h * 0.22); ctx.stroke();
      ctx.fillStyle = BONE;
      ctx.beginPath(); ctx.arc(0, h * 0.34, w * 0.045, 0, Math.PI * 2); ctx.fill();
      // Eyes CLOSED by design — never draw open overlay eyes on him.
      drawClosedEye(ctx, -w * 0.018, h * 0.34, w * 0.016);
      drawClosedEye(ctx, w * 0.018, h * 0.34, w * 0.016);
      ctx.restore();
      break;
    }
    default: { // generic hooded figure (unknown ids)
      robe(h * 0.45, w * 0.48);
      hood(cx, h * 0.3, w * 0.09);
      drawEye(ctx, cx - w * 0.032, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      drawEye(ctx, cx + w * 0.032, h * 0.31, 5, 3.5, gaze(cx, h * 0.31), blink);
      break;
    }
  }
}
