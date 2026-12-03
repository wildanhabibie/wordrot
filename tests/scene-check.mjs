// tests/scene-check.mjs — layout + console-error check for all staged scenes.
// Measures documentElement.scrollHeight vs viewport height at 500x900 and
// 500x763 for ?shot=start|play|shop|end|boss|encounter, plus console
// exceptions and failed requests. Exit 0 only if no scene scrolls and no
// console exceptions / failed requests.
// Run: node tests/scene-check.mjs
import { launchChrome, clickButton, GAME_URL } from './cdp-test-helper.mjs';

const SHOTS = ['start', 'play', 'shop', 'end', 'boss', 'encounter'];
let failures = 0;
for (const height of [900, 763]) {
  const c = await launchChrome({ port: 9225, width: 500, height });
  try {
    for (const shot of SHOTS) {
      await c.nav(`${GAME_URL}?shot=${shot}&seed=1`);
      await c.sleep(1200);
      const m = await c.evalJs(`(() => {
        const de = document.documentElement;
        return { docH: de.scrollHeight, vh: innerHeight,
          bottom: (() => { let b = 0; for (const e of document.querySelectorAll('#app > *')) { const r = e.getBoundingClientRect(); if (r.bottom > b) b = r.bottom; } return Math.round(b); })(),
          title: (document.querySelector('h2') || {}).textContent || document.title };
      })()`);
      const fits = m.docH <= m.vh;
      console.log(`${height}px shot=${shot}: docH=${m.docH} vh=${m.vh} bottom=${m.bottom} ${fits ? 'FITS' : 'SCROLLS'}`);
      if (!fits) failures++;
      if (shot === 'play') {
        // m-N2: the staged play frame's whisper line must be non-empty.
        const whisper = await c.evalJs(`(() => { const w = document.querySelector('#whisper'); return w ? w.textContent.trim() : null; })()`);
        console.log(`${height}px shot=play whisper: ${JSON.stringify(whisper)}`);
        if (!whisper) { console.log(`${height}px shot=play whisper EMPTY`); failures++; }
        // m-N3: target number as big as the score number.
        const sizes = await c.evalJs(`(() => { const s = document.querySelector('.score-num'); const t = document.querySelector('.target-num'); if (!s || !t) return null; return { score: getComputedStyle(s).fontSize, target: getComputedStyle(t).fontSize }; })()`);
        console.log(`${height}px shot=play score/target font sizes: ${JSON.stringify(sizes)}`);
        if (!sizes || sizes.score !== sizes.target) { console.log(`${height}px target size != score size`); failures++; }
      }
    }
    // How-to has no ?shot= staging: reach it live from the title.
    await c.nav(`${GAME_URL}?seed=1`);
    await c.sleep(800);
    await clickButton(c, 'HOW TO PLAY');
    await c.sleep(600);
    const hm = await c.evalJs(`({ docH: document.documentElement.scrollHeight, vh: innerHeight })`);
    console.log(`${height}px howto (live): docH=${hm.docH} vh=${hm.vh} ${hm.docH <= hm.vh ? 'FITS' : 'SCROLLS'}`);
    if (hm.docH > hm.vh) failures++;
    console.log(`${height}px console exceptions: ${c.exceptions.length ? JSON.stringify(c.exceptions.slice(0, 5)) : '0'}`);
    console.log(`${height}px failed requests: ${c.failedRequests.length ? JSON.stringify(c.failedRequests.slice(0, 5)) : '0'}`);
    if (c.exceptions.length) failures += c.exceptions.length;
    if (c.failedRequests.length) failures += c.failedRequests.length;
  } finally {
    await c.close();
  }
}
console.log(failures === 0 ? 'SCENE-CHECK: ALL PASS' : `SCENE-CHECK: ${failures} FAILURE(S)`);
process.exit(failures ? 1 : 0);
