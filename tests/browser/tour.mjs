// The guided tour from start to finish. Usage: PORT=8146 node tests/browser/tour.mjs next|mouse [width height] [photos]
// "mouse" clicks on what is pointed at, "next" only uses Next and fills in the requested fields. In both cases Next must stay off until the text is there.
import { tok, sleep } from './cdp.mjs';
import { check, finish, theBrowser } from './common.mjs';
import { readFileSync } from 'node:fs';
// With LANGUAGE=it the same tour runs in Italian. The bubble is read back in English, so the rest of the check does not change.
const ITALIAN = process.env.LANGUAGE === 'it',
  SENTENCES = ITALIAN
    ? {
        ...JSON.parse(readFileSync('locales/it/browser.js', 'utf8').match(/window\.ITALIAN = (\{[\s\S]*\});/)[1]),
        Adventurer: 'Avventuriero',
        Adventurers: 'Avventurieri',
        adventurer: 'avventuriero',
        'Fighter\nScholar\nWanderer': 'Guerriero\nStudioso\nViandante',
        '10 + mod(wisdom)': '10 + mod(saggezza)',
        Attack: 'Attacca',
        'For each item in Weapons': 'Per ogni voce di Armi',
        weapons: 'armi',
        '1d20 + mod(strength) + proficiency': '1d20 + mod(forza) + competenza',
        'The total is at least': 'Il totale è almeno',
        'target.armor_class': 'target.classe_armatura',
        'item.damage + mod(strength)': 'item.danno + mod(forza)',
        'Hit points': 'Punti ferita',
        Longsword: 'Spada lunga',
        damage: 'danno',
        Lon: 'Spa',
        Monster: 'Mostro',
        'Weapons/Longsword.md': 'Armi/Spada lunga.md',
      }
    : {};
const L = (t) => SENTENCES[t] ?? t,
  BACK = Object.fromEntries(Object.entries(SENTENCES).map(([k, x]) => [x, k])),
  D = (t) => BACK[t] ?? t;
const [mode = 'mouse', W = 1360, H = 860, photo = ''] = process.argv.slice(2),
  name = `tour_${mode}_${W}`;
const b = await theBrowser();
const g = await b.page(tok.gm, +W, +H);
if (ITALIAN) {
  await g.go('/worlds');
  await g.js("document.querySelector('[data-language=it]').click()");
  await sleep(900);
  check('one click changes the language', await g.js("document.documentElement.lang==='it'"));
} else await g.go('/worlds');
const state = async () => {
  const x = await read_state();
  if (x.title) {
    x.title = D(x.title);
    x.btns = x.btns.map(D);
    x.missing = x.missing && D(x.missing);
  }
  return x;
};
const read_state = () =>
  g.js(`(()=>{const s=JSON.parse(localStorage.getItem('tour')||'null'),f=document.querySelector('#tour'),l=document.querySelector('#tour-light');if(!f)return {s};
 const r=l&&!l.hidden?l.getBoundingClientRect():null,q=f.getBoundingClientRect(); const cop=r?Math.max(0,Math.min(r.right,q.right)-Math.max(r.left,q.left))*Math.max(0,Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top))/(r.width*r.height):0;
 return {s,title:f.querySelector('h2').textContent,waiting:!f.querySelector('.missing')&&[...f.querySelectorAll('button')].some(x=>x.disabled),off:!!f.querySelector('.missing')&&[...f.querySelectorAll('button')].some(x=>x.disabled&&x.dataset.tour==='next'),btns:[...f.querySelectorAll('button')].filter(x=>!x.disabled).map(x=>x.textContent),missing:f.querySelector('.missing')?.textContent,light:r&&[r.x+r.width/2,r.y+r.height/2,r.width,r.height],cop,outside:q.left<0||q.top<0||q.right>innerWidth+1||q.bottom>innerHeight+1,wide:f.scrollWidth>f.clientWidth+1||f.querySelector('.row').offsetHeight>60}})()`);
const btn = (t) =>
  g.js(
    `(()=>{const x=[...document.querySelectorAll('#tour button')].find(x=>x.textContent===${JSON.stringify(
      L(t)
    )}&&!x.disabled);x?.click();return !!x})()`
  );
const onPage = async (q) => {
  const p = await g.js(
    `(()=>{const e=${q};if(!e)return null;const f=document.querySelector('#tour').getBoundingClientRect();let r=e.getBoundingClientRect();const summit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!(summit&&(e.contains(summit)||summit.contains(e)))&&(r.top<0||r.bottom>innerHeight||(r.x+r.width/2>f.left&&r.x+r.width/2<f.right&&r.y+r.height/2>f.top&&r.y+r.height/2<f.bottom))){e.scrollIntoView({block:f.top<innerHeight/2?'end':'start'});r=e.getBoundingClientRect()}return [r.x+r.width/2,r.y+r.height/2]})()`
  );
  if (!p) throw new Error('not found ' + q);
  await g.mouse(...p);
  await sleep(120);
};
const Q = (s) =>
  `[...document.querySelectorAll(${JSON.stringify(s)})].find(x=>x.checkVisibility()&&x.getClientRects().length)`;
