// What the Game Master shows at the table: the picture, the message and the grid with the pieces to drag.
import { asGm, check, finish, send, theBrowser } from './common.mjs';
import { sleep, tok } from './cdp.mjs';

const g = await asGm('D');
const a = await (await theBrowser()).page(tok.a, 1280, 860);
await g.go('/');
await a.go('/');
const has = (page, selector) => page.js(`!!document.querySelector('${selector}')`);
const open = (id) => g.js(`document.querySelector('#tool-${id} > summary').click()`);
const visit = (page, section) => page.go('/?s=' + section);

// the characters open and close with a click on the row, and the one in turn is already open
const rows = (page) => page.js(`[...document.querySelectorAll('.unfold')].map(x=>+x.open).join('')`);
check('only the one in turn is open', /^10+$/.test(await rows(g)), await rows(g));
const click = (page, selector) => page.js(`document.querySelector('${selector}').click()`);
await click(g, '.fighter:nth-child(2) summary .name');
check('opened with a click on the name', /^110+$/.test(await rows(g)), await rows(g));
await sleep(1500);
check('and it stays open', /^110+$/.test(await rows(g)), await rows(g));
await click(g, '.fighter:nth-child(2) summary .name');
check('closed with another click', /^10+$/.test(await rows(g)), await rows(g));
check('players find their own open', /^10+$/.test(await rows(a)), await rows(a));
const acting = () => g.js(`document.querySelector('.unfold[open]')?.closest('.fighter').classList.contains('now')`);
await send(g, { command: 'scene.next' });
await sleep(1600);
check('the next one opens alone', /^10+$/.test(await rows(g)) && (await acting()), await rows(g));
await click(g, '.turns li:nth-child(4) button');
check('opened from the turns', /1.*1/.test(await rows(g)), await rows(g));
await visit(g, 'grid');
await click(g, '.turns li:nth-child(4) button');
await sleep(1200);
check('opened from the turns of another section', /1.*1/.test(await rows(g)), await rows(g));

// every section is in the tabs and in the left column
check(
  'same sections in both places',
  await g.js(
    `(()=>{const f=(q)=>[...document.querySelectorAll(q+' a')].map(x=>x.getAttribute('href')).join();return f('.table-tabs')===f('.submenu')&&f('.submenu').split(',').length===6})()`
  )
);

// what is shown, with the tools closed at first
await visit(g, 'pictures');
check('tools closed', !(await has(g, '.tool[open]')) && (await has(g, '#tool-picture')));
await g.photo('table_tools');

// a message
await open('message');
await g.js(
  `(()=>{const f=document.querySelector('#tool-message form');f.elements.title.value='A letter';f.elements.text.value='Come alone.';f.requestSubmit()})()`
);
await sleep(1600);
check('the player is told about it', await has(a, '.now-showing'));
await visit(a, 'pictures');
check(
  'the player reads the message',
  (await a.js(`document.querySelector('#shown')?.innerText||''`)).includes('Come alone.')
);

