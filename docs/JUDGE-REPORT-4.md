# JUDGE REPORT 4 — WORDROT: The Last Dictionary

**Date:** 2026-12-03 (round 4, focused re-judge after fix round 3) · **Judge:** simulator-judge (fresh, independent; acting as Wildan's stand-in)
**Bounty:** make.fun "Build a Word Game People Want to Play" ($100, 10 places) · **Repo:** `https://github.com/wildanhabibie/wordrot`
**Deadline:** 7 Dec 2026 03:00 WIB · **Round-1 judging:** 4 Dec 2026 10:46 WIB (tomorrow)
**HEAD judged:** `2b723a1` (tag) · prior fixes verified: `1c98b2b` (C4), `3dfe292` (M-N5 curve), `6bcd73f` (minors), `bd39ace` (M-N4 fit)
**Method:** fresh eyes — no prior judge report trusted as evidence. Re-ran everything myself: `tests/logic-test.mjs`, `tests/sim-batch.mjs`, `tests/live-flow-test.mjs` (seeds 1 and 47), `tests/scene-check.mjs`, my own 3,000-op fuzzer, 14 blind conformance probes computed from MECHANICS.md at judge time, my own dictionary probe lists (~250 words, not copied from rounds 2/3), headless-Chrome rendering of all 6 `?shot=` scenes + live title/howto/codex/gallery at 480×900, a live encounter reached by real play (seed 9), pixel-diff motion measurement, and a visual pass over the screenshots as Wildan would look at them. Browser work ran over `file://` with `--allow-file-access-from-files` (this Chrome blocks `127.0.0.1`); HTTP behaviour is untested by this judge too. Headless rAF is throttled, so in-browser timer seconds run slower than wall-clock seconds; that is a harness artifact, not a game bug.
**Role:** TEST ONLY. No game code was edited; no push was made.

## VERDICT — SUBMIT (zero Criticals)

**No Critical finding.** C4 — the round-3 submit-blocker — is genuinely fixed and re-proved live on two different seeds: the shop renders after a real round clear, input stays live, round 2 plays, and codex BACK returns to the arena. The M-N5 retune worked and did not overshoot. The dictionary is clean. 140/140 logic, 3,000-op fuzz clean, 14/14 blind probes, 0 console errors, 0 failed requests, 60.2 FPS.

**But do not ship the encounter screen as-is if you have five minutes tonight.** The M-N4 fit fix REGRESSED the encounter: the stranger's portrait now renders as a 2×2.5 px collapsed box — in live play, not just staging. The player meets a stranger with no face. It is a one-line CSS fix (`width:170px` on `.enc-portrait` — the `margin:0 auto` defeats flex stretch; see M-N7). Fix it, re-screenshot the encounter, and then submit. Three Majors remain (M-N7 encounter portrait, M3 dead space, M-N6 naive-shop collapse); none blocks the core loop, all are real.

---

## 1. RE-VERIFICATION TABLE — ROUND-3 FINDINGS

| ID | Round-3 finding | Round-4 verdict | Fresh evidence |
|---|---|---|---|
| **C4** | Live play softlocks after clearing any round (shop never renders) | **FIXED** | `live-flow-test.mjs` seed 1: ALL PASS. My own replay, **seed 47** (different pool/words — RUSTLER from SERTRUULE, FORGERS from GIOFESRIR): shop renders after round-1 clear (`hasShop=true`, coins 29), SKIP → round-2 arena, codex BACK → arena round 2, round-2 clear → shop again. ALL PASS. Input live throughout (19+ words typed/clicked across the two runs). |
| **M-N4** | Shop scrolls, sticky bar occludes supplies; how-to/end/encounter scroll at 763 px | **FIXED (with a regression — see M-N7)** | `scene-check.mjs`: ALL PASS — all 6 staged scenes + live how-to fit at 900 and 763 px, 0 console exceptions, 0 failed requests. Shop at 480×900: all 3 joker cards, all 4 supplies, 6th slot, REROLL and SKIP all visible at first paint, nothing occluded. How-to fits (docH 900/763). |
| **M-N5** | Difficulty collapsed for fast play (greedy 4 s/word 30/30) | **FIXED — retune worked, no overshoot** | `sim-batch.mjs`: greedy 4 s/word smart **26/30** (was 30/30), 7 s smart **19/30** (was 27/30), 10 s smart **12/30** (was 18/30 — and NOT 0, so the MECHANICS §3 "revert if 10 s strands at 0" tripwire does not fire). Curve in code verified: `40 + 20d + 5d²`, r10 boss 781, r25 boss 4250. But see new M-N6: the naive shopper collapsed with the curve. |
| **m-N1** | "Codex: 0 words collected" never updates inside a round | **FIXED** | Staged play frame: "Codex: 9 words collected" after 9 words; boss frame: "Codex: 21 words collected". Live count. |
| **m-N2** | Staged `?shot=play` shows an empty whisper line | **FIXED** | Whisper reads "The dictionary whispers: RAIN is in your letters — find BOW" (scene-check confirms the same line at 900 and 763 px). |
| **m-N3** | Target is small grey type next to the big score | **FIXED** | Score and target both **28 px** (`score:"28px", target:"28px"`); "SCORE 183 / TARGET 1145" reads at equal weight. |
| **m-N4** | Title hero plate duplicates the menu labels | **FIXED** | Title screenshot at 480×900: Keeper plate shows the Keeper at his desk only — no baked-in BEGIN/CODEX/HOW TO PLAY text. Real buttons below. |
| **Tag** | "timmyanjing" maker's mark on title + game-over (`2b723a1`) | **VERIFIED** | Live title: "A timmyanjing game — the Blender edition plays on Reddit: r/timmyanjing" visible at the foot, small caps, in-style. Staged game-over: same line present. Both confirmed in DOM text and in screenshots. |
| **M3** | Dead space on arena/boss (22.6%/25.9% at 900 px) | **NOT FIXED — carried, see §2** | Play 19.7%, boss 26.1% void at 900 px by the same DOM measure; shop now joins them at 22.3%. |
| **C3** | Dictionary proper nouns | **STILL FIXED** | My own probe lists below (§3): every hit is a defensible homograph; 0% unambiguous leaks. |

---

## 2. NEW FINDINGS (severity-ranked)

### M-N7 — MAJOR (regression from bd39ace): the encounter stranger has no face — portrait collapses to 2×2.5 px in live play

**What happens.** Meet any stranger and the portrait — the entire visual point of the encounter screen — is gone. The screen is a pentagram with text on it. Repro (two ways, both confirmed):

- Staged: `?shot=encounter&seed=7`, wait 3 s. `.enc-portrait` bounding rect is **2 × 2.5 px** at (239, 148.8). Its child `.portrait` holds only two canvases (`p-warp`, `p-overlay`), both laid out at **0 × 1 px**. No `<img>` at all.
- Live: seed 9, BEGIN → clear round 1 by real tile clicks → SKIP shop → encounter rolls. Same measurement: `.enc-portrait` **2 × 2.5 px**. Screenshot `hidden_files/judge4/encounter-live.png` shows the same faceless screen. (Seeds 3 and 5 rolled no encounter; seed 9 did — 60% roll working as specified.)

**Root cause (read-only inspection).** Commit `bd39ace` added:

```css
.enc-portrait{max-width:170px;margin:0 auto}
.enc-portrait .portrait{max-width:170px}
```

`#app` is `display:flex; flex-direction:column`. A flex item whose cross-axis margin is `auto` is **not stretched** — auto margins override `align-items:stretch` — so `.enc-portrait` sizes to fit-content. Its only children are absolutely-positioned canvases (`position:absolute; inset:0`), which contribute zero intrinsic size. Result: 2 px wide. Before `bd39ace` there was no `.enc-portrait` rule at all, the div stretched full-width, and the portrait showed — which is why round 3 called the encounter "the best-looking screen in the set". The M-N4 fix broke it. Width-independent: 2 px at 360, 480 and 500 px alike.

**Why it is Major, not Critical.** The encounter still *works* — choices render, click through, effects apply, the game continues. Nothing softlocks, no state corrupts. But the stranger's face is the screen's reason to exist, it fails on ~60% of post-round-2 transitions, and a human judge's encounter still will look broken at one glance. §H: a defect visible at one glance is a Major; this one is the whole portrait.

**Fix (one line).** Give the wrapper an explicit width, e.g. `.enc-portrait{width:170px;max-width:170px;margin:0 auto}` — or `align-self:center;width:170px`. Then re-screenshot the encounter at 480×900 and 763 px. Also audit the same pattern elsewhere: gallery portraits are fine (150 px, 26/26 render, 0 zero-width — verified with all 33 faces unlocked via localStorage), shop merchant and boss banner thumbs are fine (explicit `flex:0 0 56px`), title Keeper and arena Hanged Man plates render. The encounter is the only collapsed one.

### M3 (carried) — MAJOR: arena, boss and now shop still end in a black void at 900 px

Same DOM measure as round 3 (bottom of the last element vs viewport):

| Scene | Void at 900 px | Round 3 |
|---|---|---|
| play | **19.7%** (177 px) | 22.6% |
| boss | **26.1%** (235 px) | 25.9% |
| shop | **22.3%** (201 px) | scrolled (docH 1,052) |
| start | 2.7% | 2.7% |
| end | 4.3% | 4% |
| encounter | 7.8% | 3.4% |

The M-N4 fix made the shop *fit* — by shrinking it so far it now undershoots: SKIP lands at y~690 and the bottom 200 px is dead black with only a faint halftone strip at the very edge. The arena screenshot shows the same: CODEX button, then ~180 px of nothing. The backdrop canvas covers the area, but the pentagram sits higher and the motes are too faint to read as content — at a glance it is empty black. (Ironic footnote: the encounter "passes" the void bar at 7.8% only because its portrait is missing and `spread` stretched the remaining text — fix M-N7 and re-measure it.) The fix direction from round 3 still stands: fill the lower area with presence (bigger Hanged Man plate, visible pentagram, discovered-words ticker extended) or spread the column — the shop already has the content, it just needs to breathe to the bottom edge instead of ending two-thirds down.

### M-N6 — MAJOR (balance): first-affordable shopping is now a 1/30 strategy — the naive shopper collapsed with the curve

`sim-batch.mjs` (same harness, seeds 1–30):

| Batch | Median rounds | Wins |
|---|---|---|
| greedy 7 s, smart shop | 25 | **19/30** |
| greedy 7 s, naive shop (first affordable offer, Curse included) | 22 | **1/30** |
| greedy 4 s, smart | 25 | 26/30 |
| greedy 10 s, smart | 24 | 12/30 |

Round 3 was 22 vs 27 wins; the median gap is still only **3 rounds** (bar <5 met), but the win gap went from 5 to **18**. The naive runs don't die early — median 22 rounds — they die *late*, at the steeper wall, almost every time. The mechanism is visible in the design: MECHANICS §5 says offers are sorted finest-first precisely so "a player who buys the first affordable card buys the best tier they can afford" — but from shop 4 on, the Curse (Uncommon 20, with its warning) can be the first affordable offer when the player holds 20–29 coins and the Rare 30 is out of reach. The trap joker + 20%-higher late targets = one unconsidered buy ends the run. A human who reads the warning card won't buy it; a human skimming the shelf — the exact player the finest-first ordering was built for — loses 29 times in 30. Either hold the Curse back further, or sort it last on the shelf like the other trap it is (it already *is* last in the shop's internal order per round 3 — the naive bot just buys whatever is first *affordable*, and Curse is cheap). Not submit-blocking: thoughtful shopping wins 19–26/30, and the retune itself is good. But the swing (22→1) is the largest balance movement this round and it cuts against the "gentle curve for humans" the retune was supposed to keep.

### m-N5 — MINOR: the how-to Keeper's Advice thumb clips its own caption

In the live how-to at 480×900, the Hanged Man thumb's caption reads **"HE WATCH…"** — the final letters are cut at the thumb's right edge (verified on a 3× crop: "WATCH" with the E half-clipped). The thumb is too narrow for the caption baked into the plate. Widen the thumb or drop the caption on the small variant.

### m-N6 — MINOR: the boss is a postage stamp in his own round

Boss banner portrait is capped at **40 px** (`.boss-round .boss-banner .portrait{max-width:40px}`). In the round-10 boss frame the Name-Eater's face is a ~40 px thumbnail while the generic Hanged Man plate does all the looming. The boss should be the biggest presence on a boss round; today the player meets the same small plate as every other round, plus a stamp. Composition, not function.

### m-N7 — MINOR (carried): the pentagram pulse is still not perceptible

Title, two frames 1.2 s apart: **29.65%** of sampled pixels changed (the title is alive — Keeper warp, motes, drift), but red pixels **6,457 → 6,462 (+0.08%)** — the ±1.6% pentagram pulse does not register as a red-pixel change, same as round 3. In stills the pentagram reads as a faint watermark, not a pulse. The motion standard is met everywhere else; the pentagram itself still whispers.

---

## 3. FRESH NUMBERS

### Simulations (Node, real game modules, seeds 1–30)

| Batch | Bot | Median | Wins | Evolutions | Coins left |
|---|---|---|---|---|---|
| A | greedy 4 s, smart | 25 | **26/30** | 9 | 967 avg |
| B | greedy 10 s, smart | 24 | **12/30** | 12 | 640 avg |
| C | greedy 7 s, naive | 22 | **1/30** | — | — |
| D | greedy 7 s, smart | 25 | **19/30** | — | — |

Bars: M2 greedy finds >0 evolutions (21 total) PASS · M-N1 10 s wins >0 (12/30) PASS · M1 avg coins left <1,000 (967) PASS, barely · M9 median gap <5 (3) PASS. **Distinct winning strategies: 2** (greedy-longest, evolution-hunting — evolution bot 29/30 in round 3, re-verified present via 21 evolutions found by greedy play alone).

### Dictionary probe (my own lists, ~250 words — not copied from rounds 2/3)

36,248 words. Cities **1/31** (BATH — the verb/noun), first names **1/30** (JOHN — the noun, "a john"), brands **9/30** (APPLE fruit, COCA plant, FORD verb, AMAZON river/warrior, NESTLE verb, CANON noun, XEROX genericized verb, SHELL noun, VISA noun), gods/myth **1/30** (ARES — plural of "are"), countries **3/30** (JAPAN the lacquer verb, CHINA porcelain, TURKEY bird), surnames **11/30** (SMITH, BROWN, MILLER, MARTIN, LEE, WHITE, WALKER, HALL, YOUNG, KING, WRIGHT — all common words), months/days **3/19** (MARCH verb, MAY modal, AUGUST adjective). Common nouns kept **30/30** (ZEBRA, GUITAR, BRIDGE, CANDLE…). Evolution words **68/68 present**. Random 200-word seeded sample: no proper noun found (AMAZONS = mythical warriors, plural). **0% unambiguous proper-noun leaks.** SAMSUNG, TOYOTA, GOOGLE, NIKE, LEGO, DISNEY, NETFLIX, LONDON, PARIS, TOKYO, ZEUS, ODIN, GARCIA, NGUYEN, KIM all absent.

### Conformance / stability

- `node tests/logic-test.mjs`: **140 passed, 0 failed**.
- My 14 blind probes (computed from MECHANICS.md at judge time): **14/14 pass** — JAZZ = 116 (29×4); CAT 15 then DOG 18 at combo ×1.25; repeat CAT = 16 (combo ×1.25, codex +25%, echo ×0.75 — my first expectation of 14 forgot the codex replay bonus; the code is right, my arithmetic was wrong); target formula r1/r5/r10/r25 = 40/200/625/3400; boss targets 781/4250; Forgotten r25: CAT scores 0; Mute r5: ≤1 vowel (pool FBGPTRNVI); Repeater r15: repeat rejected, timer −3 s (90→87); Thief r10: pool shrinks 9→8 after a valid word; FIRE+WATER fires STEAM (evolution count 1); seed 77 deterministic (NEDREMHBE = NEDREMHBE); shop exactly 3 offers, second buy refused; Curse: CAT scores 0, +8 coins; King: LETTERS = 147 (49×3); clearing r25 ends the run as a win.
- **Fuzz: 3,000 ops, 25 runs, 0 errors, 0 invariant violations** (random tile taps incl. invalid/overlong/empty submits, shop spam-clicks, sell-nonexistent, double consumables, timer-edge inputs; coins never negative, jokers never >6, pool never empty, phase always valid). Two of my own probe-harness bugs were caught and fixed during the run (jokers are id-strings, not objects; `playedThisRound` is an array) — the game never errored; the harness did.
- **0 console exceptions, 0 failed requests** across all six staged scenes + live title/howto/codex/gallery + two full live-flow runs.
- Audio: 10 rapid mute toggles (60 ms apart) → 0 exceptions, ends SOUND: ON as expected (even count); track map and generation counter covered by the 140/140 logic suite (round 3 verified decoding + track rotation live; not re-metered this round).
- Performance: arena **60.2 FPS** (5 s), load domContentLoaded/load **76/77 ms** (file://), JS heap **16 MB**. Budgets (≥30 FPS, ≤3 s load) met with room.
- Non-English scan of `game/src/*.js` + `game/index.html`: **0 non-English strings** in game text (the only Indonesian-word grep hits are the identifier `main` in comments/code, e.g. `main.js`, "main track").
- Live-flow seeds 1 and 47: shop renders after both round-1 and round-2 clears; encounter choice works (seed 9); codex BACK returns to the arena.

### Layout (480 px wide, `?shot=` scenes + live)

All scenes fit without scrolling at 900 and 763 px (scene-check ALL PASS). Void (DOM measure) is the remaining layout problem — see M3.

---

## 4. DESIGNER'S-EYE PASS (§H), SCREEN BY SCREEN

- **Title.** Keeper plate + Hanged Man plate both read; the plate is alive (29.65% pixels change between frames); tagline backed and legible; the tag sits small at the foot, in-style. Baked-in menu labels gone (m-N4 fixed). One glance, one complaint: the tag line is the smallest type on the screen and the Hanged Man plate (left, narrow) fights the Keeper plate (right, wide) for first look — but the hierarchy lands on WORDROT, so it passes.
- **Arena (r14).** Timer bar is the biggest element, score/target now equal weight (28 px each), tiles legible, selected tiles read red, whisper line non-empty and italic-gold, codex count live. Then the eye falls off a cliff: CODEX button, then ~180 px of dead black. The lower panel (Hanged Man + discovered words) is good but small; the void below it is the screen's second-biggest element. Pentagram faint behind the tiles.
- **Boss (Thief, r10).** Banner + rule line read, 7 tiles (two stolen — the rule is visible in the pool itself), joker chips wrap cleanly into two rows, discovered words real (QUIETS / EXCEED / KITTED / ATTIRED / JIGS / DIGITS / TIDINGS / JINX / PANTRY / PALTRY). Same void as the arena, worse (26%). And the boss himself is a 40 px stamp — the Hanged Man does the looming on the boss's own round (m-N6).
- **Shop.** The M-N4 fix holds: everything visible at first paint, supplies readable, 6th slot in view, SKIP big and red, REROLL beside it. No occlusion anywhere. But the screen ends at y~699 and the bottom 200 px is void — the fix traded scroll for emptiness (M3). Merchant portrait is a 56 px thumb with a flavour line; the merchant, like the boss, never gets to be big.
- **Encounter (Eye Tailor).** The screen's face is missing (M-N7). What remains is well set — "A STRANGER", the name, two italic lore lines, two choice buttons with effects named on them, the lower panel with run standing — but the centre is a bare pentagram. Round 3's best-looking screen is now a text screen. The lower panel's Hanged Man thumb is the only figure on it.
- **Game over.** Dense, legible, 4.3% void. Stats beside the Hanged Man plate, RUN HISTORY with per-round scores, WORDS OF THIS RUN chips, NEW RUN big and red, tag at the foot. The best-fitting screen in the set. (Nit: "Best word TRAINEE (+294)" — the +294 is a scored total a new player can't reconstruct, but it reads as a brag, so it works.)
- **How-to.** Fits, two-column rules read cleanly, Keeper's Advice panel + FIRE+WATER=STEAM demo strip at the bottom. The advice thumb clips its caption (m-N5). The third panel is no longer cut off — the M-N4 fix did land here.
- **Codex.** Big clear pentagram, collection panel with the Hanged Man ("HE KEEPS THE COUNT"), "?" faces strip, backed note bar. Gallery tab with all 33 faces unlocked renders real portraits with names, symbols and lore (Keeper, Hanged Man verified visually) — the gallery is the prettiest screen after the title.

### Human-feedback five points (HUMAN-FEEDBACK-NOTE), scored

1. **Hierarchy at a glance** — PASS in the arena (timer > score/target > word > tiles, in that order); the boss banner competes with the timer for first look on boss rounds, acceptable.
2. **Dead space must go** — FAIL on play/boss/shop (19.7%/26.1%/22.3% void at 900 px). The pentagram is present but too faint to count as fill in the lower third.
3. **Affordance** — PASS: tiles, SUBMIT/CLEAR, shop cards and SKIP all read as touchable (weight, border, pressed/selected/disabled states visible in stills); disabled BUY buttons dim correctly when unaffordable.
4. **Feedback states** — PASS in stills: selected tile red, valid word floats points, rejected word shakes (verified via live play: invalid submits shake + message), evolution overlay fires (probe-verified), boss rule firing visible in the pool/banner.
5. **Style + full English** — PASS: black + signal red + cobalt + bone only (documented exceptions respected), halftone/grain present, 0 non-English strings.

---

## 5. WEIGHTED RUBRIC

| Line | Weight | Score | Basis |
|---|---|---|---|
| **Function** (conformance + stability) | 40% | **82/100** | 140/140 logic, 14/14 blind probes, 3,000-op fuzz clean, live loop proven end-to-end on two seeds, 0 console errors, 0 failed requests, dictionary clean — but a core screen's portrait fails to render in live play (M-N7), which is a rendering function failure even if the mechanics work. |
| **Visual** (vision pass + style lock) | 20% | **62/100** | Title alive, shop/how-to/codex fit and read, tag in place, eyes and motion fixed — but the encounter is faceless, three screens end in >19% black void, the pentagram pulse is still invisible, the boss is a 40 px stamp, one caption clips. |
| **Balance** (economy, boss spikes, strategy variety) | 20% | **65/100** | Retune landed well (4 s 26/30, 10 s 12/30, no overshoot), evolutions real, coins sink works (967 avg left) — but first-affordable shopping collapsed to 1/30 wins while smart shopping wins 19/30; one unconsidered buy now ends the run. |
| **Performance** | 10% | **98/100** | 60.2 FPS, 77 ms load, 16 MB heap, 0 errors. |
| **Fun indicators** | 10% | **75/100** | The full loop is finally playable end-to-end (C4 fixed): evolutions fire, bosses show their rules, the shop spends, the encounter meets you — but the encounter has no face and the arena's bottom fifth is empty, so the game still shows its seams every round. |
| **TOTAL** | | **76/100** | **Weakest line: Visual (62/100).** The submit gate is independent of the total: zero Critical findings is the gate, and there are none. |

---

## 6. WHAT TO FIX BEFORE SUBMITTING (in order)

1. **M-N7 — encounter portrait (5 minutes, do it tonight).** `.enc-portrait` needs an explicit width (`width:170px`) — the `margin:0 auto` defeats flex stretch and collapses the wrapper to 2 px. Re-screenshot the encounter at 480×900 and 763 px; re-measure its void after the portrait returns.
2. **M3 — fill the arena/boss/shop voids.** Play 19.7%, boss 26.1%, shop 22.3% dead at 900 px. Enlarge the Hanged Man plate / make the pentagram visibly present in the lower third / spread the shop column to the bottom edge.
3. **M-N6 — blunt the naive-shopper cliff.** Hold the Curse back past shop 4, or sort it last among affordable offers, or both — the finest-first ordering promises first-affordable is safe, and from shop 4 on it isn't.
4. **m-N5** — widen the how-to advice thumb or drop its baked caption. **m-N6** — give the boss banner portrait real size on boss rounds. **m-N7** — make the pentagram pulse visible (stronger alpha swing) or stop claiming it pulses.

**Re-run the simulator-judge after the M-N7 fix at minimum; the gate is zero Critical findings, not a rubric score.**

*Judge working files (scripts, raw logs, screenshots): `~/workspace/goals/wordrot-word-game-bounty-entry/hidden_files/judge4/` — dict-probe.mjs, fuzz-probes.mjs (3,000 ops + 14 blind probes), shots.mjs, encounter-probe.mjs, encounter-live-probe.mjs, encounter-width-probe.mjs, gallery-void.mjs, and PNGs: shot-{start,play,shop,boss,end,encounter}-480, live-{title,howto,codex}-480, gallery-480, encounter-{live,staged-3s}. Simulation harnesses ran against the real game modules in `~/workspace/makefun/wordrot-repo/game/src/` with `game/data/words.txt` loaded from disk; browser probes ran over `file://` in headless Chromium.*

VERDICT: SUBMIT — zero Criticals
