# JUDGE REPORT — WORDROT: The Last Dictionary

**Bounty:** make.fun "Build a Word Game People Want to Play" ($100, 10 places) · **Repo:** `https://github.com/wildanhabibie/wordrot`
**Judge:** simulator-judge subagent (fresh independent tester, acting as Wildan's stand-in) · **Date:** Thu 2026-12-03
**Spec:** `docs/MECHANICS.md` (binding) · **Build judged:** the repo state at 2026-12-03, ~15:00 WIB (`game/` 26 MB)
**Method:** headless Node simulation against the real game modules (300+ full runs), scripted spec-conformance probes, a 2,205-operation fuzzer, headless-Chrome rendering of all 4 `?shot=` scenes + interactive click-throughs + boss/audio probes, and a visual pass over the screenshots as Wildan would look at them.
**Role limits:** test only — no game code edited, nothing pushed.

---

## VERDICT — SUBMIT-BLOCKING FINDINGS PRESENT: **YES**

**Do not submit this build.** Three Critical findings (C1–C3) block submission; the fix-and-rerun loop must clear them first:

| # | Finding | One-line evidence |
|---|---------|-------------------|
| C1 | **Round-10 wall — the target curve is too steep for normal play** | At 10 s/word the median run dies at round 9.5; an oracle shows **9 of 17 round-10 pools are mathematically impossible** even with the 12 best distinct words at ×2 combo, ignoring Thief steals |
| C2 | **Hard dead-end — Repeater (and Thief) can leave zero legal moves** | Seed 12, round 15, pool `OTNNNODOV`: 41 formable words, **all 41 already played** — the player can only watch the timer run out |
| C3 | **Dictionary pollution — non-words and proper nouns are accepted as words** | `PANTLNG`, `COFFE`, `JESSI`, `SADIQ`, `ZARINA`, `REZIAN`, `EXO`, `WOOP`, `TTLE` all in `words.txt` and playable; they appear as *best words* in the dossier screenshots |

The game is otherwise in remarkable shape for a one-day build: **33/33 spec-conformance probes pass, 15/15 edge cases pass, 2,205 fuzz operations with zero errors, zero console errors in every scene, 60 FPS, 1.1 s load.** Every mechanic *works*. The three Criticals are not crashes — they are the game being unfair, unwinnable, or wrong about what a word is. All three are fixable (see each finding's fix note).

---

## SUMMARY TABLE

### Simulation (real game modules, `words.txt` loaded from disk)

| Batch | Strategy | Runs | Median rounds | Mean | Pass r5 | Pass r10 | Pass r15 | Pass r20 | Wins (r25) |
|---|---|---|---|---|---|---|---|---|---|
| Sim 1 | naive shop (cheapest incl. Curse), 7 s/word | 30 | **9** | — | 25–27/30 | 2–5/30 | 1/30 | — | 0/30 |
| Sim 3 A | greedy-longest, 7 s/word, smart shop | 30 | **19** | 17.0 | 30/30 | 22/30 | 21/30 | 15/30 | 1/30 |
| Sim 3 B | greedy-longest, **4 s/word**, smart shop | 30 | **22** | 21.3 | 30/30 | 30/30 | 27/30 | 24/30 | **9/30** |
| Sim 3 C | greedy-longest, 10 s/word, smart shop | 30 | **9.5** | 11.0 | — | 15/30 | 4/30 | — | 0/30 |
| Sim 3 D | fast (first valid word), 2.5 s/word | 30 | **21** | 20.2 | — | 29/30 | 27/30 | 20/30 | 0/30 |
| Sim 3 E | evolution-focused, 6 s/word | 30 | **20.5** | 18.5 | — | 25/30 | — | — | 4/30 |
| Sim 3 F | greedy 7 s/word, **naive shop** (trap test) | 30 | **9** | 7.7 | — | — | — | — | 0/30 |

Read the table as a player would feel it: **speed is worth more than word length.** Thinking 10 s per word (a normal, careful player) halves your run versus thinking 4 s. A word game that punishes thinking is tuned backwards. And the naive-shop row (F) is the same game, same speed, different *shopping* — median 9 vs 19. Shop knowledge dominates word skill.

### Oracle (upper bound, round 10, target 838)

Top-12 distinct formable words, combo ramped to ×2, Thief steals ignored: **only 8/17 seeds that reached round 10 could possibly clear 838; 9/17 impossible even optimistically.** Examples: seed 2 pool `UCOFEUUF` bound 598; seed 25 pool `OEEEOXUI` bound 254 (best word `EXO` +30); seed 15 bound 594. The round-10 boss is a coin flip on the letter pool, not a skill test — unless the player owns King or Lexicon, which are shop-lottery draws.

### Economy

- Median coins after round 1: **29**. First joker affordable after round 1 in **30/30** greedy runs (prices 12/20/30).
- Coin sources (30 runs): word coins 74–86%, time bonus 10–21%, encounters ~4–5%, evolutions 0 except the evolution-focused batch (625 total).
- **Average coins left at death: 1,012–3,768.** Average jokers owned: **5.0/5 — slots full.** By ~round 5–6 the shop has nothing left to sell you and coins pile up with no sink.
- Evolutions: **0 in 90 greedy/fast/random runs**; 0.30/run when deliberately hunting (25 total in batch E).

### Stability, conformance, performance

| Check | Result |
|---|---|
| Spec-conformance probes (scripted from MECHANICS.md, verified in play) | **33/33 PASS** — all 10 jokers, all 26 evolutions, all 5 boss rules, all 32 encounter choices, win/loss/endless endings, shop rules, target formula, codex |
| Edge cases (MECHANICS §11, all 15) | **15/15 PASS** (detail below) |
| Fuzz (random submits incl. garbage/empty/over-long, shop spam, bad encounter choices, timer edges) | **2,205 ops, 25 seeds, 0 errors, 0 invariant violations** |
| Browser UI fuzz (120 random clicks, rapid screen switching, tile/submit spam) | **0 console errors, 0 exceptions**, game still in-game afterwards |
| Console errors / exceptions across all 4 `?shot=` scenes + flow + boss + audio probes | **0 / 0** |
| Arena FPS (headless Chrome, 5 s) | **60.2 FPS** (budget ≥30) |
| Load to interactive title | **1,136 ms** (budget ≤3 s) |
| JS heap after load / after 5 s arena | **10 MB / 10 MB** |
| Input latency (tile click → selected) | **3–43 ms** after warm-up (first click 189 ms) |

---

## CRITICAL FINDINGS (block submit)

### C1 — Round-10 wall: the target curve is too steep for normal play

- **Evidence.** Sim 3 C (greedy, 10 s/word — a careful player who reads the pool): median **9.5** rounds, only 15/30 pass round 10, 4/30 pass round 15, 0 wins. Sim 3 B (same strategy, 4 s/word): median **22**, 9/30 wins. The difference between "thinking" and "rushing" is 12.5 rounds of life. The oracle (above) proves the wall is partly *mathematical*, not skill: 9/17 round-10 pools cannot reach 838 even with perfect play. Deaths in Sim 1 were mostly `TIME_OUT` at rounds 7/9/10.
- **Expected.** A word game's target curve should be beatable by a competent player who thinks; round 10 (target 838 in 90 s) should be hard, not a lottery.
- **Fix.** Lower the curve's quadratic term and/or raise the per-word time economy — e.g. `T(r) = 40 + 20(r-1) + 4(r-1)^2` (r10 → 704) — and/or guarantee the round-10 pool contains at least one 7+ letter word (the §2 minimum-word guarantee already exists for boss rounds; extend it to a *minimum attainable score* guarantee). Re-run the oracle after the fix: 0/17 impossible pools is the bar.
- **Severity rationale.** A bounty judged on "a word game people want to play" cannot have its median careful player die at round 9 of 25 with half the boss pools unwinnable by construction.

### C2 — Hard dead-end: Repeater (and Thief) can leave zero legal moves

- **Evidence.** Seed 12, round 15 (Repeater), pool `OTNNNODOV`: **41 formable words, all 41 already played** this run (197 words played). Zero legal moves — the only "play" is waiting 90 s for the timer. Thief, seed 5, round 10: pool stolen down to `TLTEO`, 20 formable, **all played** (84 played) — only ×0.5 repeats left, cannot reach 838.
- **Expected.** A roguelike must never present a state with no legal move and no recovery. MECHANICS §8's Repeater bans repeats; nothing in the spec covers "all words exhausted".
- **Fix.** When a boss round (or any round) has zero unplayed formable words, offer a recovery: a free pool re-roll, a "the Rot relents" redraw, or exempt the *longest* unplayed word. Cheapest: on Repeater rounds, the ban applies only to words played *this round* (not the whole run) — that alone dissolves the seed-12 dead-end, since only ~10 words are played per round.
- **Severity rationale.** A softlock-by-design (no crash, just no move) is the worst kind of dead state for a judge to hit — it reads as a broken game.

### C3 — Dictionary pollution: non-words and proper nouns are accepted

- **Evidence.** `game/data/words.txt` (55,007 words, sorted, lengths 3–11, no duplicates) contains, verified by direct lookup: `PANTLNG`, `COFFE`, `GYOTEN`, `RONNSTAM`, `JESSI`, `SADIQ`, `AHMADI`, `MAHIDI`, `NAGOYA`, `GAETANO`, `ZARINA`, `REZIAN`, `LAMOTTE`, `WOOP`, `EXO`, `MIFFLIN`, `MIGGS`, `MIGGY`, `MIGHTA`, `MIGHTN`, `MIGI`, `MIGO`, `DOV`, `VOD`, `DONO`, `DOON`, `DOOT`, `TTLE`, `LOTT`, `ETO`. These are not edge cases: in the `?shot=play` dossier the played words are `REZIAN`, `ZARINA`, `NAZAR` — two of three are proper nouns; in the `?shot=end` run the best plays include `JESSI` and `SADIQ`. A player who types `COFFE` and is told it is a word will not trust the game again.
- **Expected.** MECHANICS calls it "55,007 common English words". The list must be common English words.
- **Fix.** Filter the list against a real English wordlist (e.g. SCOWL/wordfreq, or the CSW/NWL tournament list) and drop proper nouns, typos, and fragments. Re-run the simulations after filtering — the target curve will feel *harder* with a cleaner dictionary (fewer long words), so re-tune C1 at the same time.
- **Severity rationale.** In a word game the dictionary *is* the game. Wrong words are wrong answers.

---

## MAJOR FINDINGS (should fix before submit)

### M1 — Economy has no sink: coins pile up, shop becomes pointless

- **Evidence.** Average coins left at death **1,012–3,768**; jokers owned **5.0/5** (slots full) by ~round 5–6. After that the shop offers nothing the player can use — the between-round shop, a headline system, is dead for the second half of every run. First joker is affordable after round 1 in 30/30 runs, so the early game has no saving tension either.
- **Fix.** Add a sink: reroll the shop (e.g. 10 coins), a second joker slot purchase, consumables (extra time, a pool redraw, a "banish a letter"), or scaling prices per visit. Any one of these gives the late game a reason to care about coins.

### M2 — Evolutions are invisible to score-maximising play

- **Evidence.** **0 evolutions in 90 greedy/fast/random runs.** Only the deliberately evolution-hunting batch found any (25 in 30 runs, 0.30/run). The +150 score / +25 coins reward is too small and too hidden to change play: a greedy player never plays both components of a recipe because the components are usually mediocre words.
- **Fix.** Make evolutions *visible and tempting*: show a "recipe near" hint when one component is played ("FIRE burns — find WATER"), raise the reward (e.g. +250 and a free shop reroll), or let an evolution count double toward the target. The mechanic is fully implemented (26/26 fire when components are played — verified); it just never gets seen.

### M3 — The arena, game-over, and codex screens waste half the screen

- **Evidence (measured, viewport 500×763).** Arena (`?shot=play`): content ends at y≈395 — **368 px empty below, 48.2%** of the screen. At a true 900 px viewport the content height is unchanged, so the void grows to **~56%**. Game-over: content ends y≈274 — **35.9% empty**. Codex WORDS tab (empty state): content ends y≈281 — **63% empty**. The Hanged Man *does* fill the void on boss rounds (drawn at h×0.80, 454 bone px measured) — which proves the layout knows the space is there and only uses it one round in five.
- **Fix.** Move the Hanged Man (or a smaller idle figure) into the arena's lower half on *every* round, or vertically centre the arena column, or add a persistent lower panel (next-round preview, codex progress, recent words). Do not ship a phone game that is half black on its main screen.

### M4 — The Hanged Man is invisible on the title screen

- **Evidence.** The title canvas *does* draw him (992 bright pixels in his region), but `elementFromPoint(240,80)` returns `IMG.hero` — the hero image rect spans y 14–410.75 and covers him completely. The game's signature character, who per the brief "leads the title screen", is not visible on the title screen in any render. He is visible in the codex gallery and on boss rounds (see M3).
- **Fix.** Reposition/resize the hero image so the Hanged Man's head and rope are visible beside or above it, or drop the hero image's lower portion. This is the first thing a player sees; the character must be in it.

### M5 — Merchant eye overlays are misaligned, and read as googly dots

- **Evidence.** Manifest coordinates overlaid on the decoded plates (contact sheets in the judge working dir):
  - **Candle Seller** — manifest (37,44)/(52,44); real eyes ≈27% height. The overlay eyes land **on the mustache/mouth** — visible in the `?shot=shop` screenshot as two white/red dots on her mouth. This is the merchant a player is *most likely to see first* (seed 1, visit 0).
  - **Lord of Teeth** — manifest (39,42)/(52,42); real eyes ≈32% — too low, on the cheeks/chin.
  - **Thief (boss)** — manifest (41,38)/(57,38); the real eye holes are ≈(45.7,33.6)/(55.7,33.6). The correction was **already ordered in `docs/EYE-COORDS-NOTE.md` and never applied** — the manifest still ships the wrong values, so the overlay eyes sit on the hood cloth below the chin, "two blue buttons".
  - Shadow Peddler single eye (48,21) vs ≈28% — slightly high. The rest (Bone Oracle, Doll Seller, Bird Apothecary, Photo Collector, Repeater, Editor, Mute) are roughly correct.
  - Even where aligned, the rendering reads as googly dots: eye radius `max(7, w*0.045)` ≈ 11.5 px on a 256 px canvas → **≈6.7 px on screen**, bone-white sclera + red iris, no lids or shadow. At phone size the "watching eyes" system reads as stuck-on craft eyes.
- **Fix.** Correct the three wrong coordinates (Candle Seller ≈(37,27)/(52,27) — verify against the plate; Lord of Teeth ≈(39,32)/(52,32); Thief (45.7,33.6)/(55.7,33.6) as the note already specifies), and shrink the sclera / add a dark rim so the eyes read as *eyes in a face*, not dots on a face.

### M6 — Audio race: rapid screen changes can leave the wrong track playing

- **Evidence (live engine, real CDP click).** `playScreen()` calls `_startTrack()` without awaiting it. After `await playScreen('title')`, `currentTrack` was still `null` (buffer not yet decoded); after `await playScreen('shop')`, `currentTrack` was `ashes-of-the-dictionary` — **the title track** — because the title decode finished after the shop call. The shop track (`the-jokers-vault`) only won because its decode happened to finish last. Whichever decode finishes last wins the screen, so a fast title→arena or shop→encounter→arena click-through can leave the *previous* screen's track playing.
- **Fix.** Give `_startTrack` a generation counter: capture a token at call time, and after the `await _ensureBuffer` abort if a newer track request has superseded it (and never let a stale completion call `_stopCurrent` on the live track).

### M7 — Track scheduler contradicts the audio docs for rounds 11+

- **Evidence (live `trackFor` map).** Arena rounds 11, 12, 13 all play `midnight-parade`; round 14 `the-last-parade`; round 15 `the-relentless-cadence`; round 16 is `circus-of-ash` (seed 1) / `the-last-dictionary-fast` (seed 2). MECHANICS §14 says late rounds (11+) rotate `the-last-dictionary-fast` with `midnight-parade`; AUDIO-NOTES describes an 11+ rotation between `the-last-dictionary-fast` and `circus-of-ash`. Neither doc matches the observed map (three straight `midnight-parade` rounds, no `fast` or `circus` until 16).
- **Fix.** Decide the intended 11+ rotation and make the code and both docs agree. The scheduler itself works (seeded rotation verified at round 16); this is a spec-vs-code mismatch in a system Wildan wrote the music for, so his call — but it must be one call, in one place.

### M8 — Title and shop scroll at phone height: primary buttons below the fold

- **Evidence (500×763 viewport).** Title: `docScrollH` 858, content bottom 818 — **HOW TO PLAY is clipped 55 px below the fold**. Shop: `docScrollH` 918, content bottom 872 — the third joker card and **SKIP are 109 px below the fold**. At a 900 px viewport both fit; at 763 px (a common phone height) the player must scroll to find the button that *leaves the shop*.
- **Fix.** Tighten vertical spacing on title/shop so all primary actions fit in 763 px, or pin SKIP to the bottom of the viewport.

### M9 — Shop RNG dominates difficulty: no reroll, no warning, slots fill with weak jokers

- **Evidence.** Sim 3 F (naive shop: buy the cheapest affordable, Curse included) median **9** vs Sim 3 A (smart shop) median **19** — same speed, same strategy, only the *shopping policy* differs. The Curse alone explains part of it (seed 16 died because the naive shop bought it and zeroed all A-words). The shop offers 3 random jokers from 10 with no reroll; once slots fill (5/5 by ~round 5–6) a Rare offered later can never be taken.
- **Fix.** Add a reroll (see M1), weight the first shop toward a useful joker, and/or let the player *sell* or *replace* a joker. At minimum, the Curse card should carry a visible warning that it zeroes A-words *for the rest of the run* — it currently reads like a fun trade-off and plays like a run-ender for an uninformed player.

---

## MINOR FINDINGS (polish)

| # | Finding | Evidence |
|---|---|---|
| m1 | **No "collection will not be saved" notice when storage is unavailable** (MECHANICS §10 requires it) | With `--disable-local-storage`, `window.localStorage` is `null` (does not throw), so `Codex(null)` never sets `codex.failed` (only set when `_read`/`_write` throws), so `renderTitle`'s toast never fires. Game boots fine; toast is `""`. |
| m2 | Stale comment: `codex.js` says "32 pages" | Gallery has **33** entries; UI shows "GALLERY (2/33)". Comment only. |
| m3 | Combo-bar overflow rect in shot mode only | `.combo-bar` rect right=1002 in `?shot=play` because `fracC > 1` when staged frames make `nowMs < lastValidAtMs`. In real play `performance.now()` is monotonic so `fracC ≤ 1`; visually clipped by `overflow:hidden` anyway. Not user-facing. |
| m4 | Palette drift vs MECHANICS §13 ("palette only: black/red/cobalt/bone") | Gold `#C9A227`/`#FFD76A` used for Mythic rarity, evolution results, and warn toasts; greens `#1E5C2E`/`#2E7A3E` for the Hanged Man's vines; light-blue `#9FB4FF` for Uncommon. The gold reads as a deliberate Mythic accent — the spec needs a gold exception, or the gold should go. |
| m5 | Gallery is a 3,471 px scroll of 33 cards with no filter/search | Works, 0 overflow. A filter by boss/merchant/encounter would help a collection of this size. |
| m6 | Crossfade gain automation not directly measured | Crossfade logic exists and is wired (code-verified: `_stopCurrent` fades out over 0.5 s, stops after 1.7 s; `_startTrack` fades in; track switching observed live). The gain ramp itself was not captured on a meter. |
| m7 | No NPC action poses yet | `docs/NPC-POSES-NOTE.md` (Priority 1: one action pose per boss, shown when its rule fires) is unimplemented — bosses swap no pose when their rule triggers; only the procedural gaze/sway overlays react. Logged here so the omission is explicit, not silent. |

---

## PARENT OBSERVATIONS — VERIFIED ONE BY ONE

**(a) Arena and game-over screens have a large empty lower half — CONFIRMED.** Arena: content ends y≈395, **368 px (48.2%) empty** at 763 px height; ~56% at 900 px. Game-over: content ends y≈274, **35.9% empty**. Codex WORDS tab: **61% empty** (empty state). The layout is top-heavy on every non-boss screen. (See M3.)

**(b) The Hanged Man is NOT visible on the title screen — CONFIRMED.** He is drawn on the canvas (992 bright px in his region) but the hero image (rect y 14–410.75) covers him; `elementFromPoint(240,80)` = `IMG.hero`. He *does* appear on boss rounds (drawn at h×0.80, 454 bone px measured) and in the codex gallery (2/33 unlocked in the flow run). (See M4.)

**(c) Merchant eye overlays look like small white googly dots — CONFIRMED, and worse than "looks like".** The Candle Seller's overlay eyes sit on her **mustache/mouth** (manifest y=44% vs real eyes ≈27%); the Lord of Teeth's sit on the cheeks/chin; the Thief's sit on the hood cloth (correction ordered in `docs/EYE-COORDS-NOTE.md`, never applied). Even aligned eyes render as ≈6.7 px white/red dots. (See M5.)

**(d) `?shot=end` showed "Coins earned 240" with only "Words played 4" — RECONCILED, no double-count.** Exact ledger, replicated in Node: r1 `JESSI` 60 → coins 7 + time 25 = 32; r2 `ANGELIC` 140 (×2 First Edition) → 15 + 28 = 43 (85 s limit from the rain-child encounter +10 s); r3 `SADIQ` 150 → 16 + 25 = 41; r4 `HAYRIDE` 588 → 59 + 25 = 84; encounters +20 (mother-keys) +20 (ninth-hand) = 40. Word coins 200 + encounters 40 = **240**; spent 74 (20+12+30+12); on hand 166. ✓ Correct. One caveat: **100 of the 240 (42%) is time bonus from the frozen shot-mode timer** (timeLeft stays 75/85 s in shot mode) — a staging artifact, not a counter bug; in real play the time bonus would be much smaller.

**(e) "Best word HAYRIDE (+588)" — VERIFIED.** Base 98 (H4+A1+Y4+R1+I1+D2+E1 = 14 × 7 letters) ×3 King ×2 First Edition = **588**. Vowel Merchant was not yet owned at that point, so no ×1.5 applies. ✓

---

## SPEC-CONFORMANCE MATRIX (MECHANICS.md → verified in play)

All 33 scripted probes pass. Grouped summary; each probe was computed from the spec at judge time and executed against the real modules (blind-probe style — see the fuzz/conformance script in the judge working dir).

| Area | Probes | Result |
|---|---|---|
| Scoring §4 (base values, combo ladder 15→18→22→26→30→30 cap ×2) | 2 | PASS — `QUIZ` base 88; `CAT` combo ladder exact |
| Jokers §6 (all 10: King ×3, Curse 0/+8, Timekeeper +2 s, Lexicon ×2, Vowel Merchant ×1.5, Grave Digger ×1.5, Twin Tongue ×2, First Edition ×2, Hoarder +3, Rotkeeper +15% target & 0.8× drain) | 10 | PASS — every multiplier/drain measured exactly |
| Evolutions §7 (all 26 recipes fire; MOON+LIGHT alt pair; single component fires nothing) | 3 | PASS |
| Bosses §8 (Mute ≤1 vowel; Thief −1 tile; Repeater rejects repeat with −3 s; Forgotten r25 target 4400; cycle wraps at r30) | 5 | PASS |
| Encounters §9 (all 32 choices apply without error; Special King at r≥10, curtain at r≥10, neither at r5; King choice +50 coins, panel consumed) | 4 | PASS |
| Endings §3 (win at r25 "THE DICTIONARY ENDURES"; endless continue → r26; loss on timeout) | 3 | PASS |
| Shop §5 (exactly 3 offers; one buy per visit; second buy blocked) | 1 | PASS |
| Targets §3 (formula spot-checked at r1/2/3/4/5/10/15/20/25 incl. boss ×1.25) | 1 | PASS |
| Codex §10 (rarity/category/definition stored; evolution result stored Mythic; gallery = 33) | 3 | PASS |
| Audio §14 (track map — see audio checklist) | 1 | PASS with M7 noted |

---

## EDGE-CASE CHECKLIST (MECHANICS §11 — 15/15 PASS)

| # | Case | Observed behaviour | Result |
|---|---|---|---|
| 1 | Invalid word | "Not in the dictionary"; combo reset | PASS |
| 2 | Over-used letters | "Not enough letters" + tile highlight (pool with 1× A rejects `AAA`) | PASS |
| 3 | Repeat word in a round | Allowed at ×0.5 (`BEDI` 28 → 21, with combo+codex+echo notes) | PASS |
| 4 | Empty / short word | "Too short" | PASS |
| 5 | Timer hits 0 mid-input | Game over, input locked, further submits blocked | PASS |
| 6 | Thief minimum-word guarantee | Held over 500 random thief-shrunk pools; `ensureMinWord` repairs a hopeless `QZJX` pool | PASS |
| 7 | Editor changes a used tile | Never edits used tiles; `revalidateCurrentWord` releases a held tile and keeps the rest | PASS |
| 8 | Buy with too few coins | Refused, no state change | PASS |
| 9 | Full joker slots | Refused, "Joker slots full" | PASS |
| 10 | localStorage disabled | No crash; in-memory fallback; `codex.failed=true` only when read/write throws (see m1) | PASS* |
| 11 | Window resize mid-round | State untouched (`main.js` handler is `backdrop.resize()` only) | PASS |
| 12 | Rapid double submit (1 ms apart) | Safe; `input.js` debounce 60 ms/tile + 250 ms submit lock (source-verified) | PASS |
| 13 | Same-seed determinism | Seed 42 run A == run B exactly; different seed differs | PASS |
| 14 | AudioContext failure | Degrades silently (try/catch in `unlock()`, `!this.ok` guards) | PASS |
| 15 | Missing music file | `loadTrack('no-such-track')` → null, ambient fallback, no error | PASS |

\* Case 10 passes as "no crash"; the missing user-facing notice is minor finding m1.

---

## AUDIO CHECKLIST

| Check | Result |
|---|---|
| Track scheduler maps screens correctly (`trackFor`, live in browser) | PASS — title `ashes-of-the-dictionary`, gameover `ashes-of-the-dictionary-variation`, howto `phantom-carousel-v2`, encounter `the-jesters-lament`, shop visit 0 `the-jokers-vault` / visit 1 `grand-guignol-waltz`, codex visit 0 `discovery-collection` / visit 1 `phantom-carousel`; arena rotation by round incl. seeded rotation at r16 |
| Decode 2 base64 tracks in headless browser | PASS — `ashes-of-the-dictionary` 173.06 s, `the-relentless-cadence` 149.38 s, both mono 44,100 Hz, `decodeAudioData` succeeds |
| AudioContext after real user gesture (CDP click on BEGIN) | PASS — `suspended` → `running`; engine `unlock()` true, drone started |
| Mute toggle flips persisted settings (UI button) | PASS — `SOUND: ON` → click → `SOUND: OFF` + `localStorage wordrot.settings.v1 = {"muted":true,"musicVol":0.5,"sfxVol":0.6}` → click → `SOUND: ON` + `{"muted":false,...}` |
| SFX smoke test (10 names) | PASS — all play without throwing |
| Missing track fallback | PASS — `loadTrack('no-such-track')` → null, no error |
| Crossfade logic exists and is wired | PARTIAL — logic present and wired (fade-out 0.5 s, stop after 1.7 s, fade-in; track switching observed live); gain ramp not measured on a meter (m6) |
| Rounds 11+ track assignment vs docs | **FAIL — M7** (11–13 all `midnight-parade`, docs describe a `fast`/`circus` rotation) |
| Rapid screen-change track race | **FAIL — M6** (stale decode can win the screen; wrong track observed live) |

---

## SCREENSHOT / UI CHECKLIST (all 4 `?shot=` scenes + interactive flow, 500×763 viewport)

| Screen | Console errors | Overflow | Readability | Notes |
|---|---|---|---|---|
| Title (`?shot=start`) | 0 | 0 (scrolls: HOW TO PLAY 55 px below fold) | Good | Keeper art striking; WORDROT + tagline + 3 buttons clear. **Hanged Man covered by hero image (M4).** Title sits over the pentagram circle — the arc cuts through the wordmark. |
| Arena (`?shot=play`, r9) | 0 | 0 (one shot-mode-only combo-bar rect, m3) | Good | Score 307/560, combo ×1.50, 62 s, coins 33, tiles legible. Played words `REZIAN`/`ZARINA`/`NAZAR` visible — dictionary pollution on display (C3). **48% empty below (M3).** |
| Shop (`?shot=shop`) | 0 | 0 (scrolls: 3rd card + SKIP 109 px below fold) | Good | Candle Seller portrait, 3 cards with tier + price, BUY buttons clear. **Eyes on the mustache/mouth (M5).** Portrait floats unframed above the cards. |
| Game over (`?shot=end`) | 0 | 0 | Good | "THE ROT WINS", stats rows aligned, figures reconcile exactly (see (d)/(e)). **36% empty below (M3).** No Forgotten King panel / no curtain — correct, run reached r5 < 10. |
| Interactive flow (BEGIN → DEEN for 20 → CODEX) | 0 | 0 | Good | Tile clicks, SUBMIT, score/coins update, codex WORDS (1) `DEEN` Uncommon Mundane with definition; GALLERY 2/33, 33 cards, scrolls cleanly. |
| How to play | 0 | 0 | Good | Fits (content bottom 602, 161 px empty). Clear English, correct mechanics summary. |
| Boss round (backdrop probe) | 0 | — | — | Hanged Man drawn at h×0.80 (454 bone px) — uses the empty space, but only on boss rounds. |

### The designer's-eye pass (as Wildan would see it)

- **Alignment & grid.** The stat rows on game-over and the shop cards are on a clean grid. The one crooked thing: the shop's merchant portrait is centred while the cards are full-width left-aligned — the portrait floats, unanchored to anything below it.
- **Spacing & rhythm.** The worst offense in the game: the arena is a dense top third over a void bottom half, while the title and shop are *cramped* (scrolling at 763 px). Same game, opposite spacing failures on adjacent screens.
- **Typography.** One clear primary per screen; Georgia serif is consistent and suits the print style. The title's letterspacing fights the pentagram circle behind it — the circle's arc passes through the wordmark's letters.
- **Composition.** On the title the eye lands on the Keeper, not the Hanged Man (who is invisible). On the arena the eye lands on the tiles, then falls off the bottom of the screen into nothing. The pentagram backdrop (alpha 0.14) is too faint to hold the void.
- **Color discipline.** Bone/red/cobalt on black holds everywhere except the gold Mythic accents and the green vines (m4). No generic-AI purple anywhere — the print language is consistent.
- **Texture & style.** Halftone/grain is present across plates and UI; no flat vector element breaks the engraved look. The plates and the UI frames speak one language.
- **Affordance & states.** SUBMIT greys out correctly when the word is too short; the mute button reads clearly; joker cards look pressable; SKIP is below the fold (M8) — the one affordance failure is a *placement* failure, not a styling one.
- **Motion.** From the staged captures: the Hanged Man sways (pendulum), eyes follow the cursor, boss plates have procedural gaze/blink. No frozen-background defect observed in stills; the arena backdrop itself is static, which is fine at this scale. NPC action poses (boss rule triggers) are not implemented (m7).

---

## FUN INDICATORS, QUANTIFIED

- **Difficulty curve (target attainment, greedy 4 s/word, smart shop):** r5 30/30 → r10 30/30 → r15 27/30 → r20 24/30 → win 9/30. The curve is *fair* for a fast player and a wall for a slow one (10 s/word: r10 15/30, r15 4/30). The cliff is between r10 and r15 for everyone, and at r10 for slow players — the curve's problem is variance, not its endpoint.
- **Rounds-to-first-loss:** greedy 4 s/word median 22 (losses cluster at r15–r25); greedy 10 s/word median 9.5 (losses cluster at r7–r10); random-valid-words median 9 (Sim 1). A random player lasts ~9 rounds; a good fast player ~22.
- **Estimated session length:** a 4 s/word greedy run averages ~50 s/round (words + shop) → a median 22-round run ≈ **18 minutes**; a win (25 rounds) ≈ **20–25 minutes**. A good length for the format.
- **Distinct winning strategies observed:** **2** — greedy-longest (9/30 wins at 4 s/word; 1/30 at 7 s/word) and evolution-focused (4/30). Fast-first-word never won in 30 runs (0/30): speed alone does not win; word quality matters. A third strategy (slow, careful, high-value words) is *punished* by the timer — that is the balance finding, not a strategy.
- **What is fun right now:** the combo ladder, the King/Lexicon high rolls, boss rounds that change the rules, the codex filling up. **What is not:** dying to a pool you could not have beaten (C1), having no move at all (C2), being told `COFFE` is a word (C3), and the shop going dead halfway through a run (M1).

---

## WEIGHTED RUBRIC

| Line | Weight | Score | Basis |
|---|---|---|---|
| **Function** (conformance + stability) | 40% | **65/100** | 33/33 probes, 15/15 edge cases, 2,205-op fuzz clean, 0 console errors, 60 FPS — but C2 (dead-end states) and C3 (dictionary integrity) are functional defects, and M6 (audio race) is a live defect |
| **Visual** (vision pass + style lock) | 20% | **70/100** | Strong, coherent occult-print art; no palette breakage beyond gold; but Hanged Man hidden on title (M4), eye misalignments (M5), and dead space (M3) are all visible in one glance |
| **Balance** (economy, boss spikes, strategy variety) | 20% | **40/100** | Round-10 wall with impossible pools (C1), no economy sink (M1), evolutions invisible (M2), shop RNG dominates (M9); 2 winning strategies observed |
| **Performance** | 10% | **95/100** | 60.2 FPS, 1.1 s load, 10 MB heap, 3–43 ms input latency |
| **Fun indicators** | 10% | **55/100** | 18–25 min sessions, fair curve for fast players, but random-feeling deaths and dead-ends undercut the loop |
| **TOTAL** | | **63/100** | **Weakest line: Balance (40/100) — under 50%, i.e. at least MAJOR, consistent with the submit-blocking verdict.** |

The submit gate is independent of the total: **no Critical findings is the gate, and there are three.**

---

## METHOD NOTES & LIMITATIONS (read before disputing a number)

1. **HTTP was not tested.** This Chrome build blocks `localhost`/`127.0.0.1` under Local Network Access checks (even with `--disable-features=LocalNetworkAccessChecks`), so the game was exercised over `file://` with `--allow-file-access-from-files`. The dev server on port 8124 responds 200, but the *game* was not run over HTTP here. If anything behaves differently over HTTP (asset loading, `fetch` of `words.txt`), that is untested by this judge.
2. **Viewport rendered 500×763, not 480×900.** Chrome did not honour `--window-size=480,900`. All pixel measurements are at 763 px height (a common phone height); extrapolations to 900 px are marked as such.
3. **A `/tmp` wipe mid-session (~07:33) destroyed the raw sim scripts and some browser logs.** The numbers in this report were preserved in the judge transcript and the conformance/fuzz/performance probes were re-run after the wipe; the Sim 1/2/3 batch scripts themselves are lost, but their outputs are quoted exactly as recorded.
4. **AudioContext resume needed a real CDP click.** Synthetic `PointerEvent` dispatch left the context `suspended` and `await ctx.resume()` hung — a probe artifact, not a game bug (the game never awaits `resume()`; it calls `resume().catch(()=>{})`). The real-click path works.
5. **Crossfade gain was code-verified, not metered** (m6). **The interactive flow's structured metrics were lost in the wipe** and partially re-measured; the flow itself is evidenced by screenshots.
6. **Dictionary pollution is reported from observed examples (30+).** No standard English wordlist was available on the harness machine to compute a precise pollution percentage — do not quote one from this report.
7. **Blind judging.** Expectations were derived from `docs/MECHANICS.md` and the roster/story files; verdicts come from observed play (DOM state, screenshots, audio logs, module outputs), not from the builder's claims. Scripted probes (scoring math, boss rules, endings) were computed from the spec at judge time.

---

## FIX LIST (in priority order, for the build loop)

1. **C1** — Re-tune the target curve and add a minimum-attainable-score guarantee for boss pools; re-run the round-10 oracle (bar: 0/17 impossible).
2. **C2** — Give Repeater rounds a recovery (ban only words played *this round*, or a free re-roll when zero unplayed words remain).
3. **C3** — Filter `words.txt` against a real wordlist; re-run simulations (the curve will feel harder — re-tune C1 at the same time).
4. **M5** — Correct the three eye coordinates (Candle Seller, Lord of Teeth, Thief — the Thief correction was already ordered and never applied) and de-googly the eye rendering.
5. **M3/M4** — Fill the arena's lower half (Hanged Man on every round, or re-centre) and un-cover the Hanged Man on the title.
6. **M1/M9** — Add a coin sink and a shop reroll (one fix serves both).
7. **M2** — Surface evolutions (recipe-near hints, bigger reward).
8. **M6/M7** — Generation-counter the audio track switch; align the 11+ rotation with the docs.
9. **M8** — Fit title/shop primary actions in 763 px height.
10. **m1/m2/m4** — Storage-unavailable toast, stale "32 pages" comment, palette gold exception (or removal).

Re-run the simulator-judge after fixes 1–3 at minimum; the gate is **zero Critical findings**, not a rubric score.

---

*Judge working files (scripts, raw JSON, screenshots, contact sheets): `/tmp/wordrot-judge/` — ephemeral; the numbers above are the durable record. Simulation harnesses were run against the real game modules in `~/workspace/makefun/wordrot-repo/game/src/` with `game/data/words.txt` loaded from disk.*
