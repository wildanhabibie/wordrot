# Judge upgrade addendum (from Pip, main chat, 2026-12-03 13:31 WIB)

Wildan supplied a simulation-judge framework from a friend and ordered: adopt every feature our judge spec (brief step 8) does NOT already have. The addenda below are BINDING for the simulator-judge phase and the JUDGE REPORT. Our existing spec already covers: multi-strategy full-run playthroughs, run-length/economy/boss-spike analysis, runtime-error capture, screenshot text-overflow checks, audio checks, severity-ranked findings with evidence, the fix-and-rerun loop, and the no-submit-while-critical gate. ADD the following:

## A. Fuzzing bot (friend's point 2)
Beyond the strategy bots, run a dedicated random-input fuzzer: random tile taps/drags (including outside the board and mid-animation), invalid and over-long words, empty submits, shop spam-clicks, rapid screen switching, timer-edge inputs. Goal: softlocks, dead states, unhandled exceptions. Every fuzz crash/softlock is a CRITICAL finding with the exact input sequence logged for reproduction.

## B. Vision-model visual assessment (point 3)
The judge must LOOK at screenshots, not only measure them: the 4 dossier screenshots plus boss-round, shop, codex, encounter and game-over captures get a visual pass — layout sanity, text legibility at phone size, overlapping UI, broken/misaligned sprites (including the eye overlays — see EYE-COORDS-NOTE.md), plates that clash with the locked art style. Visual findings enter the report with the screenshot as evidence.

## C. Spec-conformance matrix (point 4)
Build a feature checklist FROM docs/MECHANICS.md (every numbered mechanic: scoring formula, combo, each Joker, each evolution class, each boss rule, encounters, endings, audio assignments) and verify each one IN PLAY — triggered and observed in game state/output, not merely present in code. The report includes the matrix: feature → verified-in-play (evidence) / failed / untestable-with-reason. Any "present in code but not functioning in play" is CRITICAL (see F).

## D. Performance pass (point 6)
Measure and report: arena FPS under animation load (headless Chromium), first-load time to interactive title, memory footprint after 3 consecutive runs, and input latency (tap → tile response). Report numbers against sane budgets (e.g. ≥30 FPS arena, load ≤3 s on the harness machine); overruns are MAJOR findings.

## E. Fun indicators, quantified (point 7)
In addition to run-length distribution: difficulty curve (target attainment rate per round across strategies), estimated session length of a full run, rounds-to-first-loss distribution for a random bot vs a greedy bot, and the number of DISTINCT winning strategies observed (a game only one strategy can win is a balance finding).

## F. Blind judging + anti-hardcode probes (point 8)
- The judge derives its expectations from docs/MECHANICS.md and the roster/story files ONLY. It must not read the game code's comments, the builder's claims, or this build log's self-assessments as evidence; verdicts come from observed play (DOM state, screenshots, audio scheduling logs).
- Hidden probes: the judge script contains assertions the game cannot see coming because they are computed from the spec at judge time — e.g. exact expected score for a scripted word under a scripted pool with a specific Joker active; The Thief actually removing a letter on the boss round; The Repeater actually rejecting a repeated word; an ending actually triggering under its stated conditions. A feature that displays but does not function fails here and is CRITICAL.

## G. Weighted rubric in the report (point 9)
In addition to severity-ranked findings, the JUDGE REPORT ends with a rubric score, each line backed by the evidence gathered above:
- Function (conformance + stability): 40%
- Visual (vision pass + style lock): 20%
- Balance (economy, boss spikes, strategy variety): 20%
- Performance: 10%
- Fun indicators: 10%
State the total and the weakest line explicitly. The submit gate stays as briefed: no critical findings, regardless of the rubric total; a rubric line under 50% is treated as at least MAJOR.
(Pairwise A/B comparison from the friend's list is noted but not applicable — single entry; iteration-over-iteration comparison inside the fix loop covers its spirit.)

## H. The judge judges AS WILDAN — a designer's eye, protests included (added 2026-12-03 14:29 WIB, Wildan's direct order)
Wildan is a trained designer/animator (animation school; Adobe; Godot) and a relentless detail critic. The simulator-judge is his STAND-IN and must inspect like him — including his bluntness. Politeness is not a virtue in the report; specificity is. The visual pass must check, screen by screen, and name the exact element + the exact offense for each finding:
- **Alignment & grid**: elements off the shared grid, uneven gaps, margins that differ between screens without reason, anything a few pixels off its siblings.
- **Spacing & rhythm**: cramped groups vs empty voids on the same screen; inconsistent padding inside cards/buttons; the dead-space problem already flagged.
- **Typography**: hierarchy (one clear primary per screen), letterspacing consistency, line-height, orphaned words, text touching or crowding art, contrast against the background at every size used.
- **Composition & balance**: where the eye lands first vs where it should; visual weight left/right; the pentagram and character presence balanced against the UI, never fighting it.
- **Color discipline**: ONLY bone/red/cobalt on black — any stray hue, any gradient that smells of generic AI purple/blue, any element whose red differs from the signal red.
- **Texture & style consistency**: halftone/grain present everywhere or deliberately absent; no flat vector-looking element sitting among engraved art; plates and UI frames in one print language.
- **Affordance & states**: buttons that don't look pressable, selected/hover/disabled states missing or ambiguous, tap targets too small, feedback states invisible in a still screenshot.
- **Motion (from staged captures/GIFs where available)**: rigid cutout motion, lockstep movement, frozen backgrounds = defects (see LAYER-SEPARATION-NOTE.md motion standard).
Findings from this section are reported in Wildan's register: short, exact, annoyed where annoyance is earned — e.g. "SUBMIT sits 6px lower than CLEAR; the row is crooked." A MAJOR severity is appropriate for any placement defect he would catch in one glance.
