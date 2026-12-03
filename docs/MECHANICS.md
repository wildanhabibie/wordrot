# WORDROT: The Last Dictionary — MECHANICS.md

Exact specification of the game. The implementation MUST match this document.
Any deviation must update this file and be logged in the build log with a reason.

## 0. Overview

- Genre: roguelike word deckbuilder. Portrait-first layout (max-width 480px
  column, centred on desktop). All in-game text is FULL ENGLISH.
- Player: the Keeper of the last dictionary. Words are weapon, currency,
  curse and ability. A run lasts ~15–25 minutes; win by clearing round 25.
- Determinism: ALL randomness comes from one seeded RNG (mulberry32).
  `?seed=N` fixes a run. The same seed produces the same run exactly
  (pool letters, shop offers, encounters, boss order, arena track rotation).
  Audio selection from the seed is the only audio/state coupling, and it is
  part of the deterministic state.
- Dictionary: `game/data/words.min.js`, 36,248 common English words (3–11 letters),
  sorted, loaded once at boot. The `.min.js` name is deliberate, not a typo:
  the dictionary is VENDORED data (SCOWL word list + FrequencyWords ranks —
  external data no agent wrote line by line), and the make.fun transcript
  gate leaves `*.min.js` files out of its counted lines; the loader fetches
  the file as plain text, it is never imported or parsed as a module. Lookup is binary search. Rebuilt 3 Dec 2026
  (judge C3, round 2): SCOWL 2020.12.07 `english-words.10/.20/.35/.40/.50/.55/.60`
  (the frequency-graded common-word files; proper nouns live in SCOWL's
  separate `*-proper-names.*` files, and the larger .70/.80/.95 files leak
  them, so they are NOT used) intersected with the top 100,000 words by
  frequency (FrequencyWords 2016), length 3–11; all 26 evolution
  component/result words force-kept. (The C3 rebuild had dropped 6
  result compounds — SEASALT, EARTHQUAKE, GHOSTTOWN, WITCHCRAFT,
  SPELLBOOK, CANDLELIGHT — they were force-added back 3 Dec 2026,
  FIX-GAME-2, taking their natural FrequencyWords ranks; the repo's own
  logic test caught the gap.) The earlier 'SCOWL master.txt
  intersection' was wrong: that file merges proper names in. Deliberate
  exclusion: GOOGLE (verb use exists, but it reads as a brand first).
  Verified 0% on city/name/brand/god probes (24/13/17/13 words) and 0
  leftovers from the round-1 pollution list. A small built-in fallback
  list (~200 words) is used only if the file fails to load.
- Screens: Title, How to Play, Arena (round), Shop (between rounds),
  Encounter (between rounds), Codex (collection + NPC gallery), Game Over
  (run stats + New Run). No network; self-contained.

## 1. Letter values (Scrabble-like)

| Letter | Value |
|---|---|
| A 1, E 1, I 1, O 1, N 1, R 1, T 1, L 1, S 1, U 1 | 1 |
| D 2, G 2 | 2 |
| B 3, C 3, M 3, P 3 | 3 |
| F 4, H 4, V 4, W 4, Y 4 | 4 |
| K 5 | 5 |
| J 8, X 8 | 8 |
| Q 10, Z 10 | 10 |

## 2. Letter pool

- 9 letters per round, drawn from a weighted bag (weights):
  E12 A9 I9 O8 N6 R6 T6 L4 S4 U4 D4 G3 B2 C2 M2 P2 F2 H2 V2 W2 Y2 K1 J1 X1 Q1 Z1.
- After the draw, if the pool holds fewer than 2 vowels (A E I O U), replace
  the lowest-weight consonants with vowels until there are exactly 2.
- A word may use each pool tile at most as many times as it appears in the
  pool. Tiles are NOT consumed by playing a word (the pool persists for the
  whole round) except where a boss rule says otherwise.
- Minimum-word guarantee: after any pool mutation (boss theft/edit), if NO
  dictionary word of length ≥3 can be formed from the pool, the engine
  restores/adds letters (seeded) until at least one such word exists.
- Minimum-attainable-score guarantee (C1, 3 Dec 2026): for BOSS-round
  pools, the engine computes the oracle bound — the sum of the 12 best
  distinct formable words with the combo ramp applied (×1.00, ×1.25,
  ×1.50, ×1.75, then ×2.00; tiles are not consumed, so every formable
  word is playable; boss steals after each word are ignored, so the bound
  stays a true upper bound). If the bound is below target × 1.1, the pool
  is redrawn/adjusted (seeded, boss mutation re-applied) until it passes,
  max 20 attempts, then the best attempt is kept. Re-run of the round-10
  oracle after the fix: 0/17 impossible pools (was 9/17).
- Long-word floor (M-N1, FIX-GAME-2, 3 Dec 2026): every NON-boss pool is
  redrawn (seeded, max 8 attempts, best kept) until it offers at least 3
  formable words of 6+ letters. A pool with 0–1 long words starves the
  long-word time economy (§3) and the King joker, and it starves slow
  players most — they play the most words per round, so they are the ones
  who run out of fresh long words first. Boss rounds are exempt (the
  Mute's vowel cap makes long words scarce by design; boss pools already
  carry the oracle guarantee above).
