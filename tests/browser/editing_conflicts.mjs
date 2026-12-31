// Two people, two tabs or a slow network changing the same thing. Usage: PORT=8152 node tests/browser/editing_conflicts.mjs
import { sleep } from './cdp.mjs';
import { J, check, results, finish, theBrowser, asGm, valueOf, leaveField, write, send, waitFor } from './common.mjs';
const b = await theBrowser();
const F = 'Characters/Silvan Moonsilver.md',
  S = '/sheet?f=' + encodeURIComponent(F),
  field = (k) => `main [data-field$="field=${k}"]`;
const change = (p, k, x) => send(p, { command: 'sheet.field', f: F, field: k, value: x });
const typeIn = async (p, t) => {
  for (const x of t) await p.js(`document.execCommand('insertText',false,${J(x)})`);
};
async function page() {
  const g = await asGm('D'),
    h = await asGm('D');
  await g.go(S);
  await h.go('/');
  // pauses while typing do not eat spaces and line breaks
  const area = await g.js(
    "document.querySelector('main textarea[data-connect]')?.dataset.field.split('field=').pop()||''"
  );
  check('textarea', !!area);
  if (area) {
    await g.js(
      `{const c=document.querySelector(${J(field(area))}),d=c.closest('details');if(d)d.open=true;c.focus();c.select()}`
    );
    await typeIn(g, 'Encounter the merchant ');
    await sleep(3200);
    await typeIn(g, 'Tobias.\n\n');
    await sleep(3200);
    await typeIn(g, 'Fine');
    await leaveField(g);
    await sleep(1200);
    await g.go(S);
    check(
      'pauses while typing',
      (await valueOf(g, field(area))) === 'Encounter the merchant Tobias.\n\nFine',
      await valueOf(g, field(area))
    );
  }
  // reloading with the cursor in the field
  await write(g, field('strength'), '13');
  await g.go(S);
  check(
    'a reload saves the field',
    await waitFor(g, `document.querySelector(${J(field('strength'))}).value==='13'`),
    await valueOf(g, field('strength'))
  );
  // quick taps on a slow network
  await g.js(
    '{const actual=fetch;window.fetch=async(...a)=>{await new Promise(r=>setTimeout(r,250));return actual(...a)}}'
  );
  const points = () =>
    g.js(
      "document.querySelector('main .adjust').closest('.box').querySelector('.bar b')?.textContent||document.querySelector('main .adjust').closest('.box').innerHTML.slice(0,200)"
    );
  const c0 = parseInt(await points());
  for (const w of ['minus', 'minus', 'minus', 'minus', 'minus', 'plus', 'plus']) {
    await g.js(`document.querySelector('main .adjust button[value=${w}]').click()`);
    await sleep(60);
  }
  await sleep(4000);
  await g.go(S);
  const c1 = parseInt(await points());
  check('seven quick taps', c0 - c1 === 3, c0 + ' ' + c1);
  // a new field placed before does not take the cursor away
  await g.js(`document.querySelector(${J(field('strength'))}).focus()`);
  await g.js(
    `{const c=document.querySelector(${J(
      field('strength')
    )}).closest('.box');const n=document.createElement('div');n.append(...[...c.parentElement.children].reverse().map(x=>x.cloneNode(true)));withCursor(()=>children(c.parentElement,n))}`
  );
  check(
    'the cursor stays in the field',
    await g.js(`document.activeElement===document.querySelector(${J(field('strength'))})`),
    await g.js('document.activeElement.outerHTML.slice(0,90)')
  );
  // going back after changing a name
  const one = await send(h, { command: 'sheet.new', type: 'character', name: 'Foxy' });
  check('new sheet', one.startsWith('200'), one);
  await g.go('/listing?t=character');
  await g.js("location.href='/sheet?f=Characters/Foxy.md'");
  await waitFor(g, "document.querySelector('.name-sheet')");
  await write(g, '.name-sheet', 'Foxy grey');
  await leaveField(g);
  await waitFor(g, "decodeURIComponent(location.search).includes('Foxy grey')");
  await g.js('history.back()');
  check('back after the rename', await waitFor(g, "location.pathname==='/listing'"), await g.js('location.href'));
}
async function table() {
  const g = await asGm('D2'),
    h = await asGm('D2');
  await g.go('/');
  await h.go('/');
  // the tick follows the combatant
  const id = await g.js(
    "(()=>{const x=[...document.querySelectorAll('.command')].find(x=>x.querySelectorAll('input[name=target]').length>2);if(!x)return '';const b=x.querySelectorAll('input[name=target]')[1];x.open=true;b.checked=true;window.C=x.closest('.fighter').id;return b.value+' '+x.querySelectorAll('input[name=target]')[0].value})()"
  );
  check('targets to choose', !!id, id);
  const [mine, dropped1] = id.split(' ');
  const r = await send(h, { command: 'scene.remove', id: dropped1 });
  check('one leaves', r.startsWith('200'), r);
  await sleep(2500);
  const picked = await g.js("[...document.querySelectorAll('input[name=target]:checked')].map(x=>x.value).join()");
  check('target ticked', picked === mine, picked + ' invece of ' + mine);
}
async function visit() {
  const g = await asGm('D');
  await g.go('/worlds');
  const n = await send(g, { command: 'world.new', name: 'V1', from: 'preset:3-ready-campaign', full: 'no' });
  check('world of the tour', n.startsWith('200'), n);
  await g.js("document.cookie='world=V1;path=/'");
  await g.go('/builder');
  const tour = (x) => g.js(`localStorage.setItem('tour',${J('')}+${J(JSON.stringify(x))})`),
    S0 = () => g.js("JSON.parse(localStorage.getItem('tour'))"),
    tit = () => g.js("document.querySelector('#tour h2')?.textContent||''"),
    man = () => g.js("document.querySelector('#tour .missing')?.textContent||''");
  const N = await g.js(
      `fetch('/static/tour.js').then(r=>r.text()).then(t=>[...t.matchAll(/^ {8,10}(?:id: |(?:add|set|group)\\(\\s*|\\.\\.\\.set\\(\\s*)'([a-z_-]+)'/gm)].map(m=>m[1]))`
    ),
    n_ = (id) => N.indexOf(id),
    here = async (id, ms = 5000) => {
      for (let t = 0; t < ms; t += 150) {
        if (N[(await S0())?.n] === id) return true;
        await sleep(150);
      }
      console.log('  step', N[(await S0())?.n]);
      return false;
    };
  const dropped2 = async (id, url, extra = {}) => {
    await tour({ world: 'V1', type: 'character', n: n_(id), maximum: n_(id), ...extra });
    await g.go(url);
  };
  // template deleted and put back
  await dropped2('templates', '/builder');
  await sleep(600);
  await send(g, { command: 'type.remove', type: 'weapon' });
  check(
    'says a template is missing',
    await waitFor(g, "document.querySelector('[data-tour=restore]')", 5000),
    await man()
  );
  await g.js("document.querySelector('[data-tour=restore]')?.click()");
  check('template put back', await waitFor(g, 'document.querySelector(\'nav a[href="/listing?t=weapon"]\')'));
  // whoever fills in everything in advance, with the wrong role
  await dropped2('templates', '/builder');
  await sleep(700);
  await g.js("{const d=document.querySelector('#new-type');d.open=true}");
  await sleep(700);
  await g.js(
    "{const f=document.querySelector('form[data-form^=\"command=type.new\"]'),r=[...f.elements.role].find(x=>x.value!=='hero');r.click();f.elements.name.value='Viandante';f.elements.plural.value='Travellers'}"
  );
  await sleep(600);
  await g.js(
    "{const f=document.querySelector('form[data-form^=\"command=type.new\"]');f.requestSubmit(f.querySelector('button.strong'))}"
  );
  check('template made in advance', await here('open-field'), await tit());
  const t = (await S0()).type;
  await sleep(800);
  const role = await g.js(
    `fetch('/builder?t=${t}&s=look').then(r=>r.text()).then(x=>new DOMParser().parseFromString(x,'text/html').querySelector('input[value=hero][checked],option[value=hero][selected],[data-command*="value=hero"].active')?1:0)`
  );
  check('role corrected', role === 1, t);
  // group with a field removed
  await send(g, { command: 'field.pack', type: t, which: 'classic' });
  await send(g, { command: 'field.remove', type: t, field: 'strength' });
  await dropped2('six', '/builder?t=' + t, { type: t });
  await sleep(1200);
  check('incomplete group', N[(await S0()).n] === 'six', N[(await S0()).n]);
  await send(g, { command: 'field.pack', type: t, which: 'classic' });
  await g.go('/builder?t=' + t);
  check('group completed', await here('touch'));
  // no weapon, no monster
  await send(g, { command: 'sheet.new', type: 'character', name: 'Kael' });
  const f = 'Characters/Kael.md';
  await dropped2('wield', '/sheet?f=' + encodeURIComponent(f), { hero: f, weapons: 'weapons', weapon: 'Weapons/X.md' });
  check('weapon deleted', await here('weapon', 8000));
  await dropped2('enemy', '/', { hero: f, monster: 'Monsters/X.md' });
  check('monster deleted', await here('monster', 8000));
  // the hero makes the attack
  await send(g, { command: 'sheet.new', type: 'monster', name: 'Ogre' });
  await send(g, { command: 'sheet.new', type: 'weapon', name: 'Launch' });
  await send(g, { command: 'sheet.attach', f, field: 'weapons', value: 'Launch' });
  await send(g, { command: 'scene.put', who: 'Kael' });
  await send(g, { command: 'scene.put', who: 'Ogre' });
  await send(g, { command: 'scene.initiative' });
  await g.go('/');
  const touch = () => g.js("document.querySelector('.fighter.now .name')?.textContent||''");
  for (let i = 0; i < 3 && !(await touch()).startsWith('Kael'); i++) {
    await send(g, { command: 'scene.next' });
    await g.go('/');
  }
  check("it is Kael's turn", (await touch()).startsWith('Kael'), await touch());
  await dropped2('hit', '/', { hero: f, monster: 'Monsters/Ogre.md' });
  await sleep(700);
  await send(g, { command: 'roll.free', formula: '1d6' });
  await sleep(2500);
  check('any other die does not count', N[(await S0()).n] === 'hit', N[(await S0()).n]);
  await send(g, { command: 'scene.next' });
  check('after the turn passes it waits again', await here('turn', 6000));
  // the network is down when Open it is pressed
  await send(g, { command: 'world.open', world: 'D' });
  await dropped2('table', '/');
  await waitFor(g, "document.querySelector('[data-tour=world]')");
  await g.js("window.actual=fetch;window.fetch=()=>Promise.reject(new Error('down'))");
  await g.js("document.querySelector('[data-tour=world]').click()");
  await sleep(500);
  check('Open it lights up again', await g.js("document.querySelector('[data-tour=world]')?.disabled===false"));
}
for (const x of await Promise.allSettled([page(), table()]))
  if (x.status === 'rejected') {
    results.failed++;
    console.log(x.reason.stack);
  }
await visit().catch((e) => {
  results.failed++;
  console.log(e.stack);
});
check(
  'errors in the browser',
  !b.err.filter((e) => !/status of 4/.test(e)).length,
  b.err
    .filter((e) => !/status of 4/.test(e))
    .slice(0, 3)
    .join('\n')
);
finish(b, 'editing conflicts');
