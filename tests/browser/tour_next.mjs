// The tour taken by pressing only "Next". A text is typed only when the button is off.
import { tok, sleep, T } from './cdp.mjs';
import { check, finish, theBrowser } from './common.mjs';
const b = await theBrowser(),
  g = await b.page(tok.gm, +(process.env.L || 1360)),
  ITALIAN = process.env.LANGUAGE === 'it';
await g.go('/worlds');
if (ITALIAN) {
  await g.js("document.cookie='language=it;path=/'");
  await g.go('/worlds');
}
const st = () =>
  g
    .js(
      `(()=>{const S=JSON.parse(localStorage.getItem('tour')||'null'),f=document.querySelector('#tour'),a=f?.querySelector('[data-tour=next],[data-tour=end],[data-tour=take]');
 return {n:S?.n,t:f?.querySelector('h2')?.textContent,btn:a?.dataset.tour,off:a?.disabled,m:f?.querySelector('.missing')?.textContent||'',u:location.pathname+location.search,opened:[...document.querySelectorAll('main details[open][id]')].map(x=>x.id).join()}})()`
    )
    .catch(() => null);
const put = (s, t) =>
  g.js(
    `(()=>{const e=${s};e.focus();e.value=${JSON.stringify(
      t
    )};for(const k of ['input','change'])e.dispatchEvent(new Event(k,{bubbles:true}))})()`
  );
const F = 'document.querySelector(\'form[data-form^="command=field.new"] [name=name]\')',
  C = (p) => `document.querySelector('#side [data-field*="prop=${p}"]')`,
  N = 'document.querySelector(\'form[data-form="command=sheet.new"] [name=name]\')';
const W = ITALIAN
  ? [
      'Mondo visita',
      'Avventuriero',
      'Avventurieri',
      'Classe',
      'Livello',
      'Passiva',
      'Armi',
      '10 + mod(saggezza)',
      'Attacca',
    ].concat(['1d20 + mod(forza) + competenza', 'target.classe_armatura', 'item.danno + mod(forza)', 'Spada', 'danno'])
  : [
      'Tour world',
      'Adventurer',
      'Adventurers',
      'Class',
      'Level',
      'Passive',
      'Weapons',
      '10 + mod(wisdom)',
      'Attack',
    ].concat([
      '1d20 + mod(strength) + proficiency',
      'target.armor_class',
      'item.damage + mod(strength)',
      'Sword',
      'damage',
    ]);
const I = [
  'world',
  'type',
  'class',
  'classes',
  'level',
  'first',
  'passive',
  'computed',
  'weapons',
  'attacks',
  'hit_roll',
  'threshold',
  'damage_roll',
  'weapon',
  'damage',
  'hero',
];
const WRITE = [
  () => put('document.querySelector(\'form[data-form="command=world.new"] [name=name]\')', W[0]),
  async () => {
    const T = 'document.querySelector(\'form[data-form="command=type.new"] ';
    await put(T + "[name=name]')", W[1]);
    await put(T + "[name=plural]')", W[2]);
  },
  () => put(F, W[3]),
  () => put(C('choices'), 'Fighter\nScholar'),
  () => put(F, W[4]),
  () => put(C('formula'), '1'),
  () => put(F, W[5]),
  () => put(C('formula'), W[7]),
  () => put(F, W[6]),
  () => put('document.querySelector(\'form[data-form^="command=action.new"] [name=name]\')', W[8]),
  () => put(C('roll'), W[9]),
  () => put(C('threshold'), W[10]),
  () => put(C('effect'), W[11]),
  () => put(N, W[12]),
  () => put(`document.querySelector('main [data-field$="field=${W[13]}"]')`, '1d8'),
  () => put(N, 'Kael'),
];
await g.js("document.querySelector('#tour-go').click()");
await sleep(600);
let writings = 0,
  still = 0,
  last = '',
  steps = new Set(),
  groups = new Set();
for (let i = 0; i < 900; i++) {
  const s = await st();
  if (!s?.btn) {
    await sleep(200);
    if (++still > 40) break;
    continue;
  }
  const key = JSON.stringify([s.n, s.opened, s.off, s.m]);
  still = key === last ? still + 1 : 0;
  last = key;
  steps.add(s.t);
  if (process.env.SAID && !still) console.log(s.n, s.t, s.off ? 'OFF' : '', s.opened, s.u);
  if (still > 60) {
    check('stuck at ' + s.t, false, JSON.stringify(s));
    break;
  }
  if (s.btn === 'take') {
    check('asks to move elsewhere: ' + s.t, false, s.u);
    await g.js("document.querySelector('#tour [data-tour=take]')?.click()");
    await sleep(600);
    continue;
  }
  if ([2, 3].includes(s.n))
    check('the section stays open at step ' + s.n, s.opened.includes('new-world'), JSON.stringify(s));
  if (s.btn === 'end') {
    await g.js("document.querySelector('#tour [data-tour=end]').click()");
    await sleep(300);
    break;
  }
  if (s.off) {
    if (s.m) {
      if (still > 25) {
        check('asks for an unexpected text: ' + s.t, false, s.m);
        break;
      }
      if (WRITE[writings] && (!still || still === 20)) {
        await WRITE[writings++]();
      }
    }
    await sleep(200);
    continue;
  }
  await g.js("document.querySelector('#tour [data-tour=next]')?.click()").catch(() => 0);
  await sleep(250);
}
const r = await g.js("({end:JSON.parse(localStorage.getItem('tour')).finished})");
check('reaches the end', r.end === 1, JSON.stringify(await st()));
check('texts written', writings === WRITE.length, writings + ' last ' + I[writings - 1]);
check('errors in the browser', !b.err.filter((e) => !/status of 4/.test(e)).length, b.err.slice(0, 3).join('\n'));
finish(b, `${ITALIAN ? 'Italian' : 'English'} tour with Next only`, `${steps.size} steps`);