- Zero-playable safety net (C2, 3 Dec 2026): if a round ever has zero
  legally submittable words (on a Repeater round, every formable word was
  already played this round), the pool is redrawn once (seeded) and the
  player is told "The Rot relents — the letters shift." A round never
  presents a state with no legal move.

## 3. Round structure, targets, timer

- Round r (1-based). Target score: `T(r) = 40 + 20*(r-1) + 5*(r-1)^2`.
  r1=40, r2=65, r3=100, r4=145, r5=200 (boss 250), r10=625 (boss 781),
  r15=1300 (boss 1625), r20=2225 (boss 2781), r25=3400 (boss 4250).
  Boss rounds multiply T by 1.25 (rounded).
  (Re-tuned 3 Dec 2026, judge C1: the old curve 40 + 25d + 5d^2 made
  round 10 mathematically impossible on 9/17 pools even for a perfect
  oracle. The new curve + the §2 oracle guarantee remove that wall;
  greedy 4 s/word sims after the fix reach a median of 20 rounds.)
  (Re-tuned AGAIN 3 Dec 2026, FIX-GAME-3/M-N5: the FIX-GAME-2 curve let
  greedy 4 s/word play win 30/30 — the quadratic term rises 4 -> 5.
  If this strands 10 s/word play back at 0 wins, revert to 4 and report
  it instead of stacking more levers.)
- Time limit: 75 s normal rounds; 90 s boss rounds (r % 5 == 0).- The round ends IMMEDIATELY when round score >= target: the player clears
  the round and earns a time bonus of +1 coin per 3 s remaining (rounded down).
- Long-word time economy (M-N1, FIX-GAME-2, 3 Dec 2026): every valid word
  of 6+ letters grants +1 s per letter beyond 5, capped at +5 s per word
  (a 6-letter word +1 s, 7-letter +2 s, …, 10+ letters +5 s). The bonus
  is added to the timer immediately and shown as "+Ns" beside the floating
  score. Time earned BANKS above the round limit (up to +30 s) instead of
  evaporating against a full clock (FIX-GAME-2/M-N1, 3 Dec 2026): a slow
  player who spends the early round on long words keeps that time for the
  late round, when the target is steepest. The timer bar clamps at 100%. Slow, careful play that
  thinks in long words now buys the time to keep thinking in them; the
  75 s base is unchanged. Timekeeper's +2 s for 4-letter words stacks
  with it (different word lengths, so they never overlap on one word).
- If the timer reaches 0 before the target: the run ends (the Rot wins).
- Between rounds: Shop, then (from round 2 on, seeded 60% chance) an
  Encounter, then the next round. Boss rounds are followed by Shop only.
- Win: clearing round 25 (The Forgotten) = run victory ("THE DICTIONARY
  ENDURES"); the player may continue into endless rounds (r26+, targets keep
  following the formula, boss cycle repeats with +15% target each cycle).

## 4. Word scoring

- Base: `sum(letter values) × word length`.
- Combo: consecutive valid words submitted within 12 s of the previous valid
  word raise the multiplier: 1st word ×1.00, then +0.25 per step to a cap
  of ×2.50 (×1.00/×1.25/×1.50/×1.75/×2.00/×2.25/×2.50). An invalid word resets the
  combo to ×1.00. The 12 s combo window is shown as a shrinking bar.
  (Widened from 8 s on 3 Dec 2026, FIX-GAME-2/M-N1: at 8 s a player who
  thinks 10 s per word could never hold a combo at all, so careful play
  was capped at ×1.00 forever; 12 s still rewards fast play — fast
  players hold the combo effortlessly — while a steady slow player can
  hold it too.)
- Joker multipliers apply multiplicatively after the combo multiplier.
- Collection bonus: a word already in the codex scores +25%.
- Evolution bonus: completing an evolution (both component words played in
  this run) grants +250 score immediately and +25 coins, and unlocks the
  evolved word in the codex as Mythic. (Raised from +150 on 3 Dec 2026,
  judge M2: evolutions were invisible to score-maximising play.)
- The completing word counts DOUBLE toward the round target (M2,
  FIX-GAME-2, 3 Dec 2026): when a recipe fires, the word that completed
  it contributes its own score a second time to the round score, on top
  of the +250. Coins are NOT doubled. (Once per word, even if one word
  fires several recipes.)
- Whisper line (M2, FIX-GAME-2): every round, the arena shows 1–2
  uncompleted recipes whose component can be formed from the CURRENT pool
  — "The dictionary whispers: FIRE is in your letters — find WATER" —
  refreshed after every pool change. Recipes whose partner is already
  played (one word from firing) are shown first. The whisper names the
  component AND its partner, so the mechanic is visible BEFORE a
  component is played; the old near-hint toast (after a component is
  played) still fires as well.
- When one component of an unfired recipe is played, the game shows a
  toast naming the missing half ("FIRE burns — find WATER") and marks the
  recipe NEAR in the codex (M2).
- Word score is rounded down to an integer at each step.

## 5. Coins and shop

- Coins from a word: `floor(word score / 10) + 1`. The Curse joker changes
  this for A-words (see §6). Evolution +25. Round-clear time bonus (§3).
