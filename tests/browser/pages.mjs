// Browser checks. Usage: PORT=8142 node tests/browser/pages.mjs (server running, world "D" already created by tests/server/seed.py)
import { tok, sleep } from './cdp.mjs';
import { check, results, finish, theBrowser, asGm, write } from './common.mjs';
const b = await theBrowser();
const clic = (p, t, where = '') =>
  p.js(
    `(()=>{const e=[...document.querySelectorAll('${where} button, ${where} a, ${where} summary')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(
      t
    )})&&b.offsetParent);if(!e)return false;e.click();return true})()`
  );
const text = (p, q = 'body') => p.js(`document.querySelector(${JSON.stringify(q)})?.innerText||''`);
const count = (p, q) => p.js(`document.querySelectorAll(${JSON.stringify(q)}).length`);
// The three parts use different worlds and run together.
async function table() {
  const g = await asGm('D'),
    a = await b.page(tok.a, 390, 844);
  await g.go('/');
  await a.go('/');
  // dice: advantage, animation, back to normal, everyone sees them
  await clic(g, 'Advantage', '#modes');
  check('advantage chosen', (await count(g, '#modes [data-mode=better].here')) === 1);
  await clic(g, '1d20', '.tray-dice');
  await sleep(350);
  check('visible roll', !(await g.js("document.getElementById('tumble').hidden")));
  await sleep(700);
  check('total', /^\d+$/.test(await text(g, '#tumble strong')), await text(g, '#tumble'));
  check('two dice', (await count(g, '#tumble .rolled-die')) === 2);
  await g.photo('n_tumble');
  check('back to normal', (await count(g, '#modes [data-mode=""].here')) === 1);
  await sleep(800);
  check('the player sees it', (await text(a, '#tumble')).length > 0);
  await sleep(2600);
  check('it goes away', await g.js("document.getElementById('tumble').hidden"));
  check('no false alarm about the server', !(await text(g, '#notices')), await text(g, '#notices'));
  // action with a target
  await g.js("document.querySelector('.fighter.of-turn .command > summary, .fighter .command > summary')?.click()");
  await sleep(200);
  await g.photo('n_action');
  const pre = await count(g, '#log li');
  await g.js("[...document.querySelectorAll('.command[open] button')].find(b=>b.offsetParent)?.click()");
  await sleep(900);
  check('action in the log', (await text(g, '#log')).length > 0 && (await count(g, '#log li')) >= pre);
  const turn = await text(g, '.order, .turns, #turns');
  await clic(g, 'Next');
  await sleep(700);
  // wrong free formula
  await write(g, 'form[data-roll] input[name=formula]', '2d6 + joe');
  await clic(g, 'Roll', '#tray');
  await sleep(600);
  check('clear error', /joe/i.test(await text(g)), '');
  // report a field from the sheet, without a reload
  await g.go('/sheet?f=Characters/Silvan%20Moonsilver.md');
  await g.js('window.sign=1');
  await g.js(
    "{const c=[...document.querySelectorAll('.box.digit')].find(x=>x.innerText.startsWith('Strength')||x.innerText.includes('Strength')).querySelector('input');c.focus();c.select();document.execCommand('insertText',false,'18');c.dispatchEvent(new Event('change',{bubbles:true}));c.blur()}"
  );
  await sleep(1500);
  await g.go('/sheet?f=Characters/Silvan%20Moonsilver.md');
  check(
    'strength saved',
    (await g.js(
      "[...document.querySelectorAll('.box.digit')].find(x=>x.innerText.includes('Strength')).querySelector('input').value"
    )) === '18'
  );
  await g.js(
    "{const c=document.querySelector('input[data-suggest=weapon]');c.focus();c.value='crossbow';c.dispatchEvent(new Event('input',{bubbles:true}))}"
  );
  await sleep(500);
  check(
    'weapon suggestion',
    (await text(g, '.listing-menu')).includes('Light crossbow'),
    await text(g, '.listing-menu')
  );
  await g.btnActual('Enter', 13);
  await sleep(900);
  check('weapon linked', (await text(g, 'main')).includes('Light crossbow'));
  await g.photo('n_sheet', true);
  await g.js("document.querySelectorAll('main details.fold').forEach(d=>d.open=true)");
  await sleep(200);
  check('bonus on the sheet', /Arcana\s*\+5/.test(await text(g, 'main')));
  // Ctrl+Z outside the fields undoes, with Shift it repeats
  const weapon = async () => (await text(g, 'main')).includes('Light crossbow'),
    zeta = (m) =>
      g.js(
        `document.activeElement?.blur();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,shiftKey:${m},bubbles:true,cancelable:true}))`
      );
  await zeta(false);
  await sleep(1200);
  check('Ctrl+Z undoes', !(await weapon()));
  await zeta(true);
  await sleep(1200);
  check('Ctrl+Shift+Z repeats', await weapon());
  // two people on the same long text: neither version is lost
  const area = "textarea[data-field*='traits_and_bonds']";
  await g.js(`{const c=document.querySelector("${area}");c.focus();c.value='Il mine text';c.dataset.dirty='1'}`);
  await g.js(
    `fetch('/action',{method:'POST',headers:{'X-Yarnbard':'1','Content-Type':'application/x-www-form-urlencoded'},body:document.querySelector("${area}").dataset.field+'&value=Un%20other%20text'})`
  );
  await sleep(2600);
  await g.js(`document.querySelector("${area}").dispatchEvent(new Event('change',{bubbles:true}))`);
  await sleep(700);
  check(
    'conflict notice',
    (await text(g, '.fork')).includes('Un other text') &&
      (await g.js(`document.querySelector("${area}").value`)) === 'Il mine text',
    await text(g, '#notices')
  );
  await g.photo('n_fork');
  await clic(g, 'Keep mine', '.fork');
  await sleep(900);
  await g.go('/sheet?f=Characters/Silvan%20Moonsilver.md');
  check('mine is kept', (await g.js(`document.querySelector("${area}").value`)) === 'Il mine text');
  // the server stops answering for a moment: the text stays and saves itself
  await g.js(
    `{window.actual=window.fetch;window.fetch=()=>Promise.reject(new Error('down'));const c=document.querySelector("${area}");c.focus();c.value='Written without net';c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('change',{bubbles:true}));c.blur()}`
  );
  await sleep(600);
  const keeps = (await g.js(`document.querySelector("${area}").value`)) === 'Written without net';
  await g.js('window.fetch=window.actual');
  await sleep(5200);
  await g.go('/sheet?f=Characters/Silvan%20Moonsilver.md');
  check(
    'saved when the server is back',
    keeps && (await g.js(`document.querySelector("${area}").value`)) === 'Written without net'
  );
  // a drawn entry is shown large
  await a.go('/');
  await g.go('/generator');
  await clic(g, 'To everyone');
  await sleep(1500);
  check('the drawn entry is shown', (await text(g, '#tumble')).length > 3 && (await text(a, '#tumble')).length > 3);
  check('tiles do not show code', !(await text(g, 'main .cards')).includes('{'));
  check(
    'on a phone mine comes first',
    (await a.js("document.querySelector('.fighter').innerText")).match(/Your character|Your turn/)
  );
  await a.photo('n_tel_mine');
}
async function builder() {
  const g = await asGm('D2');
  await g.go('/builder');
  await clic(g, 'New template');
  await sleep(200);
  await write(g, "form[data-form*='type.new'] input[name=name]", 'Faction');
  await write(g, "form[data-form*='type.new'] input[name=plural]", 'Factions');
  check(
    'a role must be chosen',
    !(await g.js(`document.querySelector("form[data-form*='type.new']").checkValidity()`))
  );
  await g.js(`document.querySelector("form[data-form*='type.new'] input[value=other]").click()`);
  await g.photo('n_new');
  await g.js(
    `{const f=document.querySelector("form[data-form*='type.new']");f.requestSubmit(f.querySelector('button.strong')||undefined)}`
  );
  await sleep(1300);
  check(
    'the template opens',
    (await g.js('location.search')).includes('t=faction') && (await text(g, 'h1')).startsWith('Faction'),
    await g.js('location.href')
  );
  await g.js('document.querySelector(\'[data-command*="field.pack"]\')?.click()');
  await sleep(900);
  const np = await count(g, '.piece');
  check('ready-made group', np >= 3, np);
  await g.photo('n_template', true);
  const order = () => g.js("[...document.querySelectorAll('.piece')].map(x=>x.dataset.drag).join()");
  const o1 = await order();
  await g.js(
    "{const p=[...document.querySelectorAll('.piece')],d=new DataTransfer();const e=(t,x)=>x.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:d}));e('dragstart',p[p.length-1]);e('dragover',p[0]);e('drop',p[0]);e('dragend',p[p.length-1])}"
  );
  await sleep(900);
  const o2 = await order();
  check('dragging', o1 !== o2 && o2.split(',')[0] === o1.split(',').at(-1), o1 + ' > ' + o2);
  await clic(g, 'Undo', '#side');
  await sleep(900);
  check('undo the move', (await order()) === o1, await order());
  await g.js("document.querySelector('.piece').click()");
  await sleep(700);
  check('field on the right', (await count(g, '#side .formula')) > 0);
  await write(g, '#side .formula', '2d6 + dunno');
  await sleep(1500);
  check(
    'broken formula is reported',
    (await text(g, '#side')).includes('dunno'),
    (await text(g, '#side')).slice(0, 200)
  );
  await g.photo('n_field');
  await g.js("document.querySelector('#side .formula').focus()");
  await g.js("document.querySelector('#side .formula-names')?.closest('details')?.setAttribute('open','')");
  const val = await g.js("document.querySelector('#side .formula').value");
  await g.js("document.querySelector('#side [data-insert]')?.click()");
  check('insert a name', (await g.js("document.querySelector('#side .formula').value")) !== val);
  // guided tour: it stops, resumes, leads back to the right place and goes back. The whole route is in tests/browser/tour.mjs
  await g.go('/guide');
  await clic(g, 'Start the tour');
  await sleep(1000);
  const bubble = () => text(g, '#tour');
  check(
    'the tour starts from the worlds',
    (await g.js('location.pathname')) === '/worlds' && (await bubble()).includes('classic character')
  );
  await clic(g, "Let's begin", '#tour');
  await sleep(500);
  check(
    'the section starts closed',
    !(await g.js("document.querySelector('#new-world').open")) && (await bubble()).includes('New world')
  );
  await g.js("document.querySelector('#new-world > summary').click()");
  await sleep(600);
  await clic(g, 'Next', '#tour');
  await sleep(500);
  check('points at the system', (await bubble()).includes('Choose the story with the 5E rules'));
  await clic(g, 'Back', '#tour');
  await sleep(500);
  check('goes back', (await bubble()).includes('The ready-made systems'));
  await clic(g, 'Next', '#tour');
  await sleep(500);
  await g.go('/generator');
  await sleep(1600);
  check('a lost reader is offered a way back', (await bubble()).includes('another page'));
  await clic(g, 'Take me there', '#tour');
  await sleep(1000);
  check(
    'brought back',
    (await g.js('location.pathname')) === '/worlds' && (await bubble()).includes('Choose the story with the 5E rules')
  );
  await clic(g, 'Leave', '#tour');
  await sleep(500);
  check('exit', (await count(g, '#tour')) === 0 && (await text(g, 'main')).includes('Continue the tour'));
  await g.go('/guide');
  check('it does not come back by itself', (await count(g, '#tour')) === 0);
  await clic(g, 'Continue the tour');
  await sleep(500);
  check('resumed', (await bubble()).includes('Choose the story with the 5E rules'));
  await clic(g, 'Leave', '#tour');
  // a template is deleted from its tile, with the dialog of the app, and comes back with Undo
  await g.go('/builder');
  const cards = () => count(g, '[data-drag-type]'),
    howmany = await cards();
  await g.js("document.querySelector('.world:has([data-drag-type=faction]) > .small').click()");
  await sleep(200);
  check('asks for confirmation', (await text(g, '#confirm')).includes('Faction'));
  await clic(g, 'Release everything', '#confirm');
  await sleep(500);
  check('changes their mind', (await cards()) === howmany);
  await g.js("document.querySelector('.world:has([data-drag-type=faction]) > .small').click()");
  await sleep(200);
  await clic(g, 'Delete', '#confirm');
  await sleep(1000);
  check('template deleted', (await cards()) === howmany - 1);
  await clic(g, 'Undo', '#side');
  await sleep(1000);
  check('template restored', (await cards()) === howmany);
  // long sections start closed and the browser remembers the open ones
  await g.js("document.cookie='world=D2;path=/'");
  await g.go('/sheet?f=Characters/Brenna%20Oakshield.md');
  const long = `document.querySelector('main [data-fold$="Skills"]')`;
  check('skills closed', (await g.js(long + '.open')) === false);
  await g.js(long + ".querySelector('summary').click()");
  await sleep(1500);
  check('stays open', (await g.js(long + '.open')) === true);
  await g.go('/sheet?f=Characters/Brenna%20Oakshield.md');
  check('still open afterwards', (await g.js(long + '.open')) === true);
  await g.go('/guide');
  check(
    'manual closed',
    await g.js(
      "[...document.querySelectorAll('.manual details')].length>5&&!document.querySelector('.manual details[open]')"
    )
  );
  // worlds and creation
  await g.go('/worlds');
  await g.js("document.querySelector('[data-delete=D3]').click()");
  const el = () =>
      g.js("[document.querySelector('#delete').open,document.querySelector('#delete .strong').disabled].join()"),
    shut = await el();
  await g.js(
    "{const i=document.querySelector('#delete input');i.value='delete';i.dispatchEvent(new Event('input',{bubbles:true}))}"
  );
  check('deleting a world needs the word', shut === 'true,true' && (await el()) === 'true,false', shut);
  await g.js("document.querySelector('[data-close-delete]').click()");
  check(
    'leaves everything as it is',
    (await el()) === 'false,false' && (await g.js("!!document.querySelector('[data-delete=D3]')"))
  );
  await g.js("document.querySelector('#new-world').open=true");
  check(
    'a ready-made system asks nothing else',
    await g.js("document.querySelector('[data-if^=base]')?.hidden!==false")
  );
  await write(g, 'input[name=name]', 'Trial browser');
  await g.js('document.querySelector(\'.cards-choice input[value*="3-ready"]\').click()');
  await g.js("document.querySelector('input[name=full][value=yes]')?.click()");
  await clic(g, 'Create the world');
  await sleep(1500);
  check(
    'world open',
    (await g.js('location.pathname')) === '/' &&
      (await text(g)).includes('In the scene') &&
      !(await count(g, '.fighter')),
    await g.js('location.href')
  );
  await g.photo('n_stories', true);
  await g.js("document.cookie='world=D2;path=/'");
  await g.go('/listing?t=png');
  await clic(g, '+ Create');
  await sleep(600);
  await g.photo('n_create');
}
async function narrow() {
  const g = await asGm('D3'),
    a = await b.page(tok.a3, 390, 844);
  for (const [n, u] of [
    ['table', '/'],
    ['sheet', '/sheet?f=Characters/Brenna%20Oakshield.md'],
    ['guide', '/guide'],
  ]) {
    await a.go(u);
    check(
      'phone ' + n,
      await a.js('document.documentElement.scrollWidth<=innerWidth'),
      await a.js('document.documentElement.scrollWidth')
    );
    await a.photo('n_tel_' + n);
  }
  await g.measure(390, 844);
  for (const u of [
    '/',
    '/builder',
    '/builder?t=character&s=actions',
    '/builder?t=character&d=field:strength',
    '/worlds',
    '/generator',
    '/options',
    '/world',
    '/listing?t=monster',
    '/guide',
  ]) {
    await g.go(u);
    check(
      'gm narrow ' + u,
      await g.js('document.documentElement.scrollWidth<=innerWidth'),
      await g.js('document.documentElement.scrollWidth')
    );
  }
}
for (const x of await Promise.allSettled([table(), builder(), narrow()]))
  if (x.status === 'rejected') {
    results.failed++;
    console.log(x.reason.stack);
  }
{
  check(
    'errors in the browser',
    !b.err.filter((e) => !/status of 4/.test(e)).length,
    b.err
      .filter((e) => !/status of 4/.test(e))
      .slice(0, 4)
      .join('\n')
  );
  finish(b, 'pages');
}