const typeIn = async (s, t) => {
  await onPage(Q(s));
  await g.js('document.activeElement.select?.()');
  await g.typeIn(L(t));
  await sleep(150);
};
const menu = async (p, t) => {
  await onPage(Q(`#side .with-menu:has([data-field*="prop=${p}"])`));
  await onPage(
    `[...document.querySelectorAll('.listing-menu li')].find(x=>x.firstChild.textContent===${JSON.stringify(L(t))})`
  );
};
const F = 'form[data-form^="command=field.new"]',
  N = 'form[data-form="command=sheet.new"]',
  T = 'form[data-form="command=type.new"]';
const card = (n, val) => onPage(Q(`label:has([name="${n}"][value="${val}"])`)),
  M = 'form[data-form="command=world.new"]',
  Z = 'form[data-form^="command=action.new"]';
// What someone following the tour chooses. The button that sends the form is pressed by "Next" or by the mouse.
const writes = (p, t) => typeIn(`#side [data-field*="prop=${p}"]`, t);
const field = async (gen, n) => {
  await onPage(Q(`${F} label:has([value=${gen}])`));
  await sleep(300);
  await typeIn(F + ' [name=name]', n);
};
const fresh = async (type, n) => {
  if (!(await g.js(`!!document.querySelector('${N} [name=type][value="${type}"]')?.checked`)))
    await onPage(Q(`${N} label:has([name=type][value="${type}"])`));
  await sleep(300);
  await typeIn(N + ' [name=name]', n);
};
const CHOICES = {
  dnd: () => card('from', 'preset:2-blank-5e'),
  world: () => typeIn(M + ' [name=name]', 'Trial ' + mode),
  role: () => card('role', 'hero'),
  type: async () => {
    await typeIn(T + ' [name=name]', 'Adventurer');
    await typeIn(T + ' [name=plural]', 'Adventurers');
  },
  class: () => field('choice', 'Class'),
  level: () => field('number', 'Level'),
  passive: () => field('formula', 'Passive perception'),
  weapons: () => field('bonds', 'Weapons'),
  classes: () => writes('choices', 'Fighter\nScholar\nWanderer'),
  first: () => writes('formula', '1'),
  computed: () => writes('formula', '10 + mod(wisdom)'),
  toward: () => menu('toward', 'Weapons'),
  attacks: () => typeIn(Z + ' [name=name]', 'Attack'),
  per: async () => {
    if (await g.js(`!!${Q('#side .with-menu:has([data-field*="prop=per"])')}`))
      await menu('per', 'For each item in Weapons');
    else await onPage(Q(`#side label:has([data-field*="prop=per"][value=${L('weapons')}])`));
  },
  hit_roll: () => writes('roll', '1d20 + mod(strength) + proficiency'),
  succeeds: () => menu('comparison', 'The total is at least'),
  threshold: () => writes('threshold', 'target.armor_class'),
  damage_roll: () => writes('effect', 'item.damage + mod(strength)'),
  goes_down: () => menu('on', 'Hit points'),
  weapon: () => fresh('weapon', 'Longsword'),
  hero: () => fresh(L('adventurer'), 'Kael'),
  damage: () => typeIn(`main [data-field$="field=${L('damage')}"]`, '1d8'),
  wield: async () => {
    await typeIn(`#l\\:${L('weapons')}`, 'Lon');
    await sleep(500);
    await onPage(`document.querySelector('.listing-menu li')`);
  },
  enemy: async () => {
    await onPage(Q('#i-scene'));
    await sleep(300);
    await onPage(
      `[...document.querySelectorAll('.listing-menu li')].find(x=>x.textContent.includes('${L('Monster')}'))`
    );
  },
};
const SEND = {
  world: M,
  type: T,
  class: F,
  level: F,
  passive: F,
  weapons: F,
  attacks: Z,
  weapon: N,
  hero: N,
  enemy: 'form[data-form="command=scene.put"]',
};
// With DISASTERS=1 the check does on purpose what confuses the tour, which must reach the end all the same.
const occurred = new Set(),
  order = (o) => g.js(`post('/action',new URLSearchParams(${JSON.stringify(o)})).then(r=>r.status)`),
  memory = () => g.js("JSON.parse(localStorage.getItem('tour'))");
const changeLanguage = async (l) => {
    await g.js(`document.cookie='language=${l};path=/'`);
    await g.go(await g.js('location.pathname+location.search'));
    await sleep(1300);
  },
  dice = () => g.js("document.querySelector('#tour p').textContent");