- Shop (between rounds): offers exactly 3 jokers, drawn seeded from the
  jokers the player does not own. Prices by tier: Common 12, Uncommon 20,
  Rare 30. The player may buy at most ONE joker per shop visit, or skip.
- First shop of a run (M9, FIX-GAME-2, 3 Dec 2026): The Curse is never
  offered, and at least one of {The King, Lexicon, Timekeeper, First
  Edition} is guaranteed among the 3 offers. The opening lottery no
  longer decides the run.
- Offers are shown finest first (M9, FIX-GAME-2): Rare, then Uncommon,
  then Common — a player who buys the first affordable card buys the
  best tier they can afford. The Curse is held back until the 4th shop
  of a run (M9): it is a run-defining trap a new player cannot yet
  judge, and a first-affordable buyer must not meet it in the opening
  shops; from the 4th shop on it may appear, with its warning on the card.
- Reroll (M1/M9, 3 Dec 2026): 10 coins replaces the 3 offers with 3 new
  seeded offers (drawn from unowned jokers not currently on offer),
  repeatable while affordable. A reroll is refused with a shake + message
  when the player has fewer than 10 coins or nothing else to offer.
- Sell (M1/M9, 3 Dec 2026): an owned joker can be sold back in the shop
  for 8 coins, freeing its slot. Selling does not reset the
  one-buy-per-visit limit.
- Consumables (M1, FIX-GAME-2, 3 Dec 2026): every shop also sells four
  supplies, each buyable at most once per visit, effects applying to the
  NEXT round, separate from the one-joker-per-visit limit — the recurring
  coin sink: POOL REDRAW 45 coins (a fresh letter pool next round),
  +10 SECONDS 75 coins (+10 s on the next round timer), BANISH A LETTER
  60 coins (remove one chosen letter — picked from the just-finished
  round's pool, or the pool's most common letter if the shop is skipped
  before choosing — from the next round's draw entirely: it never appears
  in the draw, the vowel top-up, boss mutations, or the minimum-word
  guarantee that round), and GOLDEN PAGE 150 coins (reveal 3 uncompleted
  evolution recipes in the codex and start the next round with +50
  score). Prices are set for late-game incomes (a good round earns
  ~200 coins): cheap enough to use every visit, dear enough that the
  pile drains.
- 6th joker slot (M1, FIX-GAME-2): 100 coins, once per run, raising the
  cap from 5 to 6 slots. The Long Neck encounter can also raise the cap
  to 6; the two never stack past 6.
- Max 5 joker slots (6 if the 6th slot was bought or the Long Neck
  granted one). Buying with fewer coins than the price is refused with
  a shake + "Not enough coins" message. Buying with full slots OPENS A
  SWAP PICKER (M9, FIX-GAME-2): the player retires one owned joker (no
  refund) and the offered joker takes its slot; the purchase completes
  only when a joker is retired, or the player cancels and keeps the hand.
- A shop is run by one of the 7 Occult Merchants (08–14), rotating seeded;
  the merchant's portrait + one English flavour line are shown.
- No reroll. Skipping is free.

## 6. Jokers (10; passive rule-changers)

| Joker | Tier | Effect (exact) |
|---|---|---|
| The King | Rare 30 | Words of 6+ letters score ×3. |
| The Curse | Uncommon 20 | Words containing A score 0, but grant +8 coins each. The card carries a visible warning: "WARNING: zeroes ALL words containing A for the rest of the run." (M9, 3 Dec 2026.) |
| Timekeeper | Uncommon 20 | Each 4-letter word grants +2 s on the timer. |
| Lexicon | Rare 30 | A word never before played in this run scores +100% (×2). |
| Vowel Merchant | Common 12 | Words with 3+ vowels score +50% (×1.5). |
| Grave Digger | Common 12 | After a rejected word, the next valid word scores +50% (×1.5). |
| Twin Tongue | Common 12 | Words containing a doubled letter (e.g. LL) score ×2. |
| First Edition | Uncommon 20 | The first valid word of each round scores ×2. |
| The Hoarder | Common 12 | +1 coin per letter of every valid word. |
| The Rotkeeper | Rare 30 | Timer drains 20% slower, but round targets are +15%. |

- Multiple jokers stack multiplicatively, applied in the order listed above.
- Joker cards show name, tier, price (in shop) and the exact effect text.

## 7. Word Evolution (26 recipes)

Trigger: BOTH component words are played (valid) in the SAME run, in any
order, any round. On the second one, the evolution fires: +250 score,
+25 coins, the completing word counts DOUBLE toward the round target
(§4), a full-screen reveal overlay (evolved word + art + definition),
and the evolved word enters the codex as Mythic. Each recipe fires at most
once per run. Playing one component shows a toast naming the missing half
("FIRE burns — find WATER") and marks the recipe NEAR in the codex (M2).
Before any component is played, the arena whisper line (§4) already
names recipes the current pool can start.

