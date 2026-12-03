// tests/live-flow-test.mjs — C4 regression test (live round-clear flow).
// Drives the REAL game headlessly through real clicks (no ?shot= staging):
//   BEGIN -> play words to clear round 1 -> assert the SHOP renders
//   -> SKIP (or encounter choice) -> assert round-2 arena renders
//   -> play words to clear round 2 -> assert the SHOP renders again.
// Fails on the pre-fix build (the shop never renders after a live clear;
// the arena goes stale and input dies) and passes after the C4 fix.
// Run: node tests/live-flow-test.mjs [seed]   (exit 0 = pass)
import fs from 'node:fs';
import { launchChrome, clickAt, clickButton, GAME_URL } from './cdp-test-helper.mjs';

const SEED = parseInt(process.argv[2] || '1', 10);
const WORDS = fs.readFileSync(new URL('../game/data/words.min.js', import.meta.url), 'utf8')
  .trim().split('\n').map((s) => s.trim().toUpperCase());
const VALUES = { A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1, D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4, K: 5, J: 8, X: 8, Q: 10, Z: 10 };
function canForm(w, pool) {
  const c = {};
  for (const ch of pool) c[ch] = (c[ch] || 0) + 1;
  for (const ch of w) { if (!c[ch]) return false; c[ch]--; }
  return true;
}
function bestWord(pool, played) {
  let best = null, bs = -1;
  for (const w of WORDS) {
    if (w.length < 3 || played.has(w) || !canForm(w, pool)) continue;
    const s = [...w].reduce((a, ch) => a + (VALUES[ch] || 0), 0) * w.length;
    if (s > bs) { bs = s; best = w; }
  }
  return best;
}

const log = [];
const say = (s) => { log.push(s); console.log(s); };
let failures = 0;
const check = (name, cond, extra = '') => {
  say((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : ''));
  if (!cond) failures++;
};