// a picture uploaded from the tool
await g.js(`(async()=>{const c=Object.assign(document.createElement('canvas'),{width:800,height:500}),x=c.getContext('2d');
  x.fillStyle='#d8cfb4';x.fillRect(0,0,800,500);x.fillStyle='#7d8f69';x.fillRect(80,60,260,180);x.fillStyle='#8aa4b8';x.fillRect(430,0,90,500);
  const b=await new Promise(r=>c.toBlob(r,'image/png')),t=new DataTransfer();t.items.add(new File([b],'map.png'));
  const i=document.querySelector('#tool-picture input[type=file]');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await sleep(1800);
check('the player sees the picture', await a.js(`(document.querySelector('#shown img')?.naturalWidth||0)===800`));
await g.photo('table_picture');
await send(g, { command: 'show.clear' });

// the grid
const image = await g.js(
  `new URLSearchParams(document.querySelector('#tool-picture .thumb').dataset.command).get('image')`
);
await visit(g, 'grid');
await visit(a, 'grid');
await send(g, { command: 'board.open' });
await send(g, { command: 'board.image', image });
await send(g, { command: 'board.marker', name: 'Chest' });
await sleep(1500);
check('both see the grid', (await has(g, '#grid')) && (await has(a, '#grid')));
check('the player moves one piece only', (await a.js(`document.querySelectorAll('.piece.movable').length`)) === 1);

/** Drags a piece to a square with real pointer events. */
const drag = (page, piece, x, y, drop = true) =>
  page.js(`(()=>{const n=document.querySelector('${piece}'),s=document.getElementById('grid'),m=s.getScreenCTM(),
    at=(x,y)=>{const p=new DOMPoint(x*10+5,y*10+5).matrixTransform(m);return{clientX:p.x,clientY:p.y,pointerId:1,bubbles:true}},
    from=at(+n.dataset.x,+n.dataset.y),to=at(${x},${y});
    n.dispatchEvent(new PointerEvent('pointerdown',from));
    document.dispatchEvent(new PointerEvent('pointermove',to));
    ${drop ? "document.dispatchEvent(new PointerEvent('pointerup',to));" : ''}
    return n.id})()`);
const where = (page, id) =>
  page.js(
    `(()=>{const n=document.getElementById('${id}');return n.dataset.x+','+n.dataset.y+' '+n.getAttribute('transform')})()`
  );

const mine = await drag(a, '.piece.movable', 6, 3);
await sleep(1500);
check('dragged by the player', (await where(a, mine)) === '6,3 translate(65 35)', await where(a, mine));
check('and the Game Master sees it', (await where(g, mine)) === '6,3 translate(65 35)', await where(g, mine));

// while a piece is in the hand, the refresh does not take it away
await drag(g, `#${mine}`, 9, 5, false);
await send(a, { command: 'roll.free', formula: '1d6' });
await sleep(1600);
check('the piece stays in the hand', (await where(g, mine)).endsWith('translate(95 55)'), await where(g, mine));
await g.js(`document.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true}))`);
check('and goes back when let go', (await where(g, mine)).endsWith('translate(65 35)'), await where(g, mine));

// the arrow keys, and a click on the piece followed by a click on a square
await g.js(
  `document.getElementById('${mine}').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))`
);
await sleep(700);
check('arrow key', (await where(g, mine)).startsWith('7,3'), await where(g, mine));
await g.js(`(()=>{const n=document.getElementById('${mine}'),s=document.getElementById('grid'),
  at=(x,y)=>{const p=new DOMPoint(x*10+5,y*10+5).matrixTransform(s.getScreenCTM());return{clientX:p.x,clientY:p.y,pointerId:1,bubbles:true}};
  for(const k of ['pointerdown','pointerup'])n.dispatchEvent(new PointerEvent(k,at(7,3)));n.dispatchEvent(new MouseEvent('click',at(7,3)));
  s.dispatchEvent(new MouseEvent('click',at(2,6)))})()`);
await sleep(700);
check('click and click', (await where(g, mine)).startsWith('2,6'), await where(g, mine));
check(
  'no errors shown',
  !(await g.js(`document.getElementById('notices').innerText`)),
  await g.js(`document.getElementById('notices').innerText`)
);
check(
  'no name is cut by the edge',
  await g.js(
    `[...document.querySelectorAll('.piece')].every(n=>{n.classList.add('picked');const a=n.querySelector('.piece-name').getBoundingClientRect(),b=document.getElementById('grid').getBoundingClientRect();n.classList.remove('picked');return a.width>0&&a.left>=b.left-1&&a.right<=b.right+1&&a.bottom<=b.bottom+1})`
  )
);
await g.js(`document.querySelector('.piece').classList.add('picked')`);
await open('background');
await g.photo('table_grid', true);
await a.photo('table_player');

// nothing sticks out on a phone
const phone = await asGm('D', 390, 844);
await send(g, { command: 'inventory.prepare' });
for (const section of ['', 'grid', 'log', 'clocks', 'pictures', 'inventory']) {
  await visit(phone, section);
  await phone.js(`document.querySelectorAll('.tool, .unfold').forEach(x=>{x.open=true})`);
  await sleep(200);
  check('fits a phone ' + section, await phone.js('document.documentElement.scrollWidth<=innerWidth'));
  check(
    'the open tab is in view ' + section,
    await phone.js(
      `(()=>{const r=document.querySelector('.table-tabs .here').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()`
    )
  );
}

// inventories from the page of a player
await visit(a, 'inventory');
await a.js(
  `(()=>{const f=document.querySelector('.inventory .add-thing');f.elements.name.value='Lantern';f.requestSubmit()})()`
);
await sleep(900);
await a.js(`document.querySelector('.things .step[title="One more"]').click()`);
await sleep(900);
check(
  'added and counted',
  (await a.js(`document.querySelector('.things li')?.innerText||''`)).replace(/\s+/g, ' ').includes('Lantern − 2 +')
);
check('others cannot be changed', (await a.js(`document.querySelectorAll('.inventory .add-thing').length`)) === 2);
await a.photo('inventory_player');
await phone.photo('table_phone');
finish(await theBrowser(), 'shared table');
