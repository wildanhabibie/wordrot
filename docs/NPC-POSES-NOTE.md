# NPC multi-pose art addendum (from Pip, main chat, 2026-12-03 13:34 WIB)

Wildan asked whether each NPC already has motion/action art variants — one character, several models/poses (e.g. reaching for something, performing its signature action, looping a small action) — instead of a single plate reused everywhere. Current state: exactly ONE plate per NPC + procedural overlays. He wants the variants added. BINDING for the build, prioritized so the kit budget (game/ ≤48 MiB; currently ~26 MB) and the clock stay safe:

## Priority 1 — bosses (5): one ACTION pose each, used when their rule fires
- The Silenced One (Mute): hands raised, cloth mouth straining — shown while vowels are suppressed.
- The Name-Eater (Thief): hand reaching forward, fingers closing on a letter — shown at the moment a letter is stolen.
- The Cage Keeper (Repeater): cage door swinging open / bird bursting out — shown when a repeated word is rejected.
- The Walking Book (Editor): hand writing across its own chest page — shown when it rewrites a letter.
- The Faceless Widow (Forgotten): turning toward a small empty mirror — shown while common words score nothing.
The arena swaps plate (or crossfades) to the action pose for ~1–2 s at the rule trigger, then returns to the idle plate (which keeps its gaze/sway overlays). Each pose needs its own eye-coordinate entry in the manifest.

## Priority 2 — merchants (7): one SERVING pose each for the shop
Reaching/handing something over (bottle, bone, doll, jar of teeth, candle, photograph, vial) — shown when the player selects or buys an item; idle plate otherwise.

## Priority 3 — encounter NPCs and The Hanged Man, if budget remains
A second expression/pose for implemented encounter NPCs; for The Hanged Man, a second plate with the rope at the opposite sway extreme is NOT needed (procedural sway covers it) — instead, if any pose budget remains, give him a head-turned variant for boss entrances.

## Rules
- Same locked style (skill wordrot-art-style), same character design per NPC — a pose is the SAME character mid-action, not a redesign.
- Loop language: idle plate keeps procedural motion (gaze, blink, sway, signature part); action poses are short triggered swaps, not loops, except a merchant's serving gesture may ease in/out.
- Every pose is a separate manifest entry with its own eye coordinates (verified against the plate, per EYE-COORDS-NOTE.md).
- If generation of a pose fails or the size/time budget forces a cut, keep Priority 1 complete first, then Priority 2; log every exception in the build report and in docs/JUDGE-REPORT.md's visual section so the omission is explicit, never silent.