const waitStep = async (t, name) => {
  let y;
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    y = await state();
    if ([].concat(t).includes(y.title)) break;
  }
  check(name, [].concat(t).includes(y.title), y.title);
  await sleep(1500);
  await btn('Take me there');
  await sleep(900);
  picked.clear();
};
const formula =
  (id, ...parts) =>
  async () => {
    await changeLanguage('it');
    const t = await dice();
    check(
      'after changing language ' + id,
      parts.every((x) => t.includes(x)),
      t
    );
    await changeLanguage('en');
  };
const DISASTERS = {
  world: async () => {
    await g.go('/worlds');
    await sleep(1200);
    await g.js("document.querySelector('form[data-form=\"command=world.new\"]').closest('details').open=true");
    await sleep(800);
    check(
      'the choices come back after a reload',
      await g.js(
        "(()=>{const f=document.querySelector('form[data-form=\"command=world.new\"]').elements;return f.from.value.includes('blank-5e')})()"
      )
    );
  },
  passive: async () => {
    const c = await g.js("[...document.querySelectorAll('#canvas .piece')].map(x=>x.dataset.drag)");
    check(
      'one level only, with the chosen name',
      c.includes('grade') && !c.includes('level') && c.includes('hit_points'),
      c.join()
    );
  },
  per: async () => {
    const m = await memory();
    await order({ command: 'field.remove', type: m.type, field: m.weapons });
    await waitStep('Weapons are sheets too', 'without the Weapons field comes back');
  },
  hit_roll: async () => {
    await formula('roll', 'mod(strength)', 'proficiency')();
    await typeIn('#side [data-field*="prop=roll"]', '1d20 + mod(strength) + competenz');
    await btn('Next');
    await sleep(1800);
    const y = await state();
    check(
      'a wrong formula stops the tour',
      y.title === 'The roll to hit' && /is not right yet/.test(y.missing || ''),
      y.title + ' ' + y.missing
    );
  },
  threshold: formula('threshold', 'bersaglio.armor_class'),
  damage_roll: formula('damage_roll', 'voce.damage', 'mod(strength)'),
  hit: async () => {
    const m = await memory();
    const st = await order({ command: 'sheet.remove', f: m.weapon });
    await waitStep(['A longsword', 'Put the sword in their hand'], 'without weapon goes back to creating');
  },
  roll: async () => {
    const m = await memory();
    await order({ command: 'sheet.name', f: m.hero, value: 'Renamed Elsewhere' });
    await waitStep(
      ["Now l'hero", 'Put the sword in their hand', 'Let one be made', 'Roll the first die'],
      'hero renamed base others'
    );
  },
};
if (process.env.DISASTERS) CHOICES.level = () => field('number', 'Grade');
await g.js(`document.querySelector('#tour-go').click()`);
await sleep(700);
let last = '',
  still = 0,
  seen = [],
  picked = new Set(),
  returned = false,
  sighted = false,
  redone = false;
const READINGS =
  /^(A drawing and a color|A template for each type of sheet|Check what happens|Dice inside a formula|How it went|Reuse a world or delete it|The natural twenty|The ready-made systems|Tidy up whenever you like|What a sheet is made of)/;
