// One check for each defect found in the notices and in the undo. Usage: PORT=8150 node tests/browser/notices.mjs
import { sleep } from './cdp.mjs';
import { J, check, finish, theBrowser, asGm, valueOf, leaveField, write, send } from './common.mjs';
const b = await theBrowser();
const enter = (p, q) =>
  p.js(
    `(()=>{const c=document.querySelector(${J(
      q
    )});if(!c)return false;const d=c.closest('details');if(d)d.open=true;c.focus();c.select?.();return true})()`
  );
const typeIn = async (p, t, ms = 0) => {
  for (const x of t) {
    await p.js(`document.execCommand('insertText',false,${J(x)})`);
    if (ms) await sleep(ms);
  }
};
const field = (k) => `main [data-field$="field=${k}"]`,
  sheet = (n) => '/sheet?f=' + encodeURIComponent('Characters/' + n + '.md');
const exists = (p, n) =>
  p.js(
    `fetch(${J(
      '/sheet?f=' + encodeURIComponent('Characters/' + n + '.md')
    )},{headers:world}).then(r=>r.text()).then(t=>t.includes('data-field'))`
  );
async function names() {
  const g = await asGm('D');
  // Back while typing the name of a copy: the name goes to the copy and the original stays
  await g.go(sheet('Silvan Moonsilver'));
  await g.js(`command(new URLSearchParams({command:'sheet.copy',f:'Characters/Silvan Moonsilver.md'}))`);
  await sleep(700);
  await enter(g, '.name-sheet');
  await typeIn(g, 'Name New Copy');
  await g.js('history.back()');
  await sleep(900);
  await leaveField(g);
  await sleep(900);
  check('the original keeps its name', await exists(g, 'Silvan Moonsilver'));
  check(
    'the name goes to the copy',
    (await exists(g, 'Name New Copy')) && !(await exists(g, 'Silvan Moonsilver copy'))
  );
  check(
    'the reader stays on the sheet they went back to',
    (await g.js('location.href')).includes('Silvan'),
    await g.js('location.href')
  );
  // whoever renames and types elsewhere at once loses nothing
  await g.go(sheet('Brenna Oakshield'));
  await enter(g, '.name-sheet');
  await typeIn(g, "Brenna (d'Gold)");
  await enter(g, field('traits_and_bonds'));
  await typeIn(g, 'written right after the name', 45);
  await sleep(400);
  check(
    'the cursor stays in the field',
    await g.js("document.activeElement?.dataset.field?.endsWith('traits_and_bonds')")
  );
  await leaveField(g);
  await sleep(900);
  await g.go(sheet("Brenna (d'Gold)"));
  check(
    'the text is in the renamed sheet',
    (await valueOf(g, field('traits_and_bonds'))) === 'written right after the name',
    await valueOf(g, field('traits_and_bonds'))
  );
}
async function conflicts() {
  const g = await asGm('D2'),
    h = await asGm('D2'),
    F = 'Characters/Ottavia Willow.md',
    c = (k, x) => send(h, { command: 'sheet.field', f: F, field: k, value: x });
  await h.go('/');
  await g.go(sheet('Ottavia Willow'));
  for (const [k, n] of [
    ['traits_and_bonds', 'ONE'],
    ['special_abilities', 'TWO'],
  ]) {
    await enter(g, field(k));
    await c(k, 'THEIRS ' + n);
    await typeIn(g, 'MINE ' + n);
    await leaveField(g);
    await sleep(700);
  }
  check(
    'one notice for each conflict',
    (await g.js("document.querySelectorAll('.fork').length")) === 2,
    await g.js("document.querySelector('#notices').innerText")
  );
  check(
    'each notice names its field',
    (await g.js("[...document.querySelectorAll('.fork b')].map(x=>x.textContent).join()")) ===
      'Traits and bonds,Special abilities',
    await g.js("[...document.querySelectorAll('.fork')].map(x=>x.innerText).join()")
  );
  await g.js("document.querySelector('.fork button').click()");
  await sleep(700);
  await g.js("document.querySelector('.fork button').click()");
  await sleep(700);
  await h.go(sheet('Ottavia Willow'));
  check(
    'both texts are kept',
    (await valueOf(h, field('traits_and_bonds'))) === 'MINE ONE' &&
      (await valueOf(h, field('special_abilities'))) === 'MINE TWO'
  );
  // a text too long to be sent while the page closes asks for confirmation
  await enter(g, field('traits_and_bonds'));
  await g.js(
    "{const c=document.activeElement;c.value='à'.repeat(9500);c.dispatchEvent(new Event('input',{bubbles:true}))}"
  );
  check('a long text blocks leaving', await g.js("!dispatchEvent(new Event('beforeunload',{cancelable:true}))"));
  await g.js("document.activeElement.dispatchEvent(new Event('change',{bubbles:true}))");
  await leaveField(g);
  await sleep(900);
  check(
    'after saving the page can be left',
    await g.js("dispatchEvent(new Event('beforeunload',{cancelable:true}))"),
    await g.js(
      "forks.size+' '+offline+' '+[...document.querySelectorAll('[data-dirty]')].map(x=>x.dataset.field+x.value.length)+document.querySelector('#notices').innerText"
    )
  );
  // a double click does not close the question
  await g.js("{ask('Trial?','Yes');confirm.click()}");
  check('a double click does not close the question', await g.js('confirm.open'));
  await g.js('confirm.close()');
}
async function paste() {
  const g = await asGm('D2');
  await g.go('/sheet?f=' + encodeURIComponent('Characters/Ottavia Willow.md') + '&write=1');
  await sleep(500);
  const trial = (type, text) =>
    g.js(
      `(()=>{const t=document.querySelector('.editor textarea, textarea[name=text]')||document.activeElement,d=new DataTransfer();d.items.add(new File(['x'],'a.'+${J(
        type
      )},{type:'image/'+${J(type)}}));if(${J(text)})d.setData('text/plain',${J(
        text
      )});const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});t.dispatchEvent(e);return e.defaultPrevented})()`
    );
  check('text with an image is pasted as text', !(await trial('png', 'a\tb')));
  check(
    'an unsupported format gives a notice',
    (await trial('gif', '')) && (await g.js("document.querySelector('#notices').innerText")).includes('PNG')
  );
  await g.go('/worlds');
  await g.js(
    "{const c=[...document.querySelectorAll('main form input:not([type=hidden])')].find(x=>x.type==='text'||!x.getAttribute('type'));c.closest('details')&&(c.closest('details').open=true);c.focus();c.value='Marta'}"
  );
  await g.js("document.querySelector('[data-language=it]').click()");
  await sleep(300);
  check(
    'changing language asks before losing a text',
    await g.js("confirm.open&&document.documentElement.lang==='en'")
  );
  await g.js('confirm.close()');
}
async function languages() {
  const g = await asGm('D3');
  await g.go('/builder');
  await g.js("document.cookie='language=en;path=/'");
  await send(g, { command: 'type.new', name: 'Zeta', plural: 'Zete', role: '' });
  await sleep(2600);
  check(
    'the first window keeps its language',
    (await g.js('document.body.innerText')).includes('New template') &&
      (await send(g, { command: 'type.new', name: '', plural: 'x' })).includes('Write')
  );
  await g.go('/builder');
  check('the new page is in the new language', (await g.js('document.documentElement.lang')) === 'en');
  await g.js("document.cookie='language=it;path=/'");
}
// The language sits in a cookie shared by all windows, so it is checked on its own.
await Promise.all([names(), conflicts()]);
await paste();
await languages();
check(
  'errors in the browser',
  !b.err.filter((e) => !/status of 4/.test(e)).length,
  b.err
    .filter((e) => !/status of 4/.test(e))
    .slice(0, 4)
    .join('\n')
);
finish(b, 'notices');