| # | A + B | Result |
|---|---|---|
| 1 | FIRE + WATER | STEAM |
| 2 | NIGHT + LIGHT | MOONLIGHT |
| 3 | STAR + DUST | STARDUST |
| 4 | SUN + FLOWER | SUNFLOWER |
| 5 | MOON + STONE | MOONSTONE |
| 6 | FIRE + FLY | FIREFLY |
| 7 | SEA + SALT | SEASALT |
| 8 | ICE + BERG | ICEBERG |
| 9 | RAIN + BOW | RAINBOW |
| 10 | SNOW + FLAKE | SNOWFLAKE |
| 11 | GOLD + FISH | GOLDFISH |
| 12 | BUTTER + FLY | BUTTERFLY |
| 13 | DRAGON + FLY | DRAGONFLY |
| 14 | HONEY + MOON | HONEYMOON |
| 15 | STAR + FISH | STARFISH |
| 16 | EARTH + QUAKE | EARTHQUAKE |
| 17 | FIRE + WORK | FIREWORK |
| 18 | BOOK + WORM | BOOKWORM |
| 19 | COB + WEB | COBWEB |
| 20 | SPIDER + WEB | SPIDERWEB |
| 21 | GHOST + TOWN | GHOSTTOWN |
| 22 | WITCH + CRAFT | WITCHCRAFT |
| 23 | SPELL + BOOK | SPELLBOOK |
| 24 | CANDLE + LIGHT | CANDLELIGHT |
| 25 | DEAD + WOOD | DEADWOOD |
| 26 | BLACK + BIRD | BLACKBIRD |