for (let k = 0; k < 900; k++) {
  const x = await state();
  if (!x.title) {
    if (!x.s || x.s.finished) break;
    await sleep(300);
    if (++still > 30) {
      check('bubble gone', false, JSON.stringify(x.s));
      break;
    }
    continue;
  }
  const i = x.s.n,
    id = x.s.entered || '';
  if (x.title !== last) {
    last = x.title;
    still = 0;
    await sleep(280);
    let y = await state();
    if (y.cop > 0.3 || y.outside || y.wide) {
      await sleep(600);
      y = await state();
    }
    if (y.title !== x.title) continue;
    seen.push(x.title);
    check(x.title + ' is not off without a reason', !y.off || !!CHOICES[id], id);
    check(
      x.title + ' points something',
      y.light || /^(Let's build a classic character|Now it is up to you)/.test(x.title),
      y.missing || ''
    );
    check(x.title + ' is not covered', y.cop < 0.6 || (y.light && y.light[2] * y.light[3] > W * H * 0.3), y.cop);
    check(x.title + ' stays on the screen', !y.outside && !y.wide);
    if (photo) await g.photo(`${name}_${String(seen.length).padStart(2, '0')}`);
  } else if (++still > 45) {
    check(x.title + ' does not go on', false, JSON.stringify(x));
    await g.photo(name + '_still');
    break;
  }
  if (x.btns.includes('Finish the tour')) {
    await btn('Finish the tour');
    break;
  }
  if (x.missing && !x.off && !x.btns.includes('Next')) {
    if (still > 4) {
      check(x.title + ' got lost', false, x.missing + ' ' + (await g.js('location.href')));
      await btn('Take me there');
    }
    await sleep(400);
    continue;
  }
  // The result of a roll stays on screen for a few seconds, and the tour waits until it has been read.
  if (await g.js("!document.getElementById('tumble').hidden")) {
    if (x.title === 'Roll the first die' && !sighted) {
      sighted = true;
      check(
        'the result can be read',
        await g.js(
          "(()=>{const r=document.getElementById('tumble').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!e?.closest('#tumble')})()"
        )
      );
    }
    await sleep(300);
    continue;
  }
  if (x.waiting) {
    await sleep(120);
    continue;
  }
  // The same goes for the hero, if the tour starts again from the step where it is created.
  if (id === 'wield' && !redone) {
    redone = true;
    await g.js(
      `(()=>{const s=JSON.parse(localStorage.getItem('tour'));s.n=s.maximum=${i}-1;delete s.entered;delete s.hero;localStorage.setItem('tour',JSON.stringify(s))})()`
    );
    await g.go('/builder');
    await sleep(2200);
    const w = await state();
    check(
      'recognizes the hero that already exists',
      w.s.n >= i && /Kael/.test(w.s.hero),
      JSON.stringify(w).slice(0, 900)
    );
    continue;
  }
  if (process.env.DISASTERS && DISASTERS[id] && !occurred.has(id)) {
    occurred.add(id);
    await sleep(500);
    await DISASTERS[id](i);
    still = 0;
    continue;
  }
  if (x.off) {
    if (!CHOICES[id]) {
      await sleep(200);
      continue;
    }
    if (!picked.has(id)) {
      picked.add(id);
      await sleep(350);
      await CHOICES[id]();
      let y;
      for (let i = 0; i < 12; i++) {
        await sleep(120);
        y = await state();
        if (y.title !== x.title || !y.off) break;
      }
      check(x.title + ' turns Next on', y.title !== x.title || !y.off, JSON.stringify(y));
      if (photo) await g.photo(`${name}_choice_${id}`);
    }
    continue;
  }
  // Going back on purpose after creating the sword: it must not ask for another one.
  if (id === 'damage' && !returned) {
    returned = true;
    for (let i = 0; i < 3; i++) {
      await btn('Back');
      await sleep(400);
    }
    const y = await state();
    check(
      'going back says it is already done',
      (y.missing || '').includes('already') && y.btns.includes('Next'),
      JSON.stringify(y)
    );
    for (let i = 0; i < 3; i++) {
      await btn('Next');
      await sleep(500);
    }
    const z = await state();
    check('returns to where the reader was', z.title === x.title, z.title);
    await g.js(
      `(()=>{const s=JSON.parse(localStorage.getItem('tour'));s.n=s.maximum=${i}-2;delete s.entered;delete s.weapon;localStorage.setItem('tour',JSON.stringify(s))})()`
    );
    await g.go('/builder');
    await sleep(1500);
    const w = await state();
    check(
      'recognizes the sword that already exists',
      w.s.n >= i - 1 && w.s.weapon === L('Weapons/Longsword.md'),
      JSON.stringify(w).slice(0, 900)
    );
    continue;
  }
  if (mode === 'mouse' && still % 8 === 0 && SEND[id] && picked.has(id) && (await g.js(`!!${Q(SEND[id])}`)))
    await onPage(Q(SEND[id] + ' button.strong') + '||' + Q(SEND[id] + ' button'));
  // With the target already chosen, another click would remove it, so the click goes to the button that rolls.
  else if (
    mode === 'mouse' &&
    still % 8 === 0 &&
    (await g.js("!!document.querySelector('.command[open] input[name=target]:checked')"))
  )
    await g.js("document.querySelector('.command[open] button.strong').click()");
  else if (mode === 'mouse' && still % 8 === 0 && x.light && !READINGS.test(x.title)) {
    // Click only when the light stands still, as a person would.
    let l = x.light,
      y;
    for (let i = 0; i < 8; i++) {
      await sleep(130);
      y = (await state()).light;
      if (!y || (y[0] === l[0] && y[1] === l[1])) break;
      l = y;
    }
    if (y) await g.mouse(y[0], y[1]);
  } else if (x.btns.includes('Next')) await btn('Next');
  else if (x.btns.includes("Let's begin")) await btn("Let's begin");
  await sleep(120);
}
check('the whole tour', seen.length >= 50, seen.length + ' steps, last ' + last);
check('finished', await g.js(`JSON.parse(localStorage.getItem('tour')).finished===1`));
check('errors in the browser', !b.err.filter((e) => !/status of 4/.test(e)).length, b.err.slice(0, 4).join('\n'));
finish(b, `${ITALIAN ? 'Italian' : 'English'} tour ${mode} ${W}`, `${seen.length} steps`);
