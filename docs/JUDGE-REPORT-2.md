# JUDGE REPORT 2 — WORDROT: The Last Dictionary (fix-round re-verification)

**Bounty:** make.fun "Build a Word Game People Want to Play" ($100, 10 places) · **Repo:** `https://github.com/wildanhabibie/wordrot`
**Judge:** simulator-judge subagent, round 2 (fresh independent tester, acting as Wildan's stand-in) · **Date:** Thu 2026-12-03
**Spec:** `docs/MECHANICS.md` (binding, updated for the fix round) · **Build judged:** the repo state at 2026-12-03, ~16:30 WIB
**Method:** headless Node simulation against the real game modules (210+ full runs + 60-run dead-state hunt), scripted spec-conformance probes recomputed from the updated spec, a 2,500-operation fuzzer, headless-Chrome rendering of all 6 `?shot=` scenes at 500×900 and 500×763 + interactive click-throughs (real CDP clicks, keyboard play, shop buy/sell/reroll, mute, gallery), audio-engine probes in the live browser, and a visual pass over the screenshots as Wildan would look at them.
**Role limits:** test only — no game code edited, nothing pushed.
**Transport note:** this Chrome build blocks `http://127.0.0.1` with `ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS` (even with `--disable-features=LocalNetworkAccessChecks`), so all browser work ran over `file://` with `--allow-file-access-from-files` — same as round 1. The HTTP server on port 8125 answers 200 to curl, but the game was never run over HTTP here. A `/tmp` wipe mid-session destroyed the first batch of raw scripts and screenshots; the numbers below were preserved in the judge transcript and the browser probes were re-run afterwards from the persistent judge working dir (`~/workspace/goals/wordrot-word-game-bounty-entry/hidden_files/judge2/`).

---

## VERDICT — SUBMIT-BLOCKING FINDINGS PRESENT: **YES**

**Do not submit this build.** One Critical finding remains — C3, the dictionary, is still polluted with proper nouns wholesale. C1 and C2 are genuinely fixed (fresh numbers below, not the old report's). Everything else the fix round touched is verifiably better: the curve is fair, the dead-ends are gone, the audio race is fixed, the Hanged Man is visible, the eyes sit on faces, the shop has a reroll and a sell button, the title and shop fit at phone height. But the dictionary *is* the game, and this dictionary still accepts LONDON, JESSICA, NIKE and ZEUS as English words — and puts them on the dossier screenshots as best plays.

| # | Finding | One-line evidence |
|---|---------|-------------------|
| C3 | **Dictionary still full of proper nouns — the "SCOWL filter" did not remove them** | 54/61 probed cities (89%), 286/289 first names (99%), 37/44 brands (84%), 45/46 gods/biblical names (98%) are accepted; random 200-word sample is ~15% proper nouns; the dossier shots play NAZIR, ZAIRE, RAZER, VUITTON, OUIJA |

---

## ROUND-1 FINDINGS — RE-VERIFICATION TABLE

| Finding | Round 1 | Round 2 verdict | Fresh evidence |
|---|---|---|---|
| **C1** round-10 wall | 9/17 pools impossible; greedy 10 s/word median 9.5 | **FIXED** | Oracle over 30 seeds: **0/30 impossible** (bar: 0). Pools reached through real play: 29/30 reach r10, **0 impossible**. Greedy 4 s/word median 24 rounds, 13/30 wins |
| **C2** zero-legal-move dead-end | Seed 12 r15: 41 formable words, all played, no move | **FIXED** | 0 dead states in 60 greedy runs; r15 pools hold min **55** formable words (60 seeds); exhaustion test 0/30; relent-redraw verified in a constructed exhaustion (fires, pool redraws) |
| **C3** dictionary pollution | Fragments + proper nouns accepted (`COFFE`, `JESSI`, `ZARINA`…) | **STILL PRESENT** | Fragments mostly gone (24/30 old examples removed) but proper nouns untouched — see C3 section below |
| **M1** no economy sink | 1,012–3,768 coins left at death; shop dead by r5–6 | **PARTIALLY FIXED** | Reroll (10 coins) and sell (+8) both exist and work live in the browser (verified: buy 20 → 34→14 coins; sell → 14→22; reroll 34→24 with fresh offers). But coins still pile up: **avg 3,198 left at death** (greedy 4 s/word), and the optimal bot used **0 rerolls in 210 runs** — the sink is opt-in and never the best play |
| **M2** evolutions invisible | 0 in 90 greedy/fast/random runs | **STILL PRESENT (in effect)** | **0 evolutions in 210 greedy/fast/random runs.** Near-hints fired exactly **once** in those batches. Even the deliberately evolution-hunting bot found only **0.20/run** (6 in 30) and its median run *collapsed* to 9 rounds — hunting evolutions is now actively bad play |
| **M3** dead space | Arena 48% empty, game-over 36%, codex 63% | **PARTIALLY FIXED** | Arena 48%→**24%** at 900 px (10% at 763 px) — the Hanged Man panel helps. But game-over is still **46%** empty at 900 px (36% at 763 px), codex-empty **47%**, how-to **30%**, encounter **31%**. The void moved, it didn't leave |
| **M4** Hanged Man invisible on title | Covered by hero image | **FIXED** | He is visible on the title (left plate, swaying), in the arena lower panel on every round, and on game-over ("HE IS STILL SWINGING"). Layered fig/bg/pent files all present and composited |
| **M5** merchant eyes misaligned / googly | Candle Seller eyes on the mouth; Thief on the hood cloth | **PARTIALLY FIXED** | Coordinates are corrected in the manifest (all 10 FIX-ART values present) and the eyes now sit **on the faces** in full-size renders. But the rendering still reads as stuck-on discs — see new finding M-N3 |
| **M6** audio race | Stale decode could win the screen | **FIXED** | Live in-browser: rapid title→shop→arena12 ends on `midnight-parade` (the newest); rapid arena11→arena16 ends on `the-last-dictionary-fast` (the newest). Generation counter works |
| **M7** 11+ track rotation vs docs | 11–13 all `midnight-parade`; docs disagreed | **FIXED** | r11 seed 1 = `the-last-dictionary-fast`, seed 2 = `midnight-parade`; r13 same split; r14 pre-boss = `the-last-parade`; r16 rotates. Code, MECHANICS §14 and the observed map all agree |
| **M8** title/shop scroll at 763 px | HOW TO PLAY 55 px below fold; SKIP 109 px below fold | **FIXED** | `documentElement.scrollHeight` == viewport height at both 900 and 763 px on **all six** staged scenes. HOW TO PLAY and SKIP are visible without scrolling |
| **M9** shop RNG dominates | Naive shop median 9 vs smart 19 | **PARTIALLY FIXED** | The Curse now carries the warning ("WARNING: zeroes ALL words containing A for the rest of the run." — present in `jokers.js`, rendered on the card), reroll and sell exist. But the naive-vs-smart gap is still **11 rounds of median life** (10 vs 21) — shopping policy still dominates word skill |
| **m1** storage-unavailable notice | Toast never fired | **FIXED** | Observed live: with `--disable-local-storage` (`window.localStorage === null`) the title shows "Collection will not be saved in this browser" |
| **m2** "32 pages" comment | Stale | **FIXED** | `codex.js` now says 33 pages; gallery is 33 |
| **m3** combo-bar overflow rect | Shot-mode only | **FIXED** | `.combo-bar` right edge 475 px < 500 px viewport in `?shot=play`; no overflow |
| **m4** palette drift | Gold/green/blue undocumented | **PARTIALLY FIXED** | Gold (#C9A227/#FFD76A) and vine-green (#1E5C2E) are now documented exceptions in MECHANICS §13. Light-blue #9FB4FF (Uncommon), light-red #FF9A9A (Rare/warnings) and brown #3A2E22 (Hanged Man strokes) are still undocumented |
| **m5** gallery has no filter | 3,471 px scroll, no filter | **STILL PRESENT** | WORDS tab has rarity/category filters; the GALLERY tab still has none (boss/merchant/encounter filter would help 33 cards) |
| **m6** crossfade not metered | Logic present, gain ramp unmeasured | **UNCHANGED** | Track switching observed live and correct; the gain ramp itself still not captured on a meter |
| **m7** no NPC action poses | Unimplemented | **FIXED** | Observed live: submitting a word on the Thief round crossfades the action pose (`.p-action.show`, opacity 0.957 mid-fade), the banner gains `firing`, toast "The Thief stole a letter!" — then back to idle after ~1.6 s |

---

## SUMMARY TABLE

### Simulation (real game modules, `words.txt` loaded from disk, seeds 1–30)

| Batch | Strategy | Runs | Median | Mean | Pass r5 | Pass r10 | Pass r15 | Pass r20 | Wins |
|---|---|---|---|---|---|---|---|---|---|
| Sim 2 A | greedy-longest, 4 s/word, smart shop | 30 | **24** | 21.1 | 30/30 | 29/30 | 25/30 | 21/30 | **13/30** |
| Sim 2 B | greedy-longest, 7 s/word, smart shop | 30 | **21** | 19.6 | 30/30 | 29/30 | 24/30 | 17/30 | 6/30 |
| Sim 2 C | greedy-longest, 10 s/word, smart shop | 30 | **16** | 15.6 | 29/30 | 27/30 | 17/30 | 6/30 | 0/30 |
| Sim 2 D | fast (shortest valid word), 2.5 s/word | 30 | **12** | 12.0 | 30/30 | 27/30 | 3/30 | 0/30 | 0/30 |
| Sim 2 E | random valid word, 6 s/word | 30 | **13** | 12.5 | 30/30 | 28/30 | 6/30 | 1/30 | 0/30 |
| Sim 2 F | evolution-focused, 6 s/word | 30 | **9** | 8.6 | 30/30 | 8/30 | 0/30 | 0/30 | 0/30 |
| Sim 2 G | greedy 7 s/word, **naive shop** | 30 | **10** | 11.1 | 30/30 | 25/30 | 5/30 | 0/30 | 0/30 |

Read it as a player would feel it: the wall is gone — a fast greedy player now wins 13/30 and a 7 s/word player wins 6/30. But **thinking still costs ~8 rounds of life** (median 24 at 4 s/word vs 16 at 10 s/word, and 0 wins at 10 s/word): at 10 s/word you can only submit ~7 words in a 75 s round, and that caps your score below the mid-game targets no matter how good the words are. And the shop gap is unchanged in kind: same speed, same words, naive shopping halves your run (median 10 vs 21).

**Method note:** Sim 2 D ("fast") picks the *shortest* valid word each time and Sim 2 F picks the *longest* recipe component — both harsher than round 1's bots, so the round-1↔round-2 medians for those two batches are not directly comparable. The greedy batches (A/B/C/G) use the same policy as round 1 and *are* comparable: 4 s/word 22→24, 7 s/word 19→21, 10 s/word 9.5→16.

### Oracle (upper bound, round 10, new target 680)

Direct round-10 pools over 30 seeds (the `ensureMinScore` guarantee exercised in `startRound`): **0/30 impossible** (bar: 0). Pools reached through real greedy play: 29/30 runs reach round 10, **0 impossible** among them. Round 1 was 9/17 impossible; the guarantee holds.

### Economy

- First joker affordable after round 1 (unchanged — prices 12/20/30 vs ~29 coins after round 1).
- **Average coins left at death: 3,198** (greedy 4 s/word), 2,670 (7 s), 1,624 (10 s). Round 1: 1,012–3,768. The pile is the same size; the sink is a tap nobody opens.
- Rerolls used by the smart-shop bot across 210 runs: **0**. The bot always found a buyable good offer; reroll only pays when the offers are bad *and* you have spare coins, which is exactly when a human would also rather save for the next shop.
- Evolutions: **0 in 210 greedy/fast/random runs**; 0.20/run when deliberately hunting (6 in 30 runs, 724 near-hints fired — the hint fires constantly once you start hunting, the *completion* is what's rare). The +250 bonus is real (verified: completing STEAM adds exactly +250) but the components are usually mediocre words a score-maximiser never plays, so the recipe stays invisible until you play a component by accident.

### Stability, conformance, performance

| Check | Result |
|---|---|
| Spec-conformance probes (recomputed from the UPDATED spec) | **33/33 PASS** — all 10 jokers, all 26 evolutions, all 5 boss rules, all 32 encounter choices, win/loss/endless, shop rules incl. reroll/sell, target formula, codex, audio track map |
| Edge cases (MECHANICS §11, 17 + 2 extra storage checks) | **19/19 PASS** |
| Fuzz (random submits incl. garbage/empty/over-long, shop spam, bad encounter choices, timer edges, run restarts) | **2,500 ops, 25 seeds, 0 errors, 0 invariant violations** |
| Console errors / exceptions across all 6 `?shot=` scenes + flow + boss flash + audio probes | **0 / 0** |
| Arena FPS (headless Chrome, 5 s) | **60.2 FPS** (budget ≥30) |
| Load to interactive title | **1,027 ms** (budget ≤3 s) |
| JS heap after load / after an interactive flow | **12.1 MB** |
| Failed network requests per page load | **6** — see minor finding n1 (missing `*-eyes.webp.b64` layer files; graceful fallback, no console error) |
| Non-English text anywhere in the game | **0** (scanned `game/src/*.js` + all staged screen text) |

---

## CRITICAL FINDING (blocks submit)

### C3 — STILL PRESENT: the dictionary is still full of proper nouns

- **Evidence.** The rebuild (55,007 → 40,056 words) removed the fragments but kept the names. Fresh probes against `hasWord` in the *live browser* (dictionary loaded from file, 40,056 words):
  - Cities: **54/61 present (89%)** — LONDON, PARIS, TOKYO, BERLIN, MADRID, SYDNEY, CAIRO, DELHI, BEIJING, MOSCOW, NAIROBI, LIMA, OSLO, VIENNA, DUBLIN, SEOUL, BANGKOK, JAKARTA, MANILA, HANOI, NAGOYA, OSAKA, KYOTO, MUMBAI…
  - First names: **286/289 present (99%)** — JESSICA, MICHAEL, JENNIFER, ELIZABETH, KIMBERLY, JUANITA, MARITZA, MARYLOU…
  - Brands: **37/44 present (84%)** — NIKE, ADIDAS, GOOGLE, APPLE, SAMSUNG, TOYOTA, HONDA, PEPSI, MCDONALD, STARBUCKS, IKEA, LEGO, DISNEY, NETFLIX, PORSCHE, FERRARI, LEXUS…
  - Gods / biblical: **45/46 present (98%)** — ZEUS, HERA, APOLLO, ATHENA, ODIN, THOR, LOKI, VISHNU, SHIVA, BUDDHA, MOSES, JESUS…
  - Old round-1 examples: 24/30 gone, but **6 remain: NAGOYA, EXO, MIGGS, DONO, DOON, LOTT**.
  - Random 200-word sample: ~15% are proper nouns by inspection (ANTIGUA, CAYMANS, CLAUDIA, DONAHUE, ESTEBAN, FLEMING, GAUSS, HIMALAYA, HORUS, KEWPIE, MAGOO, MALIBU, MONTEREY, NAVARRO, NIIGATA, OKINAWA, PENZANCE, REUBEN, SEINFELD, SILVA, VISHNU…), plus slang/fragments (DEF, PSST, SCAG, THAR, TURVY). All 89 common words probed are present (0 missing) — the list is broad, just not *common English*.
  - It is on display in the game's own screenshots: the `?shot=play` dossier plays **NAZIR, ZAIRE, RAZER**; the `?shot=boss` dossier plays **VUITTON, OUIJA, NOHOW**. A judge opening the arena sees a brand and a trademark as the "best words".
- **Expected.** MECHANICS §0 calls it "40,056 common English words". LONDON is not a common English word, and neither is NIKE.
- **Fix.** Filter against a wordlist that actually excludes proper nouns (SCOWL's main list *without* its proper-names category, or CSW/NWL), and verify with a probe like this one — cities/names/brands/gods must come back ~0%, not ~90%. The MECHANICS claim "intersected with the SCOWL wordlist" is either false or used a SCOWL variant that includes proper names; the claim needs to be corrected along with the list. Re-run the simulations after filtering — the curve will feel harder with fewer long words, so re-tune C1 at the same time (the oracle guarantee gives headroom).
- **Severity rationale.** Same as round 1, unchanged: in a word game the dictionary *is* the game. A player who types LONDON and is told it is a word will not trust the game again — and this time the pollution is *visible in the game's own best plays*.

---

## MAJOR FINDINGS (new + carried)

### M-N1 — A careful player still never wins: the time economy punishes thinking

- **Evidence.** Greedy 10 s/word: median 16 rounds, **0/30 wins**; greedy 4 s/word: median 24, **13/30 wins**. The oracle wall is gone, but the arithmetic isn't: at 10 s/word you get ~7 submissions in a 75 s round, and ~7 words × ~70 points ≈ 490 — below the round-10 target of 544 before you even meet the boss. Slow, careful play is structurally capped, not merely harder.
- **Fix.** Either raise the per-word time economy for slower play (e.g. +1 s per word length over 5, or a longer base timer in later rounds) or accept that this is a fast game and say so in How to Play. As it stands the game advertises "spell words" and rewards "spell them fast".
- **Severity.** Major, not critical: the game is beatable and fair for its intended pace; but "a word game people want to play" should not make its most careful players feel stupid.

### M-N2 — The motion standard is half-met: the Keeper is frozen, the background is frozen

- **Evidence (pixel-diff between frames 1.2 s apart).** Title: the Hanged Man's region changes **8.85%** (he sways); the Keeper's region changes **0.00%** — the flat-plate warp does not visibly move him at all. Boss arena: whole frame changes **0.15–0.34%** per frame; the background corners change **0.00%** — no parallax drift against the figure. The pentagram's red-pixel count on boss rounds is flat (5,387 → 5,383 → 5,366, ±0.4%) — no visible pulse. The one place motion is strong is encounter portraits (**19.7%** of the portrait changes between frames — the warp + blink + flicker are alive there).
- **Expected.** LAYER-SEPARATION-NOTE's standard: non-rigid warp on the figure, background drifting against the figure's phase, pentagram breathing (±1.6% scale + alpha), independent phases. Two of the four are missing on the screens a player stares at longest (title + arena).
- **Fix.** Apply the same warp amplitude the encounter portraits already have to the Keeper and the arena backdrop, and make the pentagram pulse visible at boss-round scale. The encounter plates prove the pipeline works — it just isn't turned on everywhere.
- **Severity.** Major: Wildan killed a whole YouTube pilot for exactly this defect ("satu goyang, satu diem, kaku" — one sways, one is still, stiff).

### M-N3 — The eyes are on the faces now, but they still read as giant red discs

- **Evidence.** Alignment is fixed (Candle Seller's eyes are on her face, the Thief's on the mask holes, the Eye Tailor's on his face — manifest coordinates match the FIX-ART corrections exactly). But the *rendering* is not: on the Eye Tailor close-up the overlay eyes are ~3× the size of the plate's own painted eyes — flat bone-white discs with an enormous signal-red iris and a black pupil, no engraving, no lid shadow that survives at phone size. They read as red traffic lights / cartoon goggles, and they fight the plate's own finely drawn coat-eyes right below them. The "de-googly" fix shrank the radius from `w*0.045` to `w*0.032` (~30%) — not enough when the plate's real eyes are ~10 px and the overlay is ~30 px.
- **Evidence, gaze.** The gaze system is wired (`gazeToward` + `drawEye` with the cursor as target; max iris travel ≈ 6 px on screen). But in stills the iris position is indistinguishable from the warp noise — the red-change centroids between a far-left and a far-right cursor are symmetric, and the frame-to-frame warp moves more pixels than the gaze ever could. A judge looking at the dossier screenshots cannot see eyes following anything, which is what the brief explicitly requires ("Harus TERLIHAT di screenshot gameplay dossier").
- **Fix.** Shrink the overlay eyes to the plate's own eye size (or cut real eye layers like the Repeater's — only he has one), mute the iris (dark red / bone, not signal red), and make the gaze travel large enough to see in a still (or demonstrate it in the dossier with two staged frames, cursor left vs right).
- **Severity.** Major: it is the first thing you see on the merchant and encounter screens, and it is the game's signature system.

### M1 — Economy sink exists, coins still pile up (partial fix, carried)

- **Evidence.** See the summary table: avg **3,198 coins left at death** (greedy 4 s/word); the smart-shop bot used **0 rerolls in 210 runs**. Reroll and sell both work live (verified by real clicks), but they are opt-in luxuries: reroll only pays when the offers are bad *and* you have spare coins, and selling only helps when you regret a buy. There is no recurring sink — no scaling prices, no consumables, no second-slot purchase — so by round 5–6 the shop is still done with you and the coins still pile.
- **Fix.** Make the sink recurring and tempting: scaling reroll cost, a consumable (pool redraw, +10 s, banish-a-letter) every shop, or a 6th slot for sale. Any one of these gives late-game coins a job.

### M2 — Evolutions are still invisible to score-maximising play (carried)

- **Evidence.** **0 evolutions in 210 greedy/fast/random runs**; near-hints fired **once** in those batches. The hunting bot found 0.20/run but its median run collapsed to 9 rounds — the components are usually weak words, and +250 does not repay playing them. The near-hint toast ("FIRE burns — find WATER") and the codex NEAR list exist and work, but they only fire *after* you have already played a component by accident.
- **Fix.** Surface recipes *before* the component is played: show 1–2 uncompleted recipes in the arena (a "the dictionary whispers" line naming a component the pool can form), or let the evolved word itself count toward the target at double value. The mechanic is fully implemented; it needs to be *seen* before it can be *wanted*.

### M3 — Dead space persists on game-over, codex-empty, how-to, encounter (partial fix, carried)

- **Evidence (real DOM content bottoms, canvas excluded, 500×900).** Game-over: content ends y=486, **414 px (46%) empty**. Codex empty state: **421 px (47%)**. How-to: **266 px (30%)**. Encounter: **278 px (31%)**. Arena improved to 215 px (24%) and shop to 183 px (20%) — the Hanged Man panel and the merchant row help — but at 763 px the game-over is still 36% void. Note the arena/boss lower area is *not* literally black — the canvas draws the Hanged Man and a faint pentagram there — but game-over/howto/codex-empty have no canvas art below their content, just black.
- **Fix.** Same prescription as round 1: centre the column vertically, or give game-over/howto/codex a lower panel (run history, codex progress, the Hanged Man presiding). Do not ship a phone game that is half black on its ending screen — the last thing a player sees.

### M9 — Shop RNG still dominates difficulty (partial fix, carried)

- **Evidence.** Naive shop median **10** vs smart shop median **21** (greedy 7 s/word) — same speed, same words, only the shopping policy differs. The Curse warning, reroll and sell are all real now, but the first shop is still a 3-card lottery from 10 jokers, and a Rare offered after your 5 slots fill can never be taken.
- **Fix.** Weight the first shop toward a useful joker, or let a full-slot player swap a joker for an offered one (sell + buy in one visit). The warning fixes the trap; the lottery still decides the run.

---

## MINOR FINDINGS

| # | Finding | Evidence |
|---|---|---|
| n1 | **6 failed asset fetches on every page load** | The loader probes `boss-mute-eyes`, `boss-thief-eyes`, `boss-editor-eyes`, `boss-forgotten-eyes`, `hanged-man-eyes`, `keeper-eyes` `.webp.b64` on every boot — none exist (only `boss-repeater-eyes` does). Graceful fallback, zero console errors, but 6 `ERR_FILE_NOT_FOUND` per load and only the Repeater actually has a real cut-eye layer |
| n2 | **Palette: blue/brown/light-red still undocumented** (m4 partial) | #9FB4FF (Uncommon), #FF9A9A (Rare/warnings), #3A2E22 (Hanged Man strokes) appear in `index.html`/`render.js`; MECHANICS §13's exceptions list only gold and vine-green |
| n3 | **Gallery tab still has no filter** (m5) | WORDS tab has rarity/category selects; the 33-card GALLERY tab has no boss/merchant/encounter filter |
| n4 | **Crossfade gain still not metered** (m6) | Track switching observed live and correct (M6 fixed); the gain ramp itself was not captured on a meter — same limitation as round 1 |
| n5 | **REROLL wraps to two lines, SKIP is one** | In the shop the REROLL button reads "REROLL — 10 / COINS" over two lines while SKIP is a single line — the action row is ragged |
| n6 | **Title tagline is struck through by the pentagram arc** | At both 900 and 763 px the red pentagram diagonal passes through "Spell — or be forgotten." The text stays readable, but the arc cuts the wordmark's second line |
| n7 | **Codex "Open the GALLERY tab" line sits on the pentagram star** | The red star lines cross the note text in the empty state; readable, but text-over-art without a backing panel |
| n8 | **Game-over coins are inflated by the frozen shot-mode timer** (staging artifact, same as round 1) | `?shot=end`: 4 words played, 236 coins earned — ~42% of it is time bonus from a timer that never runs in shot mode. Not a counter bug; the dossier screenshot overstates the economy |

---

## PARENT OBSERVATIONS — VERIFIED ONE BY ONE

**(a) Plate integration — VERIFIED.** All 70 manifest entries exist on disk, decode, and match their manifest byte counts; all 16 audio tracks decode as OGG with the manifest's durations. `window.__wordrotFallbackSilhouettes` stayed **null on every staged scene** (title, arena, shop, boss, encounter, game-over, how-to, codex) — zero canvas-silhouette fallbacks. The codex gallery has **33 cards**; after the boss staging, **16 are unlocked and every one renders a real canvas portrait** (Keeper, Hanged Man, Mute, Thief, 5 merchants, 5 encounters, Bearer…). Locked cards show "?" by design.

**(b) Eye alignment — VERIFIED on full-size renders, with the M-N3 caveat.** Manifest coordinates match the FIX-ART corrections exactly (Thief 45.7/33.6, Candle Seller 37/27, Lord of Teeth 39/32, Mute 40/31, Repeater 44/26, Bone Oracle 38/24, Doll Seller 40/22, Bird Apothecary 55/30, Photo Collector 41/27, Shadow Peddler 55/20). In the shop and encounter screenshots the eyes sit on the faces. The boss banner thumbnail is ~40 px, too small to verify the Thief's holes at that size. The *size/rendering* problem (M-N3) is separate from alignment and remains.

**(c) Hanged Man visible on title + arena + game-over — VERIFIED.** Title: left plate, swaying (8.85% of the region changes between frames 1.2 s apart). Arena: lower panel on every round, "THE HANGED MAN WATCHES". Game-over: plate + "HE IS STILL SWINGING". Layered `-bg`/`-fig`/`-pent` files exist for him, the Keeper and all 5 bosses (22 layer files), and `hangedMan()` composites them with the beam anchor at (50,3).

**(d) Motion quality per LAYER-SEPARATION-NOTE — HALF-MET (M-N2).** Non-rigid warp is real and strong on encounter portraits (19.7% of the portrait changes between frames) and the Hanged Man sways; but the Keeper is frozen (0.00%), the arena background is frozen (0.00% in the corners — no parallax), and the pentagram does not visibly pulse on boss rounds (red px ±0.4%). Rigid cutout on frozen background is *not* what the title screen shows (the Hanged Man does sway against a still plate), but the standard's parallax + pulse + independent-phases requirements are not met on the two screens a player stares at longest.

**(e) Shop reroll/sell work in play; coins still pile up — VERIFIED.** Live clicks: reroll 34→24 coins with 3 fresh offers; buy 20 coins, slots 0→1; sell +8 coins, slots 1→0. Coins left at death (fresh sims): greedy 4 s/word **3,198**, 7 s/word 2,670, 10 s/word 1,624. The sink exists; the pile is unchanged.

**(f) Evolutions surface — MECHANISM YES, EFFECT NO.** Near-hints fire (toast "FIRE burns — find WATER" + recipe + result named; 724 fires in the hunting batch) and the +250 bonus is exact. But greedy runs still find **0 evolutions in 210 runs** — the brief's own bar ("must be >0 now") is not met. The hint only fires after a component is already played, and greedy play almost never plays one.

**(g) UI clarity per HUMAN-FEEDBACK-NOTE — IMPROVED, NOT DONE.**
1. *Hierarchy in one second:* better — the timer bar is now the biggest element, score/target second, tiles third. But the target ("782") is small grey type next to the big score, and on boss rounds the banner + joker chips compete with the timer for the eye.
2. *Dead space:* arena 48%→24% at 900 px; game-over/howto/codex-empty still 30–47% void (M3).
3. *Affordance:* tiles, SUBMIT/CLEAR and shop cards read as touchable; SUBMIT's disabled state is clear (dark when the word is too short); REROLL/SKIP are pinned and visible at 763 px. Ragged two-line REROLL (n5) is the one blemish.
4. *Feedback states in a still:* unmistakable now — valid word floats "+9 SET", rejected word shakes with a message, the boss banner goes red-outlined with `firing` + toast "The Thief stole a letter!", evolution gets a full overlay (verified in state tests; not captured in a screenshot this round).
5. *Style:* locked art holds; gold/green are now documented exceptions (blue/brown/light-red are not — n2).

---

## SPEC-CONFORMANCE MATRIX (MECHANICS.md → verified in play)

All 33 scripted probes pass (same set as round 1, recomputed from the updated spec), plus 16 extra probes for the fix-round features — all pass except the C3 dictionary checks, which are reported separately above.

| Area | Probes | Result |
|---|---|---|
| Scoring §4 (QUIZ base 88; CAT combo ladder 15→18→22→26→30, cap ×2) | 2 | PASS |
| Jokers §6 (all 10: King ×3, Curse 0/+8, Timekeeper +2 s, Lexicon ×2, Vowel Merchant ×1.5, Grave Digger ×1.5, Twin Tongue ×2, First Edition ×2, Hoarder +3, Rotkeeper +15% target) | 11 | PASS |
| Evolutions §7 (all 26 fire; MOON+LIGHT alt; single component fires nothing; bonus +250) | 4 | PASS |
| Bosses §8 (Mute ≤1 vowel; Thief −1 tile, floor 5; Repeater bans same-round repeat with −3 s; Forgotten <5 scores 0; cycle wraps r30=Mute) | 6 | PASS |
| Encounters §9 (all 32 choices apply; Special King at r≥10 only; curtain at r≥10) | 4 | PASS |
| Endings §3 (win at r25; endless → r26; loss on timeout) | 3 | PASS |
| Shop §5 (exactly 3 offers; one buy per visit; reroll 10 coins + fresh offers; reroll refused when broke; sell +8 exact; sell unowned refused) | 6 | PASS |
| Targets §3 (r1=40, r2=64, r3=96, r5 boss 230, r10 boss 680, r25 boss 3530) | 1 | PASS |
| Codex §10 (rarity/category/definition stored; gallery = 33; replay +25%) | 4 | PASS |
| Audio §14 (track map incl. 11+ rotation by seed; decode; mute round-trip + persistence) | 7 | PASS |
| Dictionary §0/§2 (40,056 words; all 26 evolution words playable; sorted + unique) | 3 | PASS, **except proper-noun content — C3** |

---

## EDGE-CASE CHECKLIST (MECHANICS §11 — 19/19 PASS)

| # | Case | Observed behaviour | Result |
|---|---|---|---|
| 1 | Invalid word (`SEQ`, formable but not a word) | "Not in the dictionary"; combo reset | PASS |
| 2 | Over-used letters | "Not enough letters" + tile highlight | PASS |
| 3 | Repeat word in a round | Allowed at reduced score (r1=56 → r2 lower, round 5) | PASS |
| 4 | Empty / short word | "Too short" | PASS |
| 5 | Timer hits 0 mid-input | Game over, input locked, further submits blocked | PASS |
| 6 | Thief minimum-word guarantee | Held over 500 random thief-shrunk pools | PASS |
| 7 | Editor changes a used tile | Never edits used tiles (50 seeds) | PASS |
| 8 | Buy with too few coins | Refused, no state change | PASS |
| 9 | Full joker slots | Refused, "Joker slots full" | PASS |
| 10 | localStorage unavailable/full | No crash; in-memory fallback; `failed=true` with `{storageUnavailable:true}`; toast observed live | PASS |
| 11 | Resize/orientation mid-round | State untouched | PASS |
| 12 | Rapid double submit (1 ms apart) | Safe; repeat at reduced score, no double-count | PASS |
| 13 | Same-seed determinism | Seed 42 run A == run B exactly | PASS |
| 14 | AudioContext failure | Degrades silently (`engine.ok === false`, no throw) | PASS |
| 15 | Missing music file | `loadTrack('no-such-track')` → null, ambient fallback, no error | PASS |
| 16 | Repeater round with zero unplayed formable words | Relent redraw fires in a constructed exhaustion (pool redraws, toast) | PASS |
| 17 | Reroll broke / sell unowned | Both refused, no state change | PASS |
| + | `Codex(null)` shot-mode does NOT set `failed` | By design (shot mode must not show the notice) | PASS |
| + | `Codex(null, {storageUnavailable:true})` sets `failed` | The m1 fix, verified at the constructor | PASS |

---

## AUDIO CHECKLIST

| Check | Result |
|---|---|
| Track scheduler maps screens correctly (`trackFor`, live in browser) | PASS — title `ashes-of-the-dictionary`, game-over `ashes-of-the-dictionary-variation`, how-to `phantom-carousel-v2`, encounter `the-jesters-lament`, shop rotates `grand-guignol-waltz`/`the-jokers-vault`, codex rotates `phantom-carousel`/`discovery-collection`, arena rotation by round incl. seeded 11+ rotation |
| Decode 2 base64 tracks in the live browser (after a real click) | PASS — `ashes-of-the-dictionary` 173 s, `the-relentless-cadence` 149 s, matching the manifest |
| AudioContext after real user gesture (CDP click on BEGIN) | PASS — `suspended` → `running`; engine `unlock()` true |
| Mute toggle flips persisted settings (UI button, plain page) | PASS — `SOUND: ON` → click → `SOUND: OFF` + `localStorage wordrot.settings.v1 = {"muted":true,"musicVol":0.5,"sfxVol":0.6}` → survives reload → click → `SOUND: ON` |
| SFX smoke test (10 names) | PASS — all play without throwing |
| Missing track fallback | PASS — `loadTrack('no-such-track')` → null, no error |
| Rapid screen-change track race (M6) | **PASS — FIXED.** Two rapid sequences both end on the newest track |
| Rounds 11+ track assignment vs docs (M7) | **PASS — FIXED.** Rotation `the-last-dictionary-fast` ↔ `midnight-parade` by seed; docs match |
| Crossfade gain automation | PARTIAL — switching observed live and correct; gain ramp not captured on a meter (n4) |

---

## SCREENSHOT / UI CHECKLIST (all 6 `?shot=` scenes + interactive flow, 500×900 and 500×763)

| Screen | Console errors | Overflow / scroll | Readability | Notes |
|---|---|---|---|---|
| Title | 0 | None at 900 or 763 | Good | Keeper + Hanged Man both visible, swaying; 3 buttons fit at 763. Pentagram arc cuts the tagline's second line (n6). 24 px empty at both heights |
| Arena (r12) | 0 | None | Good | Timer bar biggest, score/target clear, tiles legible, Hanged Man panel + discovered ticker present. Played words NAZIR/ZAIRE/RAZER — proper nouns on display (C3). 24% empty at 900, 10% at 763 |
| Shop | 0 | None at 900 or 763 | Good | Candle Seller portrait anchored left, flavour line, 3 cards with tier + price + Curse warning, REROLL + SKIP visible at 763. Eyes on the face (M5 alignment fixed). 20% empty at 900 |
| Boss (r10 Thief) | 0 | None | Good | Banner red-outlines + `firing` when the rule triggers (observed live), pool shrunk to 6 tiles, 5 jokers owned, target 782 = 680 × 1.15 Rotkeeper (correct). Discovered chips include VUITTON/OUIJA (C3). 27% empty at 900 |
| Encounter (Eye Tailor) | 0 | None | Good | Full plate, lore + two choices with effects named. Overlay eyes are giant red discs (M-N3). 31% empty at 900 |
| Game over | 0 | None | Good | "THE ROT WINS", stats reconcile, Hanged Man plate present. **46% empty at 900, 36% at 763** (M3). Coins inflated by frozen-timer time bonus (n8, staging artifact) |
| How to play | 0 | None | Good | Complete, incl. reroll/sell/evolution +250. 30% empty at 900 |
| Codex (empty) | 0 | None | Good | Pentagram now big and clearly visible. "FACES YOU HAVE MET" strip; note text overlaps the star lines (n7). 47% empty at 900 |
| Codex gallery (16 unlocked) | 0 | Scrolls (3,312 px) | Good | 33 cards; unlocked ones all render real portraits; locked show "?" by design. No gallery filter (n3) |
| Interactive flow (BEGIN → type → SUBMIT → shop) | 0 | None | Good | Tile clicks + keyboard typing both work; SET scores +9, coins +1; shop buy/sell/reroll all work by real click |

### The designer's-eye pass (as Wildan would see it)

- **Alignment & grid.** The shop is fixed — portrait left, text right, cards on the grid. The arena stat rows are clean. The one crooked thing left: the REROLL button wraps to two lines while SKIP sits on one — the action row is ragged (n5).
- **Spacing & rhythm.** The arena and shop are no longer cramped (M8 fixed) and no longer half-void (arena 48%→24%). But the game-over, codex-empty and how-to screens are still a dense top third over a black void — same game, opposite spacing failures on adjacent screens, exactly as round 1.
- **Typography.** One clear primary per screen; the timer is finally the biggest thing in the arena. The target is still small grey type next to the big score — readable in one second, but the *target* is the number that decides the run and it whispers. The tagline is struck through by the pentagram arc (n6).
- **Composition.** On the title the eye lands on the Keeper and the Hanged Man now — both present, both moving (one of them). On the arena the eye lands on the tiles, then on the Hanged Man panel — good. On game-over the eye lands on the stats and falls off into 46% black.
- **Color discipline.** Bone/red/cobalt on black holds; gold Mythic and green vines are now documented exceptions. The undocumented light-blue Uncommon and light-red Rare are the remaining drift (n2). No generic-AI purple anywhere.
- **Texture & style.** Halftone/grain is consistent across plates and UI; no flat vector element breaks the engraved look. The plates and the UI frames speak one language.
- **Affordance & states.** SUBMIT greys out correctly when the word is too short; the mute button reads clearly; joker cards look pressable; SKIP is visible at 763 px now. Feedback states are unmistakable in stills: valid word floats its points, rejected word shakes with a message, boss rule firing red-outlines the banner + toasts, evolution gets a full overlay.
- **Motion.** The Hanged Man sways; encounter portraits warp hard; the Keeper does not move at all and the arena background does not move at all (M-N2). The eyes are wired to follow the cursor but you cannot see it in a still — the warp moves more pixels than the gaze does.

---

## FUN INDICATORS, QUANTIFIED

- **Difficulty curve (target attainment, greedy 4 s/word):** r5 30/30 → r10 29/30 → r15 25/30 → r20 21/30 → win 13/30. The curve is fair for a fast player now; for a 10 s/word player it is r5 29/30 → r10 27/30 → r15 17/30 → r20 6/30 → win 0/30. The cliff moved from r10 to r15 for slow players, and the wall is gone — but slow play is still capped by the clock, not by skill.
- **Rounds-to-first-loss:** greedy 4 s/word median 24 (losses cluster at r15–r25); random-valid-words median 13; evolution-hunting median 9. A random player lasts ~13 rounds; a good fast player ~24.
- **Estimated session length:** a 4 s/word greedy run averages ~50 s/round (words + shop) → a median 24-round run ≈ **20 minutes**; a win (25 rounds) ≈ **20–25 minutes**. A good length for the format.
- **Distinct winning strategies observed:** **1** — greedy-longest (13/30 wins at 4 s/word; 6/30 at 7 s/word). Fast-first-word won 0/30, random 0/30, evolution-focused 0/30 (it won 4/30 in round 1; the hunting bot here is harsher and the cleaner dictionary pays it less). A game only one strategy can win is a balance finding — and the one strategy is "think fast and pick the longest word", which is the least interesting one.
- **What is fun right now:** the combo ladder, the King/Lexicon high rolls, boss rounds that change the rules and *show* it (banner flash + action pose + toast), the codex filling up, a shop that finally lets you reroll and sell. **What is not:** being told LONDON is a word (C3), never seeing an evolution in 210 runs (M2), watching coins pile to 3,198 with nothing to buy (M1), and the shop lottery deciding your run (M9).

---

## WEIGHTED RUBRIC

| Line | Weight | Score | Basis |
|---|---|---|---|
| **Function** (conformance + stability) | 40% | **70/100** | 33/33 probes, 19/19 edge cases, 2,500-op fuzz clean, 0 console errors, 60 FPS, audio race fixed — but C3 (dictionary integrity) is a functional defect in the game's core system |
| **Visual** (vision pass + style lock) | 20% | **72/100** | Hanged Man visible everywhere, eyes aligned, plates on every NPC, dead space halved on the arena — but red-disc eyes, 30–47% voids on four screens, frozen Keeper, tagline struck by the pentagram |
| **Balance** (economy, boss spikes, strategy variety) | 20% | **55/100** | Round-10 wall gone (oracle 0/30), wins possible, fair curve for fast players — but evolutions invisible, coins pile up, shop RNG dominates, slow play unwinnable, only 1 winning strategy |
| **Performance** | 10% | **95/100** | 60.2 FPS, 1,027 ms load, 12.1 MB heap, 0 console errors |
| **Fun indicators** | 10% | **60/100** | 20–25 min sessions, fair curve, boss variety that shows — but proper-noun words undercut trust and the headline evolution system never appears |
| **TOTAL** | | **69/100** | **Weakest line: Balance (55/100).** The submit gate is independent of the total: **no Critical findings is the gate, and there is one (C3).** |

---

## METHOD NOTES & LIMITATIONS (read before disputing a number)

1. **HTTP was not tested.** This Chrome build blocks `127.0.0.1` under Local Network Access checks, so the game was exercised over `file://` with `--allow-file-access-from-files` (the WebGL policy switches `--hatch-webgl-allowed-domains-file` + `--hatch-webgl-allowed-domains-sha256` were required to start this Chromium at all). If anything behaves differently over HTTP (asset loading, `fetch` of `words.txt`), that is untested by this judge.
2. **Viewport rendered 500×900 and 500×763** (the kit's 480×900 was not honoured by the window size; all pixel measurements are at 500 px width).
3. **A `/tmp` wipe mid-session destroyed the first batch of raw sim scripts, browser drivers and screenshots.** The numbers in this report were preserved in the judge transcript and the browser probes were re-run afterwards from a persistent working dir; the Sim 2 batch scripts themselves are lost, but their outputs are quoted exactly as recorded. The re-run browser probes (layout, failed URLs, audio, gallery, motion, gaze, flash, sell) were executed fresh after the wipe.
4. **Sim 2's "zeroLegal" counter (8 in the greedy 4 s batch) was a harness artifact**, not a game dead state: the bot never plays repeat words, so it counted "no *unplayed* word left" on rounds where repeats at ×0.5 are legal. The dedicated C2 hunt (60 runs + constructed exhaustion) found **0 true dead states**; the 8 is superseded and should not be quoted.
5. **Sim 2 D ("fast") and F ("evolution-focused") use harsher bots than round 1's** (shortest-word-first; longest-component-first), so their medians are not directly comparable across rounds. The greedy batches use the same policy as round 1 and are comparable.
6. **Dictionary pollution is reported from observed examples and probe rates** (61 cities, 289 names, 44 brands, 46 gods/biblical, 200-word random sample). The ~15% sample figure is an inspection estimate, not a precise pollution percentage — do not quote a precise one from this report. The probe *rates* (89–99%) are exact for the probed lists.
7. **Crossfade gain was code-verified, not metered** (n4). **Input latency was not re-measured reliably this round** (the synthetic probe included its own 50 ms sleep); round 1 measured 3–43 ms and tile clicks responded immediately in every interactive probe here.
8. **Gaze tracking was verified in code, not in stills**: the wiring exists and the math caps iris travel at ~6 px on screen; the warp moves more pixels than that per frame, so no still-based measurement could isolate it. The report's claim is that it is *not visible* in screenshots, not that it does not run.
9. **Blind judging.** Expectations were derived from `docs/MECHANICS.md` and the roster/story files; verdicts come from observed play (DOM state, screenshots, audio logs, module outputs), not from the builder's claims. Scripted probes were computed from the spec at judge time.

---

## FIX LIST (in priority order, for the build loop)

1. **C3** — Filter `words.txt` against a proper-noun-free list; verify with city/name/brand/god probes (bar: ~0%, not ~90%); re-run the oracle + sims after filtering (the curve will feel harder — re-tune with the oracle guarantee's headroom).
2. **M2** — Surface evolutions *before* the component is played (arena whisper line / double-value evolved words). Bar: greedy runs find >0 evolutions.
3. **M-N1** — Give slow play a chance: time economy that rewards long words, or a longer base timer later. Bar: greedy 10 s/word wins >0/30.
4. **M-N2** — Turn the warp on for the Keeper and the arena backdrop; make the pentagram pulse visible. Bar: background corners change >0% between frames; Keeper region changes.
5. **M-N3** — Shrink the overlay eyes to the plate's eye size and mute the iris; make the gaze travel visible in a still. Bar: a two-frame dossier still (cursor left vs right) shows the pupils moved.
6. **M1** — Add a recurring coin sink (scaling reroll, consumables, 6th slot). Bar: average coins left at death <1,000.
7. **M3** — Fill the game-over/howto/codex-empty voids (centre the column or add a lower panel). Bar: <15% empty at 900 px on every screen.
8. **M9** — Weight the first shop or allow swap-at-full-slots. Bar: naive-vs-smart shop gap <5 rounds of median life.
9. **n1/n2/n3/n5/n6/n7** — Remove the 6 missing eye-layer probes (or ship the layers); document the blue/brown/light-red palette uses; add a gallery filter; fix the REROLL wrap; move the tagline off the pentagram arc; back the codex note with a panel.

Re-run the simulator-judge after fix 1 at minimum; the gate is **zero Critical findings**, not a rubric score.

---

*Judge working files (scripts, raw logs, screenshots, crops): `~/workspace/goals/wordrot-word-game-bounty-entry/hidden_files/judge2/` — persistent. Simulation harnesses ran against the real game modules in `~/workspace/makefun/wordrot-repo/game/src/` with `game/data/words.txt` loaded from disk; browser probes ran over `file://` in headless Chromium 157.0.8103.81.*
