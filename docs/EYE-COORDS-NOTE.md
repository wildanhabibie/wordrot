# Eye-coordinate verification note (from Pip, main chat, 2026-12-03 13:31 WIB)

While making a motion test in the main chat, the manifest eye coordinates for **boss-thief.webp (The Name-Eater)** proved WRONG against the actual plate: manifest says left {x:41, y:38}, right {x:57, y:38} (%), but the mask's real eye holes sit at approximately **left {x:45.7, y:33.6}, right {x:55.7, y:33.6}** (%) — the manifest values place the overlay eyes on the hood cloth below the chin, where they read as two blue buttons.

Action for the build/judge phase:
- Correct boss-thief's eye coordinates in game/assets/manifest.json to the values above (fine-tune against the plate).
- VERIFY every other plate's eye coordinates against its actual plate before wiring the gaze overlays (the judge's screenshot checks should include one close look at each boss's eyes). Any plate whose coordinates are off by more than ~2% gets corrected the same way.
- The motion test built from the corrected coordinates is at ~/workspace/wordrot/motion-name-eater.gif (outside the repo) if a reference is needed.
