// What the browser checks share: counting the results and acting on a page as a person would.
import { open, tok, sleep } from './cdp.mjs';

export const J = JSON.stringify;
export const results = { passed: 0, failed: 0 };

export function check(name, good, note = '') {
  results[good ? 'passed' : 'failed']++;
  if (!good) console.log('FAIL', name, note);
}

/** Prints the total, closes the browser and ends the script, with an error if a check failed. */
export function finish(browser, what, note = '') {
  console.log(`${what}: ${results.passed} passed, ${results.failed} failed`, note);
  browser.close();
  process.exit(results.failed ? 1 : 0);
}

let browser;
export const theBrowser = async () => (browser ??= await open());

/** A new page where the Game Master is in the given world. */
export async function asGm(world, width = 1440, height = 900) {
  const page = await (await theBrowser()).page(tok.gm, width, height);
  await page.js(`document.cookie='world=${world};path=/'`);
  return page;
}

export const valueOf = (page, selector) => page.js(`document.querySelector(${J(selector)})?.value`);
export const leaveField = (page) => page.js('document.activeElement?.blur()');

/** Replaces the content of a field, as if it had been typed. */
export const write = (page, selector, text) =>
  page.js(`(() => {
    const field = document.querySelector(${J(selector)});
    if (!field) return false;
    field.focus();
    field.select?.();
    document.execCommand('insertText', false, ${J(text)});
    return true;
  })()`);

export const pressKey = (page, key, extra = '') =>
  page.js(`(() => {
    const event = new KeyboardEvent('keydown', { key: ${J(key)}, bubbles: true, cancelable: true${extra} });
    (document.activeElement || document.body).dispatchEvent(event);
    return event.defaultPrevented;
  })()`);

/** Sends a command to the server from the page. */
export const send = (page, values) =>
  page.js(`(async () => {
    const answer = await post('/action', new URLSearchParams(${J(values)}));
    return answer.status + ' ' + (await answer.text());
  })()`);

/** Waits until the expression is true in the page. */
export async function waitFor(page, expression, limit = 4000) {
  for (let t = 0; t < limit; t += 150) {
    try {
      if (await page.js(`!!(${expression})`)) return true;
    } catch {}
    await sleep(150);
  }
  return false;
}