const c = await launchChrome({ port: 9224, width: 500, height: 900 });
try {
  await c.nav(`${GAME_URL}?seed=${SEED}`);
  check('title renders', await c.evalJs(`document.body.innerText.includes('WORDROT')`) === true);
  check('BEGIN clicked', await clickButton(c, 'BEGIN') === true);
  await c.sleep(800);

  async function arenaState() {
    return c.evalJs(`(() => {
      const tiles = [...document.querySelectorAll('.tile')].map((t) => t.textContent.trim());
      const txt = document.body.innerText;
      const m = txt.match(/SCORE\\s+(\\d+)\\s*\\/\\s*TARGET\\s+(\\d+)/);
      const cc = txt.match(/COINS\\s+(\\d+)/);
      return { tiles, score: m ? +m[1] : null, target: m ? +m[2] : null,
        coins: cc ? +cc[1] : null,
        round: (txt.match(/ROUND\\s+(\\d+)/) || [])[1] || null,
        hasShop: txt.includes('THE SHOP'), hasTiles: !!document.querySelector('#tiles'),
        played: [...document.querySelectorAll('.played-word')].map((e) => e.textContent.trim()),
        hasEvo: !!document.querySelector('.evolution-overlay'),
        hasEncounter: txt.includes('A STRANGER') };
    })()`);
  }

  async function dismissEvolution() {
    const has = await c.evalJs(`!!document.querySelector('.evolution-overlay')`);
    if (has) { await clickButton(c, 'CONTINUE'); await c.sleep(400); }
  }

  // Play words (real tile clicks + SUBMIT) until the round target is met.
  async function clearRound(roundNo) {
    const played = new Set();
    for (let attempt = 0; attempt < 14; attempt++) {
      await dismissEvolution();
      const st = await arenaState();
      if (st.hasShop) return { cleared: true, state: st, attempts: attempt };
      if (!st.hasTiles) return { cleared: false, state: st, attempts: attempt, why: 'no tiles (not arena)' };
      if (st.score != null && st.target != null && st.score >= st.target) {
        await c.sleep(600);
        return { cleared: true, state: await arenaState(), attempts: attempt };
      }
      const w = bestWord(st.tiles, played);
      if (!w) return { cleared: false, state: st, attempts: attempt, why: 'no formable word' };
      played.add(w);
      say(`  round ${roundNo}: playing ${w} (pool ${st.tiles.join('')}, score ${st.score}/${st.target})`);
      const used = new Set();
      for (const ch of w) {
        const pos = await c.evalJs(`(() => {
          const tiles = [...document.querySelectorAll('.tile')];
          const used = new Set(${JSON.stringify([...used])});
          const t = tiles.find((el) => el.textContent.trim() === ${JSON.stringify(ch)} && !used.has(+el.dataset.idx));
          if (!t) return null;
          const r = t.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2, idx: +t.dataset.idx };
        })()`);
        if (!pos) { say('  tile not found for ' + ch); break; }
        used.add(pos.idx);
        await clickAt(c, pos.x, pos.y);
      }
      await clickButton(c, 'SUBMIT');
      await c.sleep(700);
    }
    return { cleared: false, state: await arenaState(), attempts: 14, why: 'attempts exhausted' };
  }

  // --- Round 1 ---
  const r1 = await clearRound(1);
  say(`round 1 clear: ${JSON.stringify({ cleared: r1.cleared, attempts: r1.attempts, why: r1.why || '', score: r1.state.score, target: r1.state.target, coins: r1.state.coins, hasShop: r1.state.hasShop })}`);
  await c.sleep(1000);
  const s1 = await arenaState();
  check('C4 round-1 clear renders the shop', s1.hasShop === true && !s1.hasTiles,
    `hasShop=${s1.hasShop} hasTiles=${s1.hasTiles} score=${s1.score}/${s1.target} coins=${s1.coins}`);
  check('C4 shop shows joker cards', (await c.evalJs(`document.querySelectorAll('.joker-card').length`)) >= 1);
  check('C4 shop shows SKIP button', await c.evalJs(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('SKIP'))`) === true);

  // --- Shop -> round 2 (encounter may intervene, 60% from round 2 on) ---
  let skipped = await clickButton(c, 'SKIP');
  check('C4 SKIP clicked', skipped === true);
  await c.sleep(900);
  let s2 = await arenaState();
  if (s2.hasEncounter) {
    say('encounter rolled after round 1 — choosing first option');
    const chose = await clickButton(c, '—'); // choice buttons contain ' — ' + desc; fall back below
    if (!chose) {
      // Click the first .choice-btn directly.
      const pos = await c.evalJs(`(() => { const b = document.querySelector('.choice-btn'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      if (pos) await clickAt(c, pos.x, pos.y);
    }
    await c.sleep(900);
    s2 = await arenaState();
  }
  check('C4 round-2 arena renders after shop', s2.hasTiles === true && String(s2.round) === '2',
    `round=${s2.round} hasTiles=${s2.hasTiles}`);

  // --- Codex BACK from the arena returns to the arena (not the title) ---
  check('codex opens from arena', await clickButton(c, 'CODEX') === true);
  await c.sleep(600);
  check('codex screen shows', await c.evalJs(`document.body.innerText.includes('THE CODEX')`) === true);
  check('BACK clicked from codex', await clickButton(c, 'BACK') === true);
  await c.sleep(600);
  const s2b = await arenaState();
  check('C4 codex BACK returns to the arena, not the title', s2b.hasTiles === true && String(s2b.round) === '2',
    `round=${s2b.round} hasTiles=${s2b.hasTiles} hasShop=${s2b.hasShop}`);

  // --- Round 2 clear -> shop again ---
  const r2 = await clearRound(2);
  say(`round 2 clear: ${JSON.stringify({ cleared: r2.cleared, attempts: r2.attempts, why: r2.why || '', score: r2.state.score, target: r2.state.target, hasShop: r2.state.hasShop })}`);
  await c.sleep(1000);
  const s3 = await arenaState();
  check('C4 round-2 clear renders the shop again', s3.hasShop === true && !s3.hasTiles,
    `hasShop=${s3.hasShop} hasTiles=${s3.hasTiles}`);

  if (c.exceptions.length) say('console exceptions during live flow: ' + JSON.stringify(c.exceptions.slice(0, 5)));
  if (c.failedRequests.length) say('failed requests during live flow: ' + JSON.stringify(c.failedRequests.slice(0, 5)));
} finally {
  await c.close();
}
console.log(failures === 0 ? 'LIVE-FLOW-TEST: ALL PASS' : `LIVE-FLOW-TEST: ${failures} FAILURE(S)`);
process.exit(failures ? 1 : 0);