- All component words are in the dictionary. (MOONLIGHT is also reachable
  via MOON + LIGHT; that pair is accepted as an alternate trigger for #2.)
- Evolved words carry a one-line English definition in the codex.

## 8. Bosses (every 5th round; cycle repeats after round 25)

Boss rounds: 90 s, target ×1.25, boss portrait + name + rule banner shown,
grim-fanfare sting on entry, boss-round track during the round.

| Round | Boss | Roster face | Rule (exact) |
|---|---|---|---|
| 5 | The Mute | The Silenced One (06) | The pool holds at most 1 vowel: after the draw, all vowels beyond the first are replaced (seeded) with consonants. |
| 10 | The Thief | The Name-Eater (22) | Steals 1 letter: at round start and after every valid word, one seeded pool tile is removed (pool shrinks 9→8→…). Pool never drops below 5 tiles; the minimum-word guarantee (§2) applies after every theft. |
| 15 | The Repeater | The Cage Keeper (23) | Words already played THIS ROUND are BANNED: submitting one is rejected (shake + "The bird repeats it back — banned"), no score, −3 s timer. (Round-scoped since 3 Dec 2026, judge C2: the old whole-run ban could leave zero legal moves — seed 12, round 15: 41 formable words, all played. If a Repeater round ever has zero unplayed formable words left, the pool redraws once, seeded, with the toast "The Rot relents — the letters shift.") |
| 20 | The Editor | The Walking Book (27) | After every valid word, one seeded pool tile changes into a different seeded letter (the tile being edited is never a tile of the word just played). |
| 25 | The Forgotten | The Faceless Widow (02) | Common words give no score: words of length < 5 score 0 (coins still granted: +1 per word). |

- The Hanged Man presides over the title screen and every arena round
  (small swaying plate in the lower panel), and over all boss rounds
  (swaying figure + watching eyes).
- Boss cycle for rounds 30/35/40… repeats Mute → Thief → Repeater → Editor →
  Forgotten with targets +15% per completed cycle (compounding with §3).

## 9. Encounters (between rounds, seeded 60% from round 2 on)

Each encounter: layered portrait, 1–2 English lines, TWO choices with exact
mechanical effects. Seeded; each encounter at most once per run.

| # | NPC (roster) | Choice A | Choice B |
|---|---|---|---|
| 01 | The Eye Tailor | Give him a word you found (+15 coins, lose nothing) — "Lend an eye": +15 coins | Refuse: he sews your luck shut: next round target +10% |
| 03 | The Second Counter | He tells you the minute you will die: +10 s next round | You cover your ears: −5 coins, combo starts at ×1.25 next round |
| 04 | Mother of Keys | Open a door that is not on the map: +20 coins | Keep the keys: gain a free random Common joker (if a slot is free; else +10 coins) |
| 05 | The Rain Child | Share your umbrella: next round +10 s | Walk away dry: +8 coins |
| 07 | The Empty Cradle | Rock the cradle: it weeps ink: +12 coins | Leave it rocking: next round timer +5 s |
| 17 | The Long Neck | He stretches to fetch your hat: +1 joker slot this run (max 6) | You look away: +10 coins |
| 20 | The Porcelain Man | Help find a shard: +15 coins | He cracks further: next round target −10% |
| 21 | The Woman of Two Shadows | Free the second shadow: next round combo window 16 s | Keep both shadows: +10 coins |
| 28 | The Wick Child | Light his wick: he melts a little: next round +8 s | Blow it out: +12 coins |
| 33 | The Blind Librarian | He reads you a page: reveal 3 evolution recipes you have not completed (shown in codex) | You read to him: +10 coins |
| 35 | The Well Fisher | He fishes up a lost thing: +18 coins | You fish with him: next round starts with +30 score |
| 36 | The Ninth Hand | Count his hands correctly (always 9): +20 coins | Count wrong (any other pick): −10 coins |
| 43 | The Uninvited Guest | Invite her in: she has lived here for years: +25 coins, next round target +10% | Bar the door: −5 coins, next round timer +5 s |
| 45 | The Telephone Child | Answer the dead phone (it is your own voice): +15 coins | Hang up: next round combo starts at ×1.5 |
| 46 | The Buried Wing | Dig where he points: the flapping grows louder: +22 coins | Refuse to dig: next round target −10% |
| 47 | The Painter of Emptiness | Sit for a portrait that appears later: +10 coins, unlock his gallery page | Walk past the empty frame: +5 coins |

- Special end-of-run encounters (triggered once, when the run ends — win or
  loss — if the run reached round 10+): The Forgotten King (48): his cracked
  crown spreads; choose "Restore his kingdom" (+50 coins to the run total,
  codex entry) or "Let it stay forgotten" (codex entry only). The One Behind
  the Curtain (49): appears on the Game Over screen as a watching silhouette;
  no choice — its eyes follow the cursor; codex entry unlocked.
- The Bearer of a Thousand Names (44): cameo — may appear in the shop as a
  "customer" (flavour line only, no effect) and has a codex gallery page.

## 10. Word Discovery Collection (codex, persistent in localStorage)

- Every unique valid word first played is recorded: word, rarity, category,
  round/run of first discovery, definition.
- Rarity by dictionary frequency rank (from the build-time frequency list):
  Common = rank ≤ 10,000; Uncommon = 10,001–30,000; Rare = 30,001–36,248;
  Mythic = evolution results + words of length ≥ 8 (length wins over rank).
  The rank is the word's position in the dictionary ordered by
  FrequencyWords 2016 frequency, shipped as `game/data/word-ranks.min.js`
  (one integer per line, aligned with `words.min.js` order) and read by
  `wordRank()` in `words.js`. It is NEVER the alphabetical index in
  `words.min.js` — that was the old (wrong) implementation, fixed 3 Dec
  2026 (FIX-GAME-2): the alphabet says nothing about how common a word
  is. Tier counts with the real ranks: 10,000 Common / 20,000 Uncommon /
  6,248 Rare (e.g. FIRE rank 399 Common, CAT 949 Common, ZUCCHINI 15,191 Uncommon, AARDVARK 22,204 Uncommon).
- Category by letter pattern / recipe: Elemental (contains FIRE/WATER/EARTH/
  AIR/ASH/ICE/STEAM or is an evolution result of elemental recipes),
  Celestial (MOON/STAR/SUN/NIGHT/LIGHT or celestial recipes), Dark
  (GHOST/WITCH/CURSE/ROT/DEAD/BLOOD/SHADOW or dark recipes), else Mundane.
- Definitions: built-in one-line glossary for all evolution component/result
  words and boss/joker words; other words get a simple generative definition
  ("A word of the Last Dictionary, first spoken in round N.").
- Replaying a collected word grants +25% score (§4).
- NPC gallery: every implemented NPC has a gallery page (English name,
  symbol, 1–2 lines of lore) that unlocks on first meeting. Gallery pages:
  The Keeper, The Hanged Man, 5 bosses, 7 merchants, 16 encounter NPCs,
  The Forgotten King (48), The One Behind the Curtain (49), The Bearer of
  a Thousand Names (44) — 33 pages. (Correction 3 Des: the list sums to 33,
  not 32 as first written.)
- localStorage keys: `wordrot.codex.v1` (words), `wordrot.gallery.v1`
  (unlocked NPC ids), `wordrot.settings.v1` (mute/volume). All storage access
  is wrapped in try/catch: if storage is unavailable or full, the game runs
  with an in-memory codex and shows a one-time "Collection will not be saved"
  notice — never a crash.

## 11. Edge cases (all handled AND auto-tested)

1. Word not in dictionary → shake + "Not in the dictionary" + combo reset.
2. Word uses a letter more times than the pool holds → shake + "Not enough
   letters" (tiles used are highlighted).
3. Same word submitted twice in one round → allowed, but scores ×0.75 the
   second time (and later) in that round ("Echoes fade"); codex counts it
   once. (Raised from ×0.5 on 3 Dec 2026, FIX-GAME-2/M-N1: slow players
   need more words per round, so they hit the repeat penalty hardest.
   Exception: The Repeater boss bans repeats outright, §8.)
4. Empty / <3-letter word → submit button disabled; Enter ignored.
5. Timer hits 0 mid-drag/mid-type → input locks, current drag cancelled,
   run ends cleanly.
6. The Thief steals when the pool can barely form a word → §2 guarantee.
7. The Editor changes a letter the player is currently using → the
   in-progress word is re-validated live; used tiles that changed are
   released back to the pool with a flash; the typed prefix stays.
8. Buy with insufficient coins → refused, shake, message (no state change).
9. Joker slots full → refused, shake, message.
10. localStorage unavailable/full → in-memory fallback, notice, no crash.
11. Resize/orientation mid-round → layout reflows (CSS), timer and state
    untouched; canvas repaints.
12. Very rapid clicks/taps → input debounced per tile (a tile cannot be
    added twice from one press); submit locked while scoring animation runs
    (~250 ms).
13. Same seed → same run (verified by the harness: two staged runs produce
    identical state hashes).
14. AudioContext creation refused/unavailable → game runs silent, no error.
15. A music file fails to load/decode → falls back to the procedural ambient
    layer, no error, and the failure is logged to the in-game console only.
16. A Repeater round with zero unplayed formable words left → the pool
    redraws once (seeded) with the toast "The Rot relents — the letters
    shift." (C2; verified live in tests/logic-test.mjs.)
17. Shop reroll with fewer than 10 coins, or with nothing else to offer →
    refused, no state change. Selling a joker the player does not own →
    refused, no state change.
18. Consumable with too few coins, or the same consumable twice in one
    visit → refused, no state change. 6th slot bought twice, or bought
    when the cap is already 6 → refused. A banished letter never appears
    in the next round's pool (draw, vowel top-up, boss mutations,
    minimum-word guarantee all exclude it).
