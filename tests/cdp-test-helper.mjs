// tests/cdp-test-helper.mjs — shared headless-Chrome driver for the
// WORDROT browser tests (live-flow-test, scene-check). Spawns the local
// Chromium with remote debugging, connects over CDP with Node's built-in
// WebSocket (no dependencies), navigates file:// pages with
// --allow-file-access-from-files (the kit harness runs the same way).
// Usage: import { launchChrome, clickAt, clickButton } from './cdp-test-helper.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';

const CHROME = '/opt/meta-chromium/chrome';
export const GAME_URL = 'file:///home/hatch/workspace/makefun/wordrot-repo/game/index.html';

function getJson(port, path) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port, path }, (r) => {
      let d = '';
      r.on('data', (c) => d += c);
      r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

export async function launchChrome({ port = 9224, width = 500, height = 900 } = {}) {
  const profile = `/tmp/wordrot-test-chrome-${port}`;
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`,
    '--allow-file-access-from-files', '--no-sandbox', '--disable-gpu',
    // Hatch WebGL domain policy (required for this Chromium build to start;
    // same flags the platform's own launcher passes).
    '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
    `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const list = await getJson(port, '/json/list');
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* not up yet */ }
  }
  if (!target) { child.kill('SIGKILL'); throw new Error('Chrome did not start on port ' + port); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let msgId = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else events.push(m);
  };
  const send = (method, params = {}) => new Promise((res) => {
    const id = ++msgId;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.text + ' ' + (r.result.exceptionDetails.exception?.description || '') };
    return r.result?.result?.value;
  };
  const exceptions = [];
  const failedRequests = [];
  // Collect console exceptions + failed requests via the event stream.
  const pollEvents = () => {
    while (events.length) {
      const m = events.shift();
      if (m.method === 'Runtime.exceptionThrown') {
        exceptions.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || '').slice(0, 300));
      }
      if (m.method === 'Network.loadingFailed') failedRequests.push(m.params.errorText || 'loadingFailed');
      if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
        failedRequests.push(m.params.response.status + ' ' + m.params.response.url);
      }
    }
  };
  setInterval(pollEvents, 200).unref();
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const nav = async (url) => {
    await send('Page.navigate', { url });
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 250));
      if (await evalJs('document.querySelector("#app") && document.querySelector("#app").children.length > 0') === true) break;
    }
    await new Promise((r) => setTimeout(r, 700));
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    child, ws, send, evalJs, nav, sleep,
    exceptions, failedRequests,
    async close() { try { ws.close(); } catch {} try { child.kill('SIGKILL'); } catch {} },
  };
}

export async function clickAt(c, x, y) {
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await c.sleep(300);
}

// Click a <button> whose visible text matches (case-insensitive, substring).
export async function clickButton(c, text) {
  const r = await c.evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim().toUpperCase().includes(${JSON.stringify(text.toUpperCase())}));
    if (!b) return null;
    const q = b.getBoundingClientRect();
    return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
  })()`);
  if (!r) return false;
  await clickAt(c, r.x, r.y);
  return true;
}
