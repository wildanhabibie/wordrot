// assets.js — loader for base64 text assets (images + audio).
// All raster/audio payloads ship as .b64 text files; the engine decodes them
// at runtime. Any failure falls back to procedural art / ambient audio —
// the game never blanks or crashes over a missing asset.
let assetManifest = null;
let audioManifest = null;

export async function loadManifests() {
  if (!assetManifest) {
    try { assetManifest = await (await fetch('assets/manifest.json')).json(); }
    catch { assetManifest = { assets: [] }; }
  }
  if (!audioManifest) {
    try { audioManifest = await (await fetch('audio/manifest.json')).json(); }
    catch { audioManifest = []; }
  }
  return { assetManifest, audioManifest };
}

export function assetEntry(file) {
  if (!assetManifest) return null;
  return assetManifest.assets.find((a) => a.file === file) || null;
}

// Resolve the raster plate file for an NPC id, from the manifest when the
// art agent has added it (PLATES-NOT-CANVAS-NOTE). Matches, in order:
// an entry whose `id` is the npc id, an entry whose file is `<id>.webp`,
// an entry whose file starts with `<id>-` (layered variants), or a
// `role` equal to the npc id. Returns the file name or null.
export function plateFileFor(npcId) {
  if (!assetManifest) return null;
  const byId = assetManifest.assets.find((a) => a.id === npcId);
  if (byId) return byId.file;
  const byFile = assetManifest.assets.find((a) => a.file === npcId + '.webp');
  if (byFile) return byFile.file;
  const byEncounter = assetManifest.assets.find((a) => a.file === 'encounter-' + npcId + '.webp');
  if (byEncounter) return byEncounter.file;
  const byRole = assetManifest.assets.find((a) => a.role === npcId);
  if (byRole) return byRole.file;
  return null;
}

// Action-pose file for a boss npc id, when the art agent has added one
// (NPC-POSES-NOTE Priority 1): an entry with `action_pose_of` / `pose_for`
// pointing at the npc, or a file named `<plate>-action.webp`.
export function actionPoseFileFor(npcId, plateFile) {
  if (!assetManifest) return null;
  const byLink = assetManifest.assets.find((a) =>
    a.action_pose_of === npcId || a.action_pose_of === plateFile ||
    a.pose_for === npcId || a.pose_for === plateFile);
  if (byLink) return byLink.file;
  if (plateFile) {
    const cand = plateFile.replace(/\.webp$/, '-action.webp');
    if (assetManifest.assets.some((a) => a.file === cand)) return cand;
    // Merchant serving poses (NPC-POSES-NOTE Priority 2): `-serving.webp`.
    const serving = plateFile.replace(/\.webp$/, '-serving.webp');
    if (assetManifest.assets.some((a) => a.file === serving)) return serving;
    // Role-based fallback: a `boss-action` entry sharing the plate base.
    const base = plateFile.replace(/\.webp$/, '');
    const byRole = assetManifest.assets.find((a) =>
      (a.role === 'boss-action' || a.pose === 'action') && a.file.startsWith(base));
    if (byRole) return byRole.file;
  }
  return null;
}

// Layer files for a plate (bosses + Keeper + Hanged Man, full separation
// where the art agent cut them): `<base>-bg/-fig/-pent/-eyes.webp`.
// A layer is used only when its file actually loads (loadImage returns
// null otherwise), so a manifest that has not listed the layers yet still
// works — the files are probed directly.
export function layerFilesFor(plateFile) {
  if (!plateFile) return null;
  const base = plateFile.replace(/\.webp$/, '');
  return {
    bg: base + '-bg.webp',
    fig: base + '-fig.webp',
    pent: base + '-pent.webp',
    eyes: base + '-eyes.webp',
  };
}

export function audioEntry(track) {
  if (!audioManifest) return null;
  return audioManifest.find((a) => a.track === track) || null;
}

function b64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Fetch a .b64 text file and return its raw bytes (or null on failure).
export async function loadB64Bytes(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim()) return null;
    return b64ToBytes(text);
  } catch { return null; }
}

const imageCache = new Map(); // file -> HTMLImageElement | null
export async function loadImage(file) {
  if (imageCache.has(file)) return imageCache.get(file);
  const entry = assetEntry(file);
  const b64File = entry ? entry.b64_file : file + '.b64';
  const bytes = await loadB64Bytes('assets/' + b64File);
  if (!bytes) { imageCache.set(file, null); return null; }
  const blob = new Blob([bytes], { type: 'image/webp' });
  const url = URL.createObjectURL(blob);
  const img = await new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
  imageCache.set(file, img);
  return img;
}

export async function loadAllImages(files) {
  const out = {};
  for (const f of files) out[f] = await loadImage(f);
  return out;
}

// Load every raster plate in the manifest (bosses, merchants, encounters,
// Keeper, Hanged Man, specials) plus any action-pose and layer files the
// manifest lists. New plates the art agent adds are picked up with no
// code change; a missing file loads as null and the UI falls back.
export async function loadManifestImages() {
  await loadManifests();
  const out = {};
  if (!assetManifest) return out;
  const files = new Set();
  for (const a of assetManifest.assets) {
    if (!a.file || !a.file.endsWith('.webp')) continue;
    if (a.role === 'ui texture tile' || a.role === 'shop backdrop') continue;
    files.add(a.file);
    if (a.action_pose) files.add(a.action_pose);
    if (a.eye_layer) files.add(a.eye_layer);
    if (a.layers) for (const v of Object.values(a.layers)) if (v) files.add(v);
  }
  // Layer files the manifest has not listed yet (probed directly; the
  // loader falls back to `<file>.b64`, so unlisted layers still resolve).
  // n1 (FIX-GAME-2): ONLY fetch a layer file the manifest actually lists.
  // Probing unlisted `-eyes.webp` files caused 6 failed fetches on every
  // page load (only boss-repeater-eyes.webp exists); the loader must not
  // guess files into existence.
  const manifestFiles = new Set(assetManifest.assets.map((a) => a.file));
  for (const a of assetManifest.assets) {
    if (!a.file || !a.file.endsWith('.webp')) continue;
    if (!['boss', 'keeper', 'hanged-man'].includes(a.role)) continue;
    const layers = layerFilesFor(a.file);
    for (const v of Object.values(layers)) {
      if (manifestFiles.has(v)) files.add(v);
    }
  }
  for (const f of files) out[f] = await loadImage(f);
  return out;
}
