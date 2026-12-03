# WORDROT — Audio Notes

Music for WORDROT: The Last Dictionary. All 16 tracks are original music by
Wildan, made with Google Flow / Lyria. This document is the binding record of
the track-to-screen mapping, the encoding, and the playback design the game
implements.

## Track mapping

| Track (source WAV) | Screen / moment | Duration | OGG bytes | b64 bytes |
|---|---|---|---|---|
| ashes-of-the-dictionary.wav | Title screen | 173.06 s | 1,328,670 | 1,771,560 |
| ashes-of-the-dictionary-variation.wav | Game over | 176.86 s | 1,268,447 | 1,691,264 |
| sorrowful-parade.wav | Arena, early rounds (1–3) | 150.66 s | 1,186,035 | 1,581,380 |
| circus-of-ash.wav | Arena, mid rounds (6–8, non-boss) | 149.63 s | 1,161,530 | 1,548,708 |
| midnight-parade.wav | Arena, rounds 11–14 rotation (with the-last-dictionary-fast) | 144.89 s | 1,122,916 | 1,497,224 |
| the-last-parade.wav | Arena, pre-boss rounds (4, 9, 14, 19, 24) | 179.78 s | 1,380,101 | 1,840,136 |
| the-last-dictionary-fast.wav | Arena, rounds 11+ rotation (with midnight-parade) | 147.27 s | 1,098,094 | 1,464,128 |
| grim-fanfare.wav | Boss entrance (stinger into boss round) | 157.22 s | 1,190,846 | 1,587,796 |
| the-relentless-cadence.wav | Boss rounds (5, 10, 15, 20, 25) | 149.38 s | 1,181,798 | 1,575,732 |
| grand-guignol-waltz.wav | Shop | 177.27 s | 1,282,986 | 1,710,648 |
| the-jokers-vault.wav | Shop, alternate rotation | 146.83 s | 1,118,767 | 1,491,692 |
| phantom-carousel.wav | Codex | 171.29 s | 1,285,167 | 1,713,556 |
| discovery-collection.wav | Codex, secondary rotation | 181.39 s | 1,370,647 | 1,827,532 |
| the-jesters-lament.wav | Encounter screen | 170.34 s | 1,272,663 | 1,696,884 |
| word-evolution.wav | Evolution-reveal overlay (plays over the arena track, then returns) | 153.73 s | 1,209,468 | 1,612,624 |
| phantom-carousel-v2.wav | How-to-play screen | 171.29 s | — (shared) | — (shared) |

Shipped payloads: **15 unique OGG files** + 15 `.ogg.b64` files + `manifest.json`.
Total shipped base64: **24,610,864 bytes (24.61 MB / 23.47 MiB)** — inside the
~26 MB budget. Total OGG: 18,458,135 bytes. Total music: ~2,601 s (~43 min).

### phantom-carousel-v2 note

`phantom-carousel-v2.wav` is **byte-identical** to `phantom-carousel.wav`
(same MD5: `1f1ee19186974c78bb8af5c16be848f1`), and the decoded PCM of both
encodings is identical (the two OGG containers differ only in the random Ogg
stream serial number). No separate payload is shipped for it: the how-to-play
screen reuses `phantom-carousel.ogg.b64` (see `duplicate_of` in
`manifest.json`). This dedup is what keeps the total under budget with zero
content loss — no track was cut.

## Encoding

- Source: WAV, `~/workspace/wordrot/music/` (16 files, ~29–36 MB each).
- Codec: OGG Vorbis (`libvorbis`), **mono (`-ac 1`), 64 kbps (`-b:a 64k`)**.
- Fades: **1.5 s fade-in at the start, 1.5 s fade-out at the end**
  (`afade=t=in:st=0:d=1.5, afade=t=out:st=<duration-1.5>:d=1.5`), so each
  track loops smoothly. Content was not trimmed — durations are unchanged.
- No track exceeded the ~1.5 MB threshold, so **no 48 kbps re-encode** was
  needed (largest OGG: `the-last-parade.ogg`, 1,380,101 bytes).
- Base64: `base64 -w 0` — **single line, no wrapping**. The game decodes at
  runtime with `AudioContext.decodeAudioData` (base64 → ArrayBuffer →
  decode). The `.ogg` files are kept in the repo as the human-auditable
  reference; the `.ogg.b64` files are what the game loads (the GitHub push
  route available to this project is text-only).
- Toolchain: ffmpeg 8.1.2 / ffprobe, libvorbis.

### Verification (round-trip, all 15 payloads)

