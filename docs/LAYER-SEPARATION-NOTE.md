# LAYER SEPARATION IS MANDATORY — deviation overridden (Wildan's order, via Pip, 2026-12-03 14:26 WIB)

Wildan re-asserted his original instruction: images are to be made into detailed layers, layer by layer, using OpenCV ("kan kamu ada OpenCV"). The build's step-5 deviation (flat raster plate + procedural overlays only, no separation) is OVERRIDDEN for character art. Pip has PROVEN the pipeline works on our plates — see the working script and demo output below; "segmentation would destroy the engraved detail" did not hold in practice: the recomposite is visually indistinguishable from the original plate.

## Proven method (script: ~/workspace/wordrot/separate_layers.py; demo: ~/workspace/wordrot/layers-demo/)
Tooling: OpenCV 5.1.0 in a venv at ~/workspace/tools/cvenv/bin/python (cv2 + numpy + pillow). Use it or an equivalent install.
Per character plate (512×640 standard):
1. **Figure layer** — GrabCut (rect inset ~13%/3%/74%/95%, 6 iterations), largest component, morphological close/open, alpha feathered (Gaussian σ≈1.2). Output RGBA.
2. **Pentagram/glow layer** — HSV red mask (two hue bands), restricted to outside the figure, feathered. Output RGBA.
3. **Background layer** — Telea inpainting over figure ∪ pentagram holes (dilated). The margin eyes stay in the background; where a character's OWN eyes must move, cut them as a fourth **eye layer** via the manifest coordinates (small ellipses, feathered), with the background inpainted beneath.
4. **Quality gate** — recomposite bg + pentagram + figure at rest and diff against the original plate; if the composite visibly differs (halos, eaten detail), adjust the mask and redo. A plate that still fails after two attempts keeps flat-plate + overlays as a LOGGED exception (build report + judge report), never a silent one.
5. Manifest gains per-character layer entries (files + anchor points for sway/pulse) alongside the existing eye coordinates.

## In-engine use
- Figure layer: independent sway/breathing (rotate around a bottom anchor), boss action poses crossfade on top.
- Pentagram layer: pulse (alpha 0.72–1.0) and brighten when a boss rule fires.
- Eye layer (where cut): the gaze/blink system moves the REAL eyes from the plate, not pasted-on dots — this also fixes the "googly white dots" flag from the parent screenshot check.
- Hanged Man plate: separate figure from pentagram the same way; sway rotates around the beam anchor at top center.

## Priority order
Bosses (5) + Keeper + Hanged Man first, merchants (7) second, encounter plates (16, per PLATES-NOT-CANVAS-NOTE.md) as they are generated. All character plates that ship in the final build must be layered, exceptions only per the quality gate above.

## SIMPLIFICATION (added 2026-12-03 15:23 WIB — Wildan's idea, proven by Pip)
Wildan asked why the assets cannot simply be animated like Pip's avatar — motion from ONE still, without cutting many assets. Pip's answer, honestly: the avatar animation is a built-in feature of the avatar system, not a tool that can be run on arbitrary game art (and Pip's video generation is region-blocked), BUT the underlying idea works in-engine at zero asset cost and is now the DEFAULT pipeline:
- **Default for every character: flat-plate runtime warp animation** — the single plate is warped non-rigidly at runtime (cv2.remap-style mesh in canvas/WebGL: sway amplitude varies by height, cloth ripple, breathing), the red pentagram glow pulses via an HSV red mask (no manual cutting), gaze eyes ride small overlays anchored to the same warp. ONE asset per character, no cutting, smooth at any frame rate, zero size cost. Proven: ~/workspace/wordrot/layers-demo/thief-flat-proof.gif (script: ~/workspace/wordrot/animate_flat.py).
- **Full layer separation (the sections above) is now reserved for where independent part motion is essential**: the bosses' gaze system and The Hanged Man's pendulum against his pentagram (title + boss rounds). Everything else ships flat + warp.
This supersedes the "every plate must be layered" line in the priority order above; the quality gates and motion standards still apply to both paths.

## Motion quality standard (added 14:28 WIB — Wildan rejected the first proof as "satu goyang, satu diem, kaku")
Rigid whole-layer rotation is NOT acceptable motion — a flat cutout wobbling on a frozen background reads as stiff cardboard, the same flaw Wildan killed in the YouTube pilot standard. Required motion language, demonstrated in ~/workspace/wordrot/layers-demo/thief-layers-proof2.gif (script: ~/workspace/wordrot/animate_layers.py):
- **Non-rigid warp on the figure**: displacement varies across the body (head sways most, base nearly still) plus a secondary low cloth ripple — the figure bends, never rotates as one rigid piece.
- **Parallax**: the background drifts a few pixels AGAINST the figure's phase; layers never share one motion.
- **Independent phases per element**: pentagram breathes (scale ±1.6% + alpha pulse), eyes gaze/blink on their own timing, figure warp on its own — nothing moves in lockstep.
- **Atmosphere**: candlelight flicker over the whole composite.
The simulator-judge's visual pass should treat "rigid cutout on frozen background" as a defect finding.
