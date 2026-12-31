import { spawn } from 'node:child_process';
import fs from 'node:fs';
const P = process.env.PORT || '8140',
  C = +P + 1300;
export const T = process.env.T || '/tmp/yarnbard-tests',
  B = 'http://127.0.0.1:' + P;
export const tok = JSON.parse(fs.readFileSync(T + `/tok-${P}.json`));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open() {
  const p = spawn(
    'chromium',
    [
      '--headless=new',
      '--remote-debugging-port=' + C,
      '--user-data-dir=' + T + '/chr' + P,
      '--no-first-run',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  // If the check is stopped by a timeout the browser closes too, otherwise it disturbs the next one.
  process.on('SIGTERM', () => {
    p.kill();
    process.exit(143);
  });
  let u;
  for (let i = 0; i < 40 && !u; i++) {
    await sleep(250);
    try {
      u = (await (await fetch(`http://127.0.0.1:${C}/json/version`)).json()).webSocketDebuggerUrl;
    } catch {}
  }
  const ws = new WebSocket(u);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const att = new Map(),
    err = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const a = att.get(d.id);
      att.delete(d.id);
      d.error ? a[1](new Error(d.error.message)) : a[0](d.result);
    } else if (d.method === 'Runtime.exceptionThrown')
      err.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error')
      err.push(d.params.entry.text + ' ' + (d.params.entry.url || ''));
    else if (d.method === 'Page.javascriptDialogOpening')
      inv('Page.handleJavaScriptDialog', { accept: true }, d.sessionId);
  };
  const inv = (method, params = {}, sessionId) =>
    new Promise((a, b) => {
      const id = ++n;
      att.set(id, [a, b]);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  async function page(token, w = 1280, h = 860) {
    const { browserContextId } = await inv('Target.createBrowserContext');
    const { targetId } = await inv('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId: s } = await inv('Target.attachToTarget', { targetId, flatten: true });
    for (const m of ['Page', 'Runtime', 'Log']) await inv(m + '.enable', {}, s);
    await inv('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s);
    const o = {
      js: async (e) => {
        const r = await inv('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }, s);
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
        return r.result.value;
      },
      go: async (u) => {
        await inv('Page.navigate', { url: B + u }, s);
        await sleep(700);
      },
      photo: async (f, whole) => {
        const r = await inv('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!whole }, s);
        fs.writeFileSync(T + '/' + f + '.png', Buffer.from(r.data, 'base64'));
      },
      btn: async (key, mod = 0) => {
        for (const type of ['keyDown', 'keyUp'])
          await inv(
            'Input.dispatchKeyEvent',
            {
              type,
              key,
              code: key,
              modifiers: mod,
              windowsVirtualKeyCode: key === 'ArrowDown' ? 40 : key.toUpperCase().charCodeAt(0),
            },
            s
          );
      },
      btnActual: async (key, k) => {
        await inv(
          'Input.dispatchKeyEvent',
          { type: 'keyDown', key, code: key, windowsVirtualKeyCode: k, text: key === 'Enter' ? '\r' : '' },
          s
        );
        await inv('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: k }, s);
      },
      mouse: async (x, y) => {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
          await inv(
            'Input.dispatchMouseEvent',
            { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 },
            s
          );
      },
      typeIn: (t) => inv('Input.insertText', { text: t }, s),
      measure: (w, h) =>
        inv('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s),
    };
    if (token) await o.go('/enter?t=' + token);
    return o;
  }
  return {
    page,
    err,
    close: () => {
      ws.close();
      p.kill();
    },
  };
}
