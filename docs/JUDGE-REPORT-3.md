# JUDGE REPORT 3 — WORDROT: The Last Dictionary

**Date:** 2026-12-03 (round 3, after fix round 2) · **Judge:** simulator-judge (fresh, independent; acting as Wildan's stand-in)
**Bounty:** make.fun "Build a Word Game People Want to Play" ($100, 10 places) · **Repo:** `https://github.com/wildanhabibie/wordrot`
**Deadline:** 7 Dec 2026 03:00 WIB · **Round-1 judging:** 4 Dec 2026 10:46 WIB
**Method:** headless Node simulation against the real game modules (270+ full runs, seeds 1–30 and 1–60), fresh dictionary probes against live `words.txt`, scripted spec-conformance probes recomputed from the updated spec (97 checks), a 3,000-operation fuzzer, headless-Chrome rendering of all 6 `?shot=` scenes at 500×900 and 500×763 + interactive click-throughs (real CDP clicks, keyboard play, shop, mute, gallery, boss flash), live audio-engine probes, pixel-diff motion measurement, and a visual pass over the screenshots as Wildan would look at them. **Browser work ran over `file://` with `--allow-file-access-from-files`** — this Chrome blocks `127.0.0.1` (`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`); HTTP behaviour is untested by this judge too. Headless rAF is throttled, so in-browser timer seconds run slower than wall-clock seconds; that is a harness artifact, not a game bug.
**Role:** TEST ONLY. No game code was edited; no push was made.

## VERDICT — SUBMIT-BLOCKING: YES

**One Critical finding blocks submission: C4 — live play softlocks after clearing any round.** The state machine clears the round and opens the shop, but nothing ever renders the shop, and input goes dead. A real player cannot get past round 1 when they win it. Everything else in this report is fixable polish by comparison — but this one means the playable game ends at the first cleared round, and the fix-round-2 work was verified almost entirely through staged `?shot=` screens that bypass the broken transition. **Do not submit until C4 is fixed and a live round-clear is re-played end to end.**

Round 2 total was 69/100 with one Critical (C3). Round 3 is **64/100** — lower, despite twelve round-2 findings now fixed, because the newly found Critical is worse than the one it replaced: C3 let wrong words in; C4 stops the game.

---

## 1. RE-VERIFICATION TABLE — ROUND-2 FINDINGS

| ID | Round-2 finding | Round-3 verdict | Fresh evidence |
|---|---|---|---|
| **C3** | Dictionary accepts proper nouns (cities 89%, names 99%, brands 84%, gods 98%) | **FIXED** | Fresh probe sets of my own (~350 words, not copied from round 2): cities 1/58, first names 2/56, brands 10/55 + 12/42, gods/biblical 6/76, countries 1/85, surnames 30/100, months/days 3/19 — **every remaining hit is a defensible dictionary homograph** (PHOENIX the bird, MASON the worker, PUMA the animal, VANS plural of van, ARES plural of "are", MARCH the verb, MAY the modal, SMITH/BROWN/MILLER/KING as common words). SAMSUNG, TOYOTA, GOOGLE, NIKE, LEGO, DISNEY, NETFLIX, GARCIA, NGUYEN, KIM all absent. **0% unambiguous proper-noun leaks.** Random 200-word seeded sample: no proper noun found. Round-1/2 pollution: 1/63 (PSST — a valid Scrabble interjection, not a proper noun). Common words kept 93/94 (the one "miss" was my own test bug). **All 26 evolution component+result words present (68/68) and all 26 recipes fire in live play via forced pools (26/26), including the MOON+LIGHT alternate trigger.** |
| **M1** | Coins pile up with nothing to buy | **FIXED (with caveat)** | A sink-bot (buys consumables + 6th slot when affordable) ends runs with **619 coins left** (bar <1,000 met); 1,488 consumables bought, 6th slot bought in 24/30 runs. Caveat: a joker-only smart bot still ends with ~4,441 useless coins — the pile is now a player choice with visible alternatives in every shop, not a dead end. |
| **M2** | Evolutions invisible to score-maximising play | **FIXED** | Greedy runs now find 8 evolutions per 30-run batch (was 0 in 210 runs); an evolution-focused bot finds **60 in 30 runs (2.00/run)** and wins 29/30 — evolution hunting is now a genuine winning strategy. Whisper hints fire in ~40% of rounds before components are played (854/2,113 word-steps); the whisper line was verified live through the module (empty pool → correctly empty). Staging note: the `?shot=play` dossier frame shows an empty whisper because the autopilot already played ICE — see minor m-N2. |
| **M3** | 30–47% empty space on four screens | **PARTIAL** | Game-over 46%→**4%**, encounter 31%→**3.4%**, codex-empty 47%→**6.3%** at 900 px — fixed. But **arena 22.6% and boss 25.9% at 900 px still exceed the <15% bar** (at 763 px they pass: 8.7% / 12.6%). The lower area holds canvas art (Hanged Man panel + faint pentagram), so it is not literal black — but by the DOM measure the bar is still missed. |
| **M9** | Shop RNG decides the run | **FIXED on the bar, win gap noted** | Naive-vs-smart **median gap now 0 rounds** (25 vs 25; bar <5 met). First-shop weighting verified live: **no Curse in 30/30 first shops, strong opener in 30/30**. Win gap remains (22 vs 27 wins at 7 s/word) — shopping still matters, which is fine. |
| **m5 → n3** | Gallery tab has no filter | **FIXED** | GALLERY tab now has an "All faces | Bosses | Merchants | Encounters" select; 33 cards; 16 unlocked cards render real portraits (verified live, fallbacks null). |
| **M-N1** | 10 s/word play unwinnable (0/30) | **FIXED** | 10 s/word now wins **18/30** (bar >0 met); long-word floor verified: 80/80 non-boss pools offer ≥3 words of 6+ letters. |
| **M-N2** | Frozen Keeper, static background, no pentagram pulse | **FIXED on title, faint elsewhere** | Title: Keeper region 0.00%→**10.32%** changed between frames, Hanged Man 27.95%, corners 15.75–31.96% — the title is alive now. Boss/arena meet the letter of the bar (all corners >0%: boss 0.43–2.58%, play 0.32–0.49%) but the drift is faint. Arena Hanged Man plate sways **2.12% over 6 s** (present, subtle). Pentagram pulse is **not visible as a red-pixel change** (5,418→5,373→5,352, −1.2% monotonic over 2.4 s — within noise). |
| **M-N3** | Red-disc googly eyes | **FIXED** | Eyes are now plate-sized bone-white discs with small dark-red irises (`#7A1E1E`). Gaze travel measured on a still, far-left vs far-right cursor: iris/pupil shift **L +6.0 px, R +4.0 px** (design travel ~6.4 px); sclera shift L +1.9 px, R +0.5 px (design ≤1.5 px). Matches the design math. |
| **n1** | Failed eye-layer fetches | **FIXED** | **0 failed requests on all 6 shots.** Dictionary loads in-browser (36,248 words; `LONDON` absent, `ZEBRA` present). |
| **n2** | Palette exceptions undocumented | **FIXED** | Light-blue `#9FB4FF`, light-red `#FF9A9A`, brown `#3A2E22` are now all documented in MECHANICS §13 with their restricted uses, and the code's uses match the docs. |
| **n3** | (see m5 above) | **FIXED** | See m5 row. |
| **n5** | REROLL wraps to two lines | **FIXED** | One line, height 47 px, scrollH 43. |
| **n6** | Tagline struck through by pentagram arc | **FIXED (visually)** | Title screenshot: the tagline sits on a dark backing panel; the pentagram arc runs behind the panel, not through the text. (The DOM probe found no ancestor background — the panel is a sibling/pseudo-element — so this is a visual, not a DOM, verification.) |
| **n7** | Codex note unbacked | **FIXED (visually)** | Codex screenshot: "Open the GALLERY tab to see all 33 faces." sits inside a bordered dark bar. Same probe limitation as n6. |
| **M8** | Shop fits 763 px (round-2 fix) | **REGRESSED — see new finding M-N4** | Shop, how-to, end (763 px) and encounter (763 px) now scroll; round 2 had scrollHeight == viewport on all six staged scenes. Shop is the severe case. |

Carried, unmetered: **n4/m6 crossfade** — the track map and the rapid screen-change race were verified live (newest track always wins), but the actual gain-ramp crossfade was not metered; code-level verification only.

---

## 2. NEW FINDINGS (severity-ranked)

### C4 — CRITICAL: live play softlocks after clearing any round (arena → shop transition missing)

**What happens.** Start a run, spell a clearing word, and the game dies in plain sight. Clean repro (fresh page, real tile clicks + SUBMIT, no `?shot=` staging):

- Pool `SETQJISDN`, played `JESTS` → score **75 ≥ target 40**, coins **32** (= word coins + round-clear time bonus `floor(73/3)` = 24 — proof the state machine ran `clearRound()` and entered phase `shop`).
- The screen **stays on the stale arena**: no "THE SHOP" text, the old tiles still shown, the timer **frozen at 73 s**, and 19 further typed words do nothing (WORDS PLAYED still only JESTS). Clicking a tile does nothing — the current word stays "—".
- Only CODEX and SOUND still respond. CODEX opens; BACK from it lands on the **title screen — the run is abandoned**.

**Root cause (read-only inspection).** `state.submitWord` → `clearRound()` → `openShop()` sets phase `shop`, but **no code path renders the shop after a live round clear**. `input.submit()` → `ui.afterSubmit()` / `refreshArenaHud()` never check the phase; `floatScore()` does not transition; the main loop only handles the game-over transition. `renderShop` is called only from within-shop handlers (buy/swap/sell/reroll/consumable/banish/slot) and from the BACK handler. The same gap strands everything downstream: the shop, the encounter, and the next arena are all unreachable in live play. (Losing on timeout still reaches game over — the loop handles that path — and the win path at round 25 goes through `endRun`, which the loop also handles.)

**Why three judge rounds missed it.** Every round's shop tests ran through `?shot=shop` staging, which calls `renderShop` directly and bypasses the transition; the interactive flows never cleared a round live (round 2 played SET for +9, below the 40 target). Git history shows `renderShop` was never called from the submit path — the bug has been present since the original UI build (`e6fa922`). The staged screenshots in the dossier all look fine; a human playing the game hits a dead arena after their first cleared round.

**Fix (one transition).** After `clearRound()`/phase-`shop` is reached from a live submit, call `ui.renderShop(state)` + `audio.playScreen('shop', …)` — the same pair the BACK handler already uses. Then re-play a live round clear end to end before any submit.

### M-N4 — MAJOR: shop scrolls and the sticky action bar occludes the supplies row (M8 regression)

At 900 px the shop document is 1,052 px tall (scrolls); the 6th-slot BUY 100 sits at y 929–962, **below the fold**. Worse, the sticky REROLL/SKIP bar (y 845–892) **covers the bottom ~15 px of every supplies BUY button** at first paint — only the top ~18 px remains clickable. At 763 px it is worse: the screenshot shows "POOL REDRAW" half-hidden behind "REROLL — 10 COINS", "+10 SECONDS" cut, the supplies descriptions unreadable, and the 6th slot nowhere in sight. Everything is reachable by scrolling (after scrolling to the bottom all buttons are visible and the bar never permanently occludes the slot), but at first paint the shop's money section is half-covered — on a phone-height screen it reads as broken. How-to scrolls at both heights (docH 1,041), end scrolls at 763 px (docH 818), encounter scrolls at 763 px (docH 846). Round 2 had all six staged scenes fitting the viewport. Fix: give the shop scroll container bottom padding equal to the sticky bar's height, or put the bar in-flow at the end of the content.

### M-N5 — MAJOR (balance, not blocking): difficulty collapsed for fast play

Greedy 4 s/word now wins **30/30** (round 2: 13/30; fix agent claimed 27/30). 7 s/word wins 27/30 (was 6/30); 10 s/word 18/30 (was 0/30). A dedicated 60-run dead-state hunt: **56 wins, 4 timeouts, 0 stuck**. The `ensureMinScore` guarantee + retuned targets removed the round-10 wall entirely — good — but overshot: a bot that plays the best word every 4 seconds now effectively cannot lose. Two honest hedges: (1) the bot is superhuman (true-score ranking of every formable word, instant choice, perfect combo holding) — a human at 7–10 s/word with merely good words will lose far more often; (2) fast/random bots still win 0/30, so the game is not trivially winnable by mashing. But the direction is unambiguous and the swing is large. **Retune discussion for Wildan:** raise mid/late targets or shorten the timer a little before submission, or accept a gentle curve for humans. Not submit-blocking on its own.

### m-N1 — MINOR: "Codex: 0 words collected" never updates inside a round

The arena lower panel's codex count is rendered once in `renderArena` (`ui.js:553`) and never refreshed. After playing JESTS the panel still reads "Codex: 0 words collected" while JESTS sits under "DISCOVERED IN THIS RUN". (The persistent codex itself works — a later session scored JESTS at 75 = 60 × 1.25 replay bonus — only the label is stale; it corrects itself next round.) Refresh the count in `afterSubmit`/`refreshArenaHud`.

### m-N2 — MINOR: the staged `?shot=play` frame shows an empty whisper line

The autopilot already played ICE, so the whisper has nothing left to say and the line is blank. A make.fun judge looking at that still will not see the evolution mechanic — the headline system is invisible in the dossier's one gameplay frame. Stage a pool where the whisper is non-empty (or make the autopilot avoid playing components).

### m-N3 — MINOR (carried): the target is still small grey type next to the big score

"SCORE 209 / TARGET 744" — the target is the number that decides the run and it still whispers. Unchanged from round 2.

### m-N4 — MINOR: the title hero plate duplicates the menu labels

Small BEGIN / CODEX / HOW TO PLAY text is baked inside the Keeper plate, and the real buttons sit directly below it. Reads as a double menu at a glance.

---

## 3. FRESH NUMBERS

### Simulations (Node, real game modules, seeds 1–30; timer modelled: each word costs sec/word of `timeLeft`, Rotkeeper drain 0.8×, long-word time bonus inside `submitWord`)

| Batch | Bot | Median rounds | Mean | Wins | Evolutions | Coins left |
|---|---|---|---|---|---|---|
| A | greedy 4 s, smart shop | 25 | 25.0 | **30/30** | 8 | 4,441 |
| A2 | greedy 4 s, smart, **no reroll** | 25 | 25.0 | **30/30** | 8 | 4,622 |
| B | greedy 7 s, smart shop | 25 | 24.9 | 27/30 | 8 | 4,334 |
| C | greedy 10 s, smart shop | 25 | 24.1 | 18/30 | 8 | 3,962 |
| D | fast (shortest word) 2.5 s | 20 | 20.5 | 0/30 | 2 | 2,416 |
| E | random 6 s | 21 | 20.5 | 0/30 | 1 | 2,552 |
| F2 | **evolution-focused 6 s (fixed harness)** | 25 | 25.0 | **29/30** | **60 (2.00/run)** | — |
| G | greedy 7 s, **naive shop** | 25 | 24.2 | 22/30 | 10 | 4,280 |
| H | greedy 4 s, **sink shop** (consumables + 6th slot) | 25 | 25.0 | 30/30 | 8 | **619** |
| I | greedy 10 s, sink shop | 25 | 24.0 | 25/30 | 8 | **549** |

(Batch F in the first run was invalid — a harness bug, `recipeRole` returns `null` not `'none'` — and is not quoted. Batch J duplicated H exactly — ignored. The 30/30 at 4 s does **not** depend on reroll-fishing: A2 wins 30/30 with zero rerolls.)

**Distinct winning strategies now 2** (greedy-longest, evolution-hunting) vs 1 in round 2.

### Conformance / stability

- `node tests/logic-test.mjs`: **140 passed, 0 failed**.
- Spec-conformance matrix recomputed from the spec: **97 passed, 0 failed** (scoring incl. JAZZ 116, QUIZ 88, combo ladder CAT 15/18/22/26/30/33/37, repeat ×0.75; targets; all 10 jokers on fresh words; all 5 bosses + cycle r30=Mute/r35=Thief; Mute live ≤1 vowel; Thief steals a tile; Forgotten 4-letter scores 0; Editor never edits used tiles, 30 seeds; all 32 encounter choices have an effect; special King only at r≥10; win at r25; endless r26; loss on timeout; shop rules — exactly 3 offers, one buy/visit, reroll 10, sell +8, 6th slot 100 once, all 4 consumables once/visit, swap at full slots + cancel keeps hand/coins; first-shop weighting 30/30; live shops 1–2 never offer Curse, 30 seeds; codex rarity/category/replay +25%; audio track map; **C1 oracle round-10: 0/30 impossible**; determinism seed 77; edge cases §11 incl. banished letter absent next pool, storage-null no crash).
- **Fuzz: 3,000 ops, 25 seeds, 0 errors, 0 invariant violations.**
- **Dead-state hunt: 60 greedy runs — 56 wins, 4 timeouts, 0 stuck, 0 other.**
- **0 console exceptions** across all six staged scenes; **0 failed requests** on all six shots.
- Audio (live browser): decode works (title track 173 s, boss track 149 s), missing track returns null, rapid screen-change race ends on the newest track (arena 12 → `midnight-parade`; arena 16 seed 2 → `the-last-dictionary-fast`), **10/10 SFX**, mute toggles and **persists across reload** (`wordrot.settings.v1`).
- Boss action-pose flash verified live: Thief steal → action pose shows (opacity 0.957 mid-fade), banner firing, toast "The Thief stole a letter!", score 195.
- Performance: arena **60.2 FPS** (5 s), load domContentLoaded/load **153 ms** (file://), JS heap **35.6 MB** after load and after arena (round 2 measured 12.1 MB in a different context — do not overclaim a regression).
- Non-English scan of `game/src/*.js` + `game/index.html`: **0 non-English strings** (only false positives: `main.js`, "main track").
- Title/keeper gaze: pointermove delivery verified; see M-N3 row.

### Layout (500 px wide, `?shot=` scenes)

| Scene | 900 px empty | 763 px empty | Notes |
|---|---|---|---|
| start | 2.7% | 3.1% | fits |
| play | 22.6% | 8.7% | lower panel is canvas art |
| **shop** | **scrolls (docH 1,052)** | **scrolls** | **sticky bar occludes supplies; BUY 100 below fold — M-N4** |
| end | 4% | scrolls (docH 818) | |
| boss | 25.9% | 12.6% | lower panel is canvas art |
| encounter | 3.4% | scrolls (docH 846) | |
| howto | scrolls (docH 1,041) | scrolls | third panel cut off at bottom |
| codex-empty | 6.3% | 4.4% | fits |

---

## 4. DESIGNER'S-EYE PASS (§H), SCREEN BY SCREEN

- **Title.** Keeper plate + Hanged Man plate both read; the Keeper now visibly moves and his eyes follow the cursor; the tagline is backed and legible. The hero plate's baked-in BEGIN/CODEX/HOW TO PLAY labels duplicate the real buttons below (m-N4). The pentagram behind the title is present but faint.
- **Arena (r12).** Timer bar is the biggest element, tiles legible, joker chips clear, played words real (ICE / BIENNIAL / INCLINE — no proper nouns on display). The target is still small grey type (m-N3). The lower panel fills the space with the Hanged Man + discovered-words ticker, but the codex count inside it is stale (m-N1). The whisper line is blank in the staged frame (m-N2).
- **Boss (Thief, r10).** Banner + joker chips + steal toast + action-pose flash all fire and read. Discovered words on display (BOXERS / ARSENALS / ANALYSES / ASSAYER / ADJOINS / SALT / LOOSES / TOOTLES) — all real words. The pentagram pulse is not visible to the eye.
- **Shop.** Merchant portrait (Candle Seller) anchored left with a flavour line; three joker cards with tier + price; Curse warning present. **But the supplies row is half-covered by the sticky action bar at first paint, and the 6th slot is below the fold** — on a phone-height screen the shop looks broken until you scroll (M-N4).
- **Encounter (Eye Tailor).** Full plate, lore, two choices with effects, lower panel — the best-looking screen in the set. Fits at 900 px; scrolls at 763 px.
- **Game over.** Stats + RUN HISTORY + WORDS OF THIS RUN (JESTS / SUN / SEQUIN / REMOUNT / EATERIES; best word EATERIES +384) — dense, legible, 4% empty at 900 px. Scrolls at 763 px.
- **How-to.** Rules + Keeper's Advice + a third panel ("ONE EVOLUTION, WORKED") cut off at the bottom at both heights — the one screen that most needs to fit, doesn't.
- **Codex.** Big clear pentagram, collection panel, "?" faces strip, backed note bar. Gallery filter works; 16 unlocked faces render real portraits.

---

## 5. WEIGHTED RUBRIC

| Line | Weight | Score | Basis |
|---|---|---|---|
| **Function** (conformance + stability) | 40% | **55/100** | 97/97 conformance, 140/140 logic, 3,000-op fuzz clean, 0 console errors, audio all live-verified, C3 fixed — but **C4: the game cannot be played past round 1 when you win it**. One fatal break in the core loop outweighs the clean matrix. |
| **Visual** (vision pass + style lock) | 20% | **78/100** | Eyes fixed, Keeper moves, tagline/codex backed, voids halved on three screens — but shop overlap at first paint, arena/boss still >15% DOM-empty at 900 px, pentagram faint, target still small grey type. |
| **Balance** (economy, boss spikes, strategy variety) | 20% | **60/100** | Evolutions now real (2 winning strategies), shop lottery fixed, slow play winnable, coins sink works — but difficulty collapsed for fast play (30/30 at 4 s) and the naive-vs-smart win gap remains. |
| **Performance** | 10% | **95/100** | 60.2 FPS, 153 ms load, 35.6 MB heap, 0 console errors. |
| **Fun indicators** | 10% | **50/100** | The systems are more fun on paper than in round 2 (evolutions appear, bosses show, shop spends) — but a real player never reaches them past round 1, so the playable fun is zero until C4 is fixed. |
| **TOTAL** | | **64/100** | **Weakest line: Fun (50/100), dragged down by Function (55/100).** The submit gate is independent of the total: **zero Critical findings is the gate, and there is one (C4).** |

---

## 6. WHAT TO FIX BEFORE SUBMITTING (in order)

1. **C4 — wire the arena→shop transition.** After a live round clear reaches phase `shop`, render the shop (and play the shop track). Then play a full live run end to end — BEGIN → clear round 1 → buy → skip → round 2 — with no `?shot=` staging. This is the only submit-blocking item.
2. **M-N4 — unstick the shop.** Bottom padding on the shop scroll container equal to the sticky bar height (or in-flow bar), and make the shop fit 900 px without scrolling; same treatment for how-to / end / encounter at 763 px.
3. **M-N5 — retune the curve** (Wildan's call): the 4 s/word win rate went 13/30 → 30/30. Raise mid/late targets or trim the timer slightly — or accept a gentle curve for humans and note it.
4. **m-N1** — refresh the codex count after each submit. **m-N2** — stage the `?shot=play` frame with a non-empty whisper. **m-N3** — make the target as big as the score. **m-N4** — remove the baked-in menu labels from the title plate.

**Re-run the simulator-judge after the C4 fix at minimum; the gate is zero Critical findings, not a rubric score.**

*Judge working files (scripts, raw logs, screenshots, crops): `~/workspace/goals/wordrot-word-game-bounty-entry/hidden_files/judge3/` — persistent. Simulation harnesses ran against the real game modules in `~/workspace/makefun/wordrot-repo/game/src/` with `game/data/words.txt` loaded from disk; browser probes ran over `file://` in headless Chromium 157.0.8103.81.*