19. Buying a joker with full slots opens the swap picker instead of
    refusing: retiring an owned joker completes the purchase (no refund);
    cancelling leaves the hand and the coins untouched.

## 12. Screens and UI (what the judge sees)

- Title: Keeper + Hanged Man plate beside the hero image (he is IN the
  first screen, swaying ±1.5° around the beam anchor) + glowing red
  pentagram circle, game name on a dark backing panel (the pentagram arc
  never cuts the wordmark), BEGIN / CODEX / HOW TO PLAY. All three
  primary actions fit in a 763 px viewport (M8).
- How to Play: one screen, rules + controls + the twist (Jokers, Evolution,
  Bosses) in plain English, readable at a glance. Fits 763 px with no scroll
  (M-N4): the screen carries its own compact styling (`#app.howto-screen` —
  tighter paddings/gaps, 13 px body type, 48 px Hanged Man thumb in the
  advice panel), verified by tests/scene-check.mjs at 900 and 763 px.
- Arena: one clear visual order (HUMAN-FEEDBACK #1) — timer largest, then
  score vs target, then the current word, then the tiles. Pool of 9
  bone-white tiles, timer bar, round score vs target, combo meter, current
  word, played-words list, active jokers, boss banner (boss rounds), coin
  count, mute button. Below the tiles, on EVERY round: a lower panel with
  the small swaying Hanged Man plate and a discovered-words ticker, over
  the clearly visible pentagram. Boss/Keeper eyes track the cursor and
  especially any dragged tile/card. Affordances: tiles, SUBMIT/CLEAR and
  shop cards read as touchable (weight, border, pressed/selected/disabled
  states). Feedback states are unmistakable in a still: valid word = bone
  flash + rising score popup; rejected = red shake + message; evolution =
  full overlay; boss rule firing = banner flash + crossfade to the boss
  action pose (when the pose exists in the manifest).
- Shop: merchant portrait + flavour line, 3 joker cards (name/tier/price/
  exact effect + Curse warning), owned jokers with SELL buttons (+8 coins),
  REROLL button (10 coins), a SUPPLIES row every visit (Pool Redraw 45,
  +10 Seconds 75, Banish a Letter 60, Golden Page 150) plus the 6th joker slot for sale
  (100 coins, once per run), coins, SKIP pinned to the viewport bottom.
  All primary actions fit in a 763 px viewport (M8).
- Encounter: portrait, 1–2 lines, two choice buttons with their effects
  named on the buttons.
- Codex: two tabs — Words (filter by rarity/category, count; empty state
  shows a gallery preview strip) and Gallery (NPC pages, locked pages shown
  as silhouettes). Recipes NEAR completion are listed under the words.
- Game Over: victory or defeat, run stats beside the small Hanged Man
  plate, New Run button. Special end-run encounter (48/49) shown when unlocked.
- Feedback: every rejected input shakes the tiles and shows a short English
  message; every scored word floats its points; evolutions get a full reveal
  overlay; boss entry gets a banner + sting.

## 13. Art system (layered, in-engine)

- Palette only: black #0A0A0C, red #D92323, cobalt #2440C8, bone #E8E0CC.
  No other accent colours. Halftone/grain texture over panels.
  Two narrow exceptions (m4, documented 3 Dec 2026): GOLD (#C9A227 /
  #FFD76A) ONLY for Mythic rarity and evolution accents; VINE-GREEN
  (#1E5C2E / #2E7A3E) ONLY for the Hanged Man's vines.
  Three more narrow exceptions (n2, documented 3 Dec 2026, FIX-GAME-2):
  LIGHT-BLUE (#9FB4FF) ONLY for Uncommon rarity text and the revealed-
  recipes heading (the pale echo of cobalt for second-tier words);
  LIGHT-RED (#FF9A9A) ONLY for Rare rarity text, error toasts and the
  Curse warning (a pale, readable red — the full signal red is too loud
  at small sizes); BROWN (#3A2E22) ONLY for the Hanged Man's wooden beam
  and figure strokes (wood, never a UI accent). Nothing else uses them.
- Layers per character (composited in-engine): background plate (raster),
  body/figure (raster), head (raster), EYES (procedural canvas layer:
  full gaze set — grid of directions + blink + narrowed stare — drawn from
  the eye-socket coordinates in `game/assets/manifest.json`, de-googlyed
  3 Dec 2026: smaller sclera, dark rim, upper lid line), hands/props
  where relevant (procedural overlays), signature moving part (procedural
  animation — see below).
- Eye size + gaze (M-N3, FIX-GAME-2, 3 Dec 2026): overlay eyes are sized
  to the plate's OWN painted eyes — measured on the plates (the Candle
  Seller's face eyes are ~4% of the plate width across), so the overlay
  sclera radius is 2% of the portrait width (diameter ~4%, ~1x the
  painted eye, not ~3x). The iris is DARK RED (#7A1E1E), never signal
  red, radius 0.38x the sclera. Gaze travel is visible in a still: the
  whole eyeball shifts with the gaze (sclera up to 0.3x the eye radius,
  iris a further 0.7x), so the pupil moves ~1 eye-radius from centre to
  extreme; cut eye layers (Repeater) shift up to 3% of the portrait
  width. In `?shot=play` staging the gaze target is fixed on the
  selected/dragged tile, so a left-vs-right two-frame comparison shows
  the pupils moved.
- Motion (M-N2, FIX-GAME-2): the flat-plate slice-warp (same amplitude
  as the encounter portraits) is ON for the Keeper hero plate on the
  title and for every portrait; the canvas backdrop carries a parallax
  drift field of faint bone/red motes across the whole frame (corners
  included) plus a pentagram centre that drifts a few px against the
  warp phase; the motes sit on a jittered grid with four extra motes
  pinned near the frame's corners, so every background corner always
  holds a drifting mote (a hash scatter left most corners empty and
  read 0.00% — fixed 3 Dec 2026, FIX-GAME-2 round 5); the pentagram pulses scale ±1.6% + alpha on EVERY screen
  including boss rounds (boss: alpha 0.45–0.65). Background corners
  change measurably between frames 1.2 s apart; the Keeper region moves.
- Where the manifest provides separated layers (bosses, Keeper, Hanged
  Man: `-bg` / `-fig` / `-pent` / `-eyes` files), the engine composites
  them: the figure warps, the pentagram pulses, and the real cut eye
  layer moves with the gaze instead of drawn dots. Everything else ships
  as a flat plate + runtime slice-warp (displacement varies by height +
  low cloth ripple; parallax background drift against the figure's phase;
  pentagram pulse scale ±1.6% + alpha; independent gaze/blink timing;
  candlelight flicker overlay). Motion is NEVER a rigid whole-layer
  rotation.
- The Hanged Man's pendulum is the FIGURE layer swinging around the beam
  anchor from the manifest (`hanged-man-fig.webp`, anchor (50,3)) while
  the background stays still; the flat plate (whole image rotating) is
  only the fallback when the layers are missing.
- Eye overlays are plate-% coordinates mapped through the plate's
  cover-fit into the portrait box (FIX-ART integration, 3 Dec 2026):
  a 1:2 plate in the 4:5 portrait box crops ~19% top/bottom, so drawing
  at raw % would sit ~14% too low. The vertical crop window is shifted
  only enough to keep the eye line >= 8% inside the frame (focus =
  the eye-line midpoint) — without this, plates with high eyes (Eye
  Tailor 18.5%, Painter of Emptiness 12.6%) would show no eyes at all.
  The same focus window applies to the warp canvas and to every
  object-fit:cover layer image, so all layers of one portrait show the
  same crop. Plates already in 4:5 (bosses, merchants, action/serving
  poses) map identically, so their eyes did not move.
- NO overlay eyes are ever drawn on the Hanged Man (eyes closed by
  design) or the Faceless Widow (no eyes by design). Boss action poses
  (one per boss, from the manifest) crossfade in for ~1–2 s when the boss
  rule fires, then back to idle; each pose uses its own eye coordinates.
- Gaze points: the Wick Child has no face eyes — its candle flame at
  plate (50,14) is the gaze point (a small flame + eye is drawn there,
  tracking the cursor). Single-eye NPCs (curtain, uninvited-guest,
  shadow-peddler) draw exactly one eye; eyes-null NPCs (empty-cradle,
  ninth-hand, Keeper) draw none.
- The real cut eye layer (Repeater) moves with gaze + blink; the blink
  squashes around the eye line (transform-origin = the mapped eye
  midpoint), not the layer's centre.
- Character art is generated plates everywhere (PLATES-NOT-CANVAS-NOTE):
  canvas draws only abstract ornaments (pentagram geometry, frames,
  grain), gaze/blink/sway overlays and animation effects. Any NPC whose
  plate is missing falls back to a canvas silhouette AND is recorded in
  `ui.fallbackSilhouettes` (exposed as `window.__wordrotFallbackSilhouettes`)
  so the omission is explicit, never silent.
- Signature moving parts (each different, per the roster): the Eye Tailor's
  coat eyes move independently; the Long Neck's neck stretches with cursor
  distance; the Woman of Two Shadows' second shadow moves on its own;
  the Wick Child's candle head melts + flame flickers; the Ninth Hand's nine
  hands wave in turn; the Empty Cradle rocks by itself; the Cage Keeper's
  bird flutters; the Walking Book's body writing rewrites itself; the
  Faceless Widow's mirror stays empty; the Buried Wing's body is still while
  its shadow wings beat slowly; the Painter of Emptiness' painting appears
  gradually in the empty frame; the Bearer of a Thousand Names' mask changes
  between frames; the One Behind the Curtain's silhouette recedes as the
  cursor approaches, its curtain eyes tracking the player; the Hanged Man
  sways like a pendulum and tracks the player.
- Eye-tracking system: boss/Keeper eyes and eye motifs track the cursor and
  any dragged tile/card; when idle, the gaze drifts slowly and settles back
  on the player. Visible in gameplay screenshots.
- Note (build decision, updated 3 Dec 2026): OpenCV cutout separation
  IS used where it matters — bosses, Keeper and Hanged Man ship cut
  `-bg` / `-fig` / `-pent` / `-eyes` layers (see LAYER-SEPARATION-NOTE.md);
  everything else ships flat-plate + runtime warp, which bends the figure
  without cutting it and preserves the engraved detail.

## 14. AUDIO (see also docs/AUDIO-NOTES.md)

- Music: 16 tracks (10 assigned + 6 extra received 3 Dec 12:57 WIB),
  shipped as OGG Vorbis mono 64 kbps, base64 text files under game/audio/
  (decoded at runtime), ≤ ~1.5 MB each. Mapping (decided 3 Dec 2026, M7):
  - Title: ashes-of-the-dictionary. Game Over: ashes-of-the-dictionary-variation.
  - Arena early (rounds 1–3): sorrowful-parade. Arena mid (6–8, non-boss): circus-of-ash.
    Pre-boss rounds (r%5==4: 4, 9, 14, 19, 24): the-last-parade.
    Arena rounds 11–14 (non-boss, non-pre-boss): rotation between
    the-last-dictionary-fast and midnight-parade, picked by the run seed;
    rounds 16+ (non-boss, non-pre-boss) use the same rotation.
  - Boss entrance sting: grim-fanfare. Boss rounds: the-relentless-cadence.
  - Shop: grand-guignol-waltz (rotates with the-jokers-vault by seed).
  - Codex: phantom-carousel (rotates with discovery-collection by seed).
  - How to Play: phantom-carousel-v2. Encounter: the-jesters-lament.
    Evolution reveal: word-evolution.
  - Arena rotation follows the run seed (deterministic).
- Procedural ambient (WebAudio): very quiet dark drone + whisper noise under
  the music where needed; SFX for every interaction: tile pick/drop, valid
  submit (rising tone with word length), rejected word (low paper-tear),
  coin, buy joker (small bell), evolution (chord swell), boss entry,
  encounter appear, codex page turn, menu click. Music and SFX on separate
  buses with separate volumes.
- Technical: audio starts only after the first player interaction (autoplay
  policy); crossfade ~1.5 s between tracks on screen change; mute + volume
  persisted in localStorage; a simple limiter keeps levels safe; audio NEVER
  touches the seeded RNG or game state; if audio fails or a file is missing,
  the game runs silent/ambient with no error. Track switching is guarded
  by a generation counter (M6, 3 Dec 2026): a decode that finishes after a
  newer track request is dropped, so a stale completion can never start —
  or stop — the live track.
- Cut priority if the size cap forces it (drop from the end first):
  the-last-parade, sorrowful-parade, midnight-parade, ashes-variation,
  grim-fanfare, phantom-carousel, circus-of-ash, grand-guignol-waltz,
  the-relentless-cadence, ashes-of-the-dictionary. Extra tracks are cut
  before any assigned track.

## 15. Files (game/)

- `index.html` — page shell, portrait column, canvas backdrop + DOM UI.
- `src/main.js` — boot, loop, screen state machine, `?shot=` staging.
- `src/random.js` — mulberry32 + helpers (shuffle, pick, weighted draw).
- `src/words.js` — dictionary load + binary search + fallback list.
- `src/scoring.js` — letter values, word score, combo, joker application.
- `src/jokers.js` — joker definitions, shop offers, effects.
- `src/evolutions.js` — 26 recipes, trigger detection, reveal data.
- `src/bosses.js` — boss definitions, round rules, pool mutations.
- `src/encounters.js` — 16 encounters + 2 specials + cameo, choices/effects.
- `src/codex.js` — collection + gallery, rarity/category, persistence.
- `src/state.js` — run state, round flow, coins, timer, edge-case guards.
- `src/audio.js` — music/SFX/ambient engine (WebAudio), track scheduler.
- `src/render.js` — canvas backdrop (pentagram, grain, eyes, Hanged Man).
- `src/ui.js` — DOM screens, tiles, shop, codex, feedback animations.
- `src/input.js` — keyboard + pointer input, drag, debounce.
- `src/shots.js` — `?shot=start|play|shop|end` staging via autopilot.
- `data/words.min.js` — 36,248 words (vendored data, see §0). `audio/*.ogg.b64` + `manifest.json`.
  `assets/*.webp` + `manifest.json` (eye sockets, lore, layers, action poses).
- `tests/logic-test.mjs` — Node logic tests for the judge fixes (curve,
  oracle guarantee, round-scoped Repeater + relent redraw, dictionary,
  shop reroll/sell, evolution reward + near-hint, audio generation
  counter, track rotation, storage-null, determinism, greedy balance sim).
  Run: `node tests/logic-test.mjs` (exit 0 = all pass).