Every `.ogg.b64` was decoded back to `.ogg` and probed: decoded bytes are
**md5-identical to the encoded OGG**, and decoded duration matches the source
WAV duration exactly (0.000 s difference, tolerance was 0.5 s). 15/15 PASS.
Verification script output is kept at `/tmp/wordrot-audio/rt/verify-results.json`
(working scratch; the manifest is the durable record).

## Playback design (to be implemented in game code)

- **Start policy:** audio starts only after the player's first interaction
  (autoplay policy). Before that, the game is silent — never an error.
- **Crossfade:** 1.5 s crossfade between tracks on screen change (outgoing
  track fades out while the incoming fades in, ~1–2 s window). The 1.5 s
  baked-in fades at each track's ends make the loop point smooth; the
  crossfade handles the screen-change seam.
- **Generation counter (M6, 3 Dec 2026):** every `playScreen` request takes
  a generation token; any async decode that finishes after a newer request
  is dropped, and a stale completion can never start — or stop — the live
  track. Rapid screen changes always end on the newest track.
- **Looping:** each screen track loops until the screen changes. A track that
  ends mid-screen restarts from its beginning (its fade-in makes the restart
  inaudible as a cut).
- **Buses:** music and SFX run on **separate buses with separate volume
  controls**. Mute is a single toggle that silences both; the mute state is
  persisted in `localStorage` (`wordrot-muted`) and restored on load.
- **SFX (procedural WebAudio, by Pip):** tile pick/release, valid-word submit
  (rising pitch with word length), rejected word (low paper-tear), coin,
  Joker purchase (small bell), evolution (chord swell), boss entrance,
  encounter appearance, codex page turn, menu click. A very quiet procedural
  drone/whisper layer sits under the music where a screen has no track.
- **Fallbacks:** if a music payload fails to decode or is missing, the game
  falls back to the procedural ambient layer and keeps running silently —
  never an error, never a broken state. If `AudioContext` cannot be created
  or is refused by the browser, the game runs silent with no error.
- **Determinism:** audio NEVER touches the seeded RNG or game state. The one
  exception is the arena track rotation, which is derived from the run seed
  and is therefore part of the deterministic state (same seed → same track
  order). Screen changes, crossfades, mute, and volume are presentation-only
  and do not affect harness output or screenshots.

### Arena rotation (seeded, deterministic)

Arena music rotates with the round, chosen from the run seed. Decided
3 Dec 2026 (judge M7 — the code and both docs now state exactly this):

- Rounds 1–3: `sorrowful-parade` (early)
- Round 4, 9, 14, 19, 24 (round before a boss): `the-last-parade` (pre-boss)
- Rounds 5, 10, 15, 20, 25 (boss): `grim-fanfare` entrance → `the-relentless-cadence`
- Rounds 6–8 (mid, non-boss): `circus-of-ash`
- Rounds 11–14 and 16+ (non-boss, non-pre-boss): rotation between
  `the-last-dictionary-fast` and `midnight-parade`, picked by the run seed
  (`(seed + round) % 2 === 0` → fast, else midnight)
- Shop: `grand-guignol-waltz`, alternating with `the-jokers-vault` per visit (seeded)
- Codex: `phantom-carousel`, alternating with `discovery-collection` per visit (seeded)
- Evolution reveal: `word-evolution` overlays the arena track once, then the arena track resumes
- Encounter: `the-jesters-lament` for the encounter screen, then back to the previous track

## Priority cut order (if a future size limit forces cuts)

Cut from the END of this list first; the 6 extra tracks go before any
assigned track. No cuts were needed for this delivery.

1. phantom-carousel-v2 (already deduped — shares phantom-carousel; cutting it
   costs nothing, it is only a manifest mapping)
2. discovery-collection (codex secondary)
3. word-evolution (evolution overlay; fall back to a procedural chord swell)
4. the-jesters-lament (encounter; fall back to arena track + SFX)
5. the-jokers-vault (shop alternate; shop keeps grand-guignol-waltz)
6. the-last-dictionary-fast (late-arena rotation; late rounds keep midnight-parade)
7. the-last-parade (assigned)
8. sorrowful-parade (assigned)
9. midnight-parade (assigned)
10. ashes-of-the-dictionary-variation (assigned)
11. grim-fanfare (assigned)
12. phantom-carousel (assigned)
13. circus-of-ash (assigned)
14. grand-guignol-waltz (assigned)
15. the-relentless-cadence (assigned)
16. ashes-of-the-dictionary (assigned — title theme, cut last)
