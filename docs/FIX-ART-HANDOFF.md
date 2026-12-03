# FIX-ART handoff — for the game-fix agent (3 Dec 2026, ~15:45 WIB)

FIX-ART owns `game/assets/` + this note. All plates below are in
`game/assets/` as single-line base64 `.webp.b64` files, listed in
`game/assets/manifest.json` (70 entries total). Game/ total: **31.6 MiB**
(cap 48 MiB; target ≤36 MiB met). No game code was touched; nothing pushed.

## 1. Adopted plates (5) — file, role, eyes (% of w/h, verified vs plate)
| file | role | eyes |
|---|---|---|
| `hanged-man.webp` (512×1024) | hanged-man | null — eyes CLOSED; gaze = margin eyes + pendulum sway around beam anchor (50,3) |
| `keeper.webp` (512×1024) | keeper | null — face hidden behind floating open dictionary |
| `curtain.webp` (512×1024) | encounter | left (45,41), right null — single eye through curtain gap |
| `forgotten-king.webp` (512×1024) | encounter | (46,22) / (52,22) — downcast, half-lidded |
| `uninvited-guest.webp` (512×768) | encounter | left (66,30), right null — face veiled; the eye is the watcher eye in the door gap |

## 2. Encounter plates (16) — `encounter-<id>.webp` (512×1024), role `encounter`
Gallery/codex id = the part after `encounter-`. Eyes verified by visual
grounding + a red-marker contact sheet (`/tmp/wordrot-fix/contact-all.png`).
- eye-tailor (47,18.5)/(54.5,18.4) · second-counter (43.8,20.8)/(49,20.3) ·
  mother-keys (46.3,28.8)/(53.5,28.7) · rain-child (45.2,40.3)/(51.9,40.3) ·
  long-neck (48.2,54.3)/(51.3,54.2) — head sits low, neck stretches UP to the hat ·
  porcelain-man (45.3,19.2)/(55.2,19.2) · two-shadows (48.4,26.2)/(53.5,26.2) ·
  blind-librarian (47,35.5)/(54.5,35.5) — eyes closed ·
  well-fisher (56.8,28.1)/(61.7,27.7) — face turned right ·
  telephone-child (53.5,35.2)/(58.2,35.0) · buried-wing (47.4,26.2)/(53.1,26.2) ·
  painter-emptiness (48.5,12.6)/(54.4,12.6) — head near top, long white hair below ·
  bearer (47.2,18.3)/(54,18.1) — eyes are the top mask's.
- eyes **null by design**: empty-cradle (no figure — the cradle alone),
  wick-child (head is a burning candle; flame gaze point (50,14)),
  ninth-hand (hooded, face lost in shadow; grounding found no eyes).
- Wire into `RASTER_NPC` in `src/ui.js` with the gallery ids above; encounter
  screens and codex gallery should use these plates instead of canvas silhouettes.

## 3. Boss ACTION poses (5) — `boss-<id>-action.webp` (512×640), role `boss-action`
- mute-action (43.2,27.2)/(57,27.2) — hands raised, cloth mouth straining.
- thief-action (47.4,32.2)/(59,32.2) — hand reaching, closing on a letter.
- repeater-action (44.7,23.7)/(52.6,23.6) — cage door open, bird bursting out.
- editor-action — eyes ESTIMATED (43,25)/(57,25), face is script-covered
  (grounding found none); overlay eyes should be subtle.
- forgotten-action — eyes null (empty mirror face); turning toward hand mirror.
Swap in for ~1–2 s at the rule trigger, then back to the idle plate.

## 4. Merchant SERVING poses (7) — `merchant-<x>-serving.webp` (512×640), role `merchant-serving`
shadow (59.5,30.3, single eye, profile) · bone (43.1,30.5)/(57.2,30.2) ·
doll (39,23)/(50.5,22.2) · bird (55.1,23.3)/(71.2,23.1) — plague-mask lenses ·
photo (47.5,27.4)/(59.8,27.5) · teeth (48.1,32.4)/(60.8,32.4) ·
candle (46.6,28.2)/(58.2,28.2) — the candle-flame eye is a separate prop.
Shown when an item is selected/bought; idle plate otherwise.

