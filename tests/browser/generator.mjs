// The random generator page in the browser, with Tracery files in and out.
import { tok, sleep } from './cdp.mjs';
import { check, results, finish, theBrowser } from './common.mjs';
const b = await theBrowser(),
  g = await b.page(tok.gm);
await g.js("document.cookie='world=D;path=/'");
await g.go('/generator');
const clic = async (s) => {
    await g.js(`document.querySelector(${JSON.stringify(s)}).click()`);
    await sleep(300);
  },
  ric = () => g.js("document.querySelector('#recipe').value"),
  outcomes = () => g.js("[...document.querySelectorAll('#outcomes li > span')].map(x=>x.textContent)");
await clic('[data-mix="Names"]');
await g.typeIn(' of');
await clic('[data-mix="Places"]');
check('the pieces join up', (await ric()) === '{Names} of {Places}', await ric());
await clic('#combine button.strong');
await sleep(500);
let e = await outcomes();
check('five results', e.length === 5 && e.every((x) => /^.+ of .+$/.test(x)), e);
await g.js("document.querySelector('#outcomes').scrollIntoView()");
await g.photo('generator');
await clic('[data-outcome=show]');
await sleep(600);
check('shown to everyone', (await g.js('document.body.innerText')).includes(e[0]));
await g.go('/generator');
await clic('[data-how="~"]');
await clic('[data-mix="Names"]');
check('invented word', (await ric()) === '{~Names}', await ric());
await clic('[data-how="|"]');
await clic('[data-mix="Jobs"]');
await clic('[data-mix-dice="2d6"]');
check('an entry or nothing, and dice', (await ric()) === '{~Names} {Jobs|} {2d6}', await ric());
await clic('#combine button.strong');
await sleep(400);
await clic('[data-outcome=keep]');
await sleep(700);
check('set aside', (await g.js("document.querySelector('main').innerText")).includes('Set aside'));
check('the recipe stays written', (await ric()) === '{~Names} {Jobs|} {2d6}', await ric());
check('the other results stay', (await outcomes()).length >= 4, await outcomes());
if (!(await outcomes()).length) {
  await clic('#combine button.strong');
  await sleep(400);
}
await g.js("document.querySelector('#save-recipe [name=name]').value='Merchants'");
await clic('#save-recipe button');
await sleep(900);
check(
  'combination saved',
  await g.js("!![...document.querySelectorAll('main .card.purple strong')].find(x=>x.textContent==='Merchants')")
);
const T = {
  origin: ['#[h:#name#]story#', 'A \\#1 #animal.capitalize#'],
  story: '#h# met #h.capitalize#',
  name: ['ada', 'ida'],
  animal: ['fox', 'owl'],
  Names: ['x'],
};
await g.go('/generator');
await g.js(
  `document.querySelector('#tracery').open=true;document.querySelector('#tracery-text').value=${JSON.stringify(
    JSON.stringify(T)
  )}`
);
await clic('[data-tracery=import]');
await sleep(900);
const gen = (f) =>
  g.js(
    `fetch('/generate?n=20&f='+encodeURIComponent(${JSON.stringify(f)}),{headers:{'X-Yarnbard':'1'}}).then(r=>r.text())`
  );
let o = (await gen('{origin}')).split('\n').sort();
check(
  'Tracery imported',
  JSON.stringify(o) === JSON.stringify(['A #1 Fox', 'A #1 Owl', 'ada met Ada', 'ida met Ida']),
  JSON.stringify(o)
);
check('equal names get a number', (await gen('{Names 2}')) === 'x', await gen('{Names 2}'));
const f = await g.js(
  `(async()=>{let t;const c=URL.createObjectURL;URL.createObjectURL=x=>{t=x.text();return c.call(URL,x)};document.querySelector('[data-tracery=export]').click();await new Promise(r=>setTimeout(r,900));return t})()`
);
const j = JSON.parse(f);
check(
  'Tracery exported',
  j.animal?.join() === 'fox,owl' &&
    Object.values(j)
      .flat()
      .some((x) => x.includes('#name#') || x.includes('#animal.capitalize#')),
  f?.slice(0, 300)
);
await g.js("document.querySelector('#tracery').open=true;document.querySelector('#tracery-text').value='hello'");
await clic('[data-tracery=import]');
await sleep(300);
check('a wrong text says so', (await g.js('document.body.innerText')).includes('is not a Tracery file'));
check('errors in the browser', !b.err.filter((e) => !/status of 4/.test(e)).length, b.err.slice(0, 3).join('\n'));
finish(b, 'generator page');
