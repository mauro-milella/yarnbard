// One check for each defect found in how a page behaves. Usage: PORT=8143 node tests/browser/editing.mjs (after seed.py)
import { sleep } from './cdp.mjs';
import {
  J,
  check,
  results,
  finish,
  theBrowser,
  asGm,
  valueOf,
  leaveField,
  write,
  pressKey,
  send,
  waitFor,
} from './common.mjs';
const b = await theBrowser();
const F = 'Characters/Silvan Moonsilver.md',
  S = '/sheet?f=' + encodeURIComponent(F),
  field = (k) => `main [data-field$="field=${k}"]`;
const change = (p, k, x) => send(p, { command: 'sheet.field', f: F, field: k, value: x });
async function fields() {
  const g = await asGm('D'),
    h = await asGm('D');
  await g.go(S);
  await h.go('/');
  const strength = await valueOf(g, field('strength'));
  check('sheet open', !!strength);
  // someone else changes the value while the cursor is in the field
  await g.js(`document.querySelector(${J(field('strength'))}).focus()`);
  await change(h, 'strength', '17');
  await sleep(1800);
  await leaveField(g);
  check(
    "someone else's value after the cursor",
    await waitFor(g, `document.querySelector(${J(field('strength'))}).value==='17'`),
    await valueOf(g, field('strength'))
  );
  // the starting value is typed again
  await write(g, field('strength'), '9');
  await write(g, field('strength'), '17');
  await leaveField(g);
  await sleep(500);
  await change(h, 'strength', '15');
  check(
    'field free after a change of mind',
    await waitFor(g, `document.querySelector(${J(field('strength'))}).value==='15'`)
  );
  // badly written number
  await g.js(`document.querySelector(${J(field('strength'))}).focus()`);
  await g.js(`document.querySelector(${J(field('strength'))}).select()`);
  await g.js("document.execCommand('insertText',false,'3e')");
  await leaveField(g);
  await sleep(900);
  await g.go(S);
  check(
    'a badly written number erases nothing',
    (await valueOf(g, field('strength'))) === '15',
    await valueOf(g, field('strength'))
  );
  // a list written by two people
  const el = await g.js(
    "[...document.querySelectorAll('main textarea[placeholder=\"One entry per line\"]')].map(x=>x.dataset.field.split('field=').pop())[0]||''"
  );
  check('sheet with a list', !!el);
  if (el) {
    await g.js(`{const d=document.querySelector(${J(field(el))}).closest('details');if(d)d.open=true}`);
    await write(g, field(el), 'rope');
    await change(h, el, 'torch');
    await sleep(1500);
    await leaveField(g);
    check('list: asks which one to keep', await waitFor(g, "document.querySelector('.fork')"));
    await g.js("document.querySelector('.fork')?.remove();forks.clear()");
  }
  // Ctrl+Z with the detail open undoes on the server, not in the text
  await change(h, 'strength', '11');
  await g.go('/listing?t=character&d=' + encodeURIComponent('sheet:' + F));
  await sleep(400);
  const p = await pressKey(g, 'z', ',ctrlKey:true');
  check('Ctrl+Z stopped', p);
  await sleep(900);
  await g.go(S);
  check(
    'Ctrl+Z with the column open',
    (await valueOf(g, field('strength'))) === '15',
    await valueOf(g, field('strength'))
  );
  // behind a question the keyboard does not touch the page
  await change(h, 'strength', '12');
  await g.go('/listing?t=character&d=' + encodeURIComponent('sheet:' + F));
  await g.js("void ask('Trial?','Yes')");
  await pressKey(g, 'z', ',ctrlKey:true');
  await pressKey(g, 'Escape');
  await sleep(700);
  check('Esc behind the question', (await g.js('location.search')).includes('d='));
  await g.js("document.querySelector('#confirm [data-confirm=no]').click()");
  await g.go(S);
  check('Ctrl+Z behind the question', (await valueOf(g, field('strength'))) === '12');
}
async function other() {
  const g = await asGm('D2'),
    h = await asGm('D2');
  await h.go('/');
  // "+ Create" does not throw the text away
  await g.go('/');
  await g.js('document.querySelector(\'nav a[href="/create"]\').click()');
  await waitFor(g, "document.querySelector('#new input[name=name]')");
  await write(g, '#new input[name=name]', 'Half idea');
  await pressKey(g, 'Escape');
  await sleep(300);
  check('Esc in + Create asks', await g.js('confirm.open&&newDialog.open'));
  await g.js("document.querySelector('[data-confirm=no]').click()");
  await sleep(200);
  check('text still there', (await valueOf(g, '#new input[name=name]')) === 'Half idea');
  await g.js("document.querySelector('[data-close-new]').click()");
  await sleep(200);
  await g.js("document.querySelector('[data-confirm=yes]').click()");
  await sleep(300);
  check('then it closes', !(await g.js('newDialog.open')));
  // the second click closes the menu
  await g.go('/builder?t=character&s=look');
  const m = await g.js(
    "(()=>{const c=[...document.querySelectorAll('.with-menu')].find(x=>x.checkVisibility());c.scrollIntoView({block:'center'});const r=c.querySelector('select').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"
  );
  const pressEnter = () =>
    g.js(
      `(()=>{const e=document.elementFromPoint(${m[0]},${m[1]});e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));const s=e.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));if(s&&document.activeElement!==e)document.activeElement.blur();e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return s})()`
    );
  await sleep(400);
  check('menu: the cursor is not lost', (await pressEnter()) === false);
  check('menu open', await g.js("!!document.querySelector('.listing-menu')"));
  await pressEnter();
  check('menu closed', !(await g.js("!!document.querySelector('.listing-menu')")));
  // After a choice the menu still follows the others
  const q = 'main select[data-field*="prop=role"]';
  await g.js(
    `{const s=document.querySelector(${J(
      q
    )});s.focus();s.value='opponent';s.dispatchEvent(new Event('change',{bubbles:true}))}`
  );
  await sleep(900);
  const risp = await send(h, { command: 'type.field', type: 'character', prop: 'role', value: 'hero' });
  check(
    'menu updated',
    await waitFor(g, `document.querySelector(${J(q)}).value==='hero'`),
    risp +
      ' ' +
      (await g.js(`document.querySelector(${J(q)}).outerHTML+JSON.stringify(document.querySelector(${J(q)}).dataset)`))
  );
  // a number corrected by the server is shown corrected
  await g.go('/builder?t=character&s=actions');
  await g.js('document.querySelector(\'main .piece[data-side^="action:"]\').click()');
  const c = '#side [data-field*="prop=critical"]';
  if (await waitFor(g, `document.querySelector(${J(c)})`)) {
    await write(g, c, '-5');
    await leaveField(g);
    await sleep(1200);
    const show = await valueOf(g, c);
    await g.go(await g.js('location.pathname+location.search'));
    check('number corrected by the server', show === (await valueOf(g, c)), show + ' / ' + (await valueOf(g, c)));
  } else check('critical present', false);
  // an old roll does not come back on screen
  await h.go('/');
  await h.js(
    "(()=>{const f=document.querySelector('form[data-roll] input[name=formula]').form;f.elements.formula.value='1d20';f.requestSubmit()})()"
  );
  await sleep(900);
  check('roll made', await h.js("document.querySelectorAll('[data-row]').length>0"));
  await g.go('/builder');
  await g.go('/listing?t=monster&d=new');
  await g.js("openSide('')");
  await sleep(1200);
  check('old roll is silent', await g.js("document.getElementById('tumble').hidden"));
  // section suggested in the form
  await g.go('/builder?t=character');
  await g.js("document.querySelector('#new-field').open=true");
  await write(g, 'form[data-form^="command=field.new"] [name=name]', 'Trial one');
  await write(g, 'form[data-form^="command=field.new"] [name=section]', 'Zone new');
  await g.js('document.querySelector(\'form[data-form^="command=field.new"]\').requestSubmit()');
  await sleep(1500);
  check(
    'new section suggested',
    (await valueOf(g, 'form[data-form^="command=field.new"] [name=section]')) === 'Zone new',
    await valueOf(g, 'form[data-form^="command=field.new"] [name=section]')
  );
}
async function worlds() {
  const g = await asGm('D3'),
    h = await asGm('D3'),
    d = await asGm('D2');
  await g.go('/');
  await d.go('/');
  await h.go('/worlds');
  const tour = (x) => g.js(`localStorage.setItem('tour',${J(JSON.stringify(x))})`),
    title = () => g.js("document.querySelector('#tour h2')?.textContent||''"),
    // The number of a step is its place in the source of the tour.
    N = async (id) =>
      g.js(
        `fetch('/static/tour.js').then(r=>r.text()).then(t=>[...t.matchAll(/^ {8,10}(?:id: |(?:add|set|group)\\(\\s*|\\.\\.\\.set\\(\\s*)'([a-z_-]+)'/gm)].map(m=>m[1]).indexOf(${J(
          id
        )}))`
      );
  const base = {
    world: 'D3',
    type: 'character',
    six: 1,
    level: 'level',
    className: 'class',
    weapons: 'weapons',
    weapon: 'Weapons/Sword.md',
    monster: 'Monsters/X.md',
  };
  // the hero deleted: the tour creates it again instead of going round in circles
  const n = await N('fillin');
  check('step found', n > 30, n);
  const fake = 'Characters/Nobody.md';
  await tour({ ...base, hero: fake, n, maximum: n });
  await g.go('/');
  await waitFor(g, "document.querySelector('[data-tour=take]')");
  await g.js("document.querySelector('[data-tour=take]').click()");
  await sleep(1500);
  await waitFor(g, "document.querySelector('[data-tour=take]')");
  await g.js("document.querySelector('[data-tour=take]')?.click()");
  await sleep(900);
  check(
    'hero deleted: starts from a real one',
    await waitFor(g, `JSON.parse(localStorage.getItem('tour')).hero!==${J(fake)}`),
    await title()
  );
  // hero renamed
  await tour({ ...base, hero: fake, n, maximum: n, still: 1 });
  await g.go('/');
  await g.js(
    "dispatchEvent(new CustomEvent('renamed',{detail:{base:'Characters/Nobody.md',a:'Characters/Somebody.md'}}))"
  );
  check('hero renamed', (await g.js("JSON.parse(localStorage.getItem('tour')).hero")) === 'Characters/Somebody.md');
  const hero = await g.js(
      "read('/titles').then(r=>r.text()).then(t=>t.split('\\n').map(x=>x.split('\\t')).find(x=>x[2]==='character')[0])"
    ),
    f = `Characters/${hero}.md`;
  await tour({ ...base, hero: f, n, maximum: n, still: 1 });
  await g.go('/sheet?f=' + encodeURIComponent(f));
  await write(g, '.name-sheet', 'Name Changed');
  await leaveField(g);
  await sleep(1500);
  check(
    'name changed from the sheet',
    (await g.js("JSON.parse(localStorage.getItem('tour')).hero")) === 'Characters/Name Changed.md',
    await g.js("localStorage.getItem('tour')")
  );
  // the world goes away while the page is open
  await g.js("localStorage.removeItem('tour')");
  await g.go('/');
  check(
    'delete the world',
    (await send(h, { command: 'world.delete', world: 'D3', word: 'delete' })).startsWith('200')
  );
  check('back to the worlds', await waitFor(g, "location.pathname==='/worlds'", 6000), await g.js('location.pathname'));
  await d.go('/');
  check('the other worlds stay open', await d.js("location.pathname==='/'"), await d.js('location.pathname'));
}
for (const x of await Promise.allSettled([fields(), other(), worlds()]))
  if (x.status === 'rejected') {
    results.failed++;
    console.log(x.reason.stack);
  }
check(
  'errors in the browser',
  !b.err.filter((e) => !/status of 4/.test(e)).length,
  b.err
    .filter((e) => !/status of 4/.test(e))
    .slice(0, 3)
    .join('\n')
);
finish(b, 'editing');