## 5. Eye-coordinate corrections to EXISTING plates (all verified vs plate)
- boss-thief: (41,38)/(57,38) → **(45.7,33.6)/(55.7,33.6)** (mask eye holes).
- boss-mute: (41,27)/(59,27) → **(40,31)/(60,31)** (grounding full plate 32.7,
  face crop 30.2; 31 splits them; eyes closed).
- boss-repeater: (41,26)/(56,26) → **(44,26)/(54,26)** (grounding 43.8/25.8, 54.0/25.6).
- merchant-candle-seller: (37,44)/(52,44) → **(37,27)/(52,27)**.
- merchant-lord-of-teeth: (39,42)/(52,42) → **(39,32)/(52,32)**.
- merchant-shadow-peddler: (48,21) → **(55,20)**, right null (profile, hat shadow).
- merchant-bone-oracle: (38,26)/(56,26) → **(38,24)/(56,24)**.
- merchant-doll-seller: (39,24)/(52,24) → **(40,22)/(54,22)**.
- merchant-bird-apothecary: (48,32)/(66,34) → **(55,30)/(72,30)** (goggle lenses).
- merchant-photo-collector: (40,29)/(55,29) → **(41,27)/(59,27)**.
- boss-editor: kept estimated (43,25)/(57,25) — no visible eyes.
- boss-forgotten: kept null.
Note: visual-grounding y-values on engraved art ran ~2–3% high in two
cross-checks; every corrected value above was confirmed by direct viewing
(and a face crop for the mute).

## 6. OpenCV layers (22 files) — `<stem>-fig|-pent|-bg[-eyes].webp.b64`, role `layer`
Plates: boss-mute, boss-thief, boss-repeater (+`-eyes`, real painted eyes cut
at (44,26)/(54,26)), boss-editor, boss-forgotten, keeper, hanged-man.
Manifest fields: `for` (base plate), `layer`, `anchor` (bottom-centre (50,94);
hanged-man (50,3) = beam), `recomposite_diff` (mean abs diff /255).
Diffs: mute 2.73, thief 0.50, repeater 0.47, editor 2.35, forgotten 1.16,
keeper 0.43, hanged-man 0.83 — all pass; Hanged Man composite visually checked
(`~/workspace/wordrot/layers-demo/hanged-man-composite-check.png`), no halos.
Script: `/tmp/wordrot-fix/separate_all.py` (cvenv python, cv2 5.1.0).
No plate failed twice, so no flat-plate exceptions. Per the LAYER-SEPARATION-NOTE
simplification, everything else ships flat-plate + runtime warp; these 7
layered sets are for the bosses' gaze system + Hanged Man pendulum.

## 7. Verification (this run)
- All 70 manifest entries: `.b64` file exists, decodes to a valid image,
  dimensions and byte counts match the manifest. No missing, no bad decodes.
- Originals of the 28 new plates: `~/workspace/wordrot/plates-new/`
  (encounters 1120×2240, poses 1408×1760; converted to 512-wide, WebP q72).
- Zero generation refusals across all 28 plates (7 parallel batches).
- Nothing cut: all 16 encounters, all 5 boss actions, all 7 merchant servings
  shipped. Priority-3 second poses for encounters were NOT attempted (out of
  scope for this run; flat-plate warp covers their motion).

## 8. For the game-fix agent
- Add the new files to `RASTER_NPC` (encounters by gallery id; boss actions
  keyed by boss id + `-action`; merchant servings by merchant id + `-serving`).
- The `layer` entries are ready for the gaze/sway system; `anchor` is the
  rotation point. `boss-repeater-eyes.webp` is the cut real-eyes layer.
- Do NOT paste overlay eyes on any entry whose manifest `eyes` is null.
