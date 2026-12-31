// Looks for words broken in half and for text squeezed into narrow columns. Usage: PORT=8142 node tests/browser/words.mjs [WORLD]
import { open, tok, sleep } from './cdp.mjs';
const W = process.argv[2] || 'D',
  WIDE = [360, 390, 600, 740, 900, 1024, 1180, 1280, 1366, 1440, 1600, 1920];
const M = `(()=>{const o=new Set();const w=document.createTreeWalker(document.querySelector('#view')||document.body,4);let n;const g=document.createRange();
 while(n=w.nextNode()){const p=n.parentElement;if(!n.data.trim()||p.closest('svg,script,style,code,.prose,textarea,option,.ql'))continue;if(!p.checkVisibility())continue;
  for(const m of n.data.replace(/https?:\\S+/g,x=>' '.repeat(x.length)).matchAll(/[\\p{L}\\p{N}]{3,}/gu)){g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);const r=[...g.getClientRects()].filter(x=>x.width>0);if(r.length>1&&r[r.length-1].top-r[0].top>4){const c=p.closest('[class]');o.add('BROKEN '+m[0]+' in '+(c?.className||p.tagName))}}
  g.selectNodeContents(n);const R=[...g.getClientRects()],rows=new Set(R.map(x=>Math.round(x.top))).size,car=n.data.trim().length;if(rows>=4&&car/rows<9)o.add('TIGHT '+n.data.trim().slice(0,30)+' in '+(p.closest('[class]')?.className||p.tagName))}
 return [...o].slice(0,12)})()`;
const b = await open(),
  g0 = await b.page(tok.gm);
const LANGUAGE = process.env.LANGUAGE || 'en';
const prepare = (p) =>
  p.js(
    `document.cookie='world='+encodeURIComponent(${JSON.stringify(
      W
    )})+';path=/';document.cookie='language=${LANGUAGE};path=/'`
  );
await prepare(g0);
await g0.go('/builder');
const types = await g0.js("[...document.querySelectorAll('[data-drag-type]')].map(x=>x.dataset.dragType)");
const sheets = await g0.js("fetch('/titles',{headers:{'X-Yarnbard':'1'}}).then(r=>r.text())").then((t) => {
  const v = new Map();
  for (const r of t.split('\n').map((x) => x.split('\t'))) if (r[2] && !v.has(r[2])) v.set(r[2], r[1]);
  return [...v.values()];
});
const U = [
  '/',
  '/worlds',
  '/options',
  '/world',
  '/guide',
  '/generator',
  '/create',
  '/listing',
  '/builder',
  ...types.flatMap((t) => [
    '/listing?t=' + t,
    `/builder?t=${t}`,
    `/builder?t=${t}&s=actions`,
    `/builder?t=${t}&s=look`,
  ]),
  ...sheets.map((f) => '/sheet?f=' + encodeURIComponent(f)),
];
const found = new Map();
let views = 0;
await Promise.all(
  [0, 1, 2, 3].map(async (k) => {
    const p = await b.page(tok.gm);
    await prepare(p);
    for (let i = k; i < U.length; i += 4) {
      await p.go(U[i]);
      views++;
      await p.js("document.querySelectorAll('main details:not(.command)').forEach(d=>d.open=true)");
      for (const w of WIDE) {
        await p.measure(w, 900);
        await sleep(50);
        for (const m of await p.js(M)) {
          const c = found.get(m) || [];
          c.push(U[i] + '@' + w);
          found.set(m, c);
        }
      }
    }
  })
);
for (const [m, c] of found) console.log(m, '|', c.length, c[0]);
console.log(`words: ${views * WIDE.length - found.size} passed, ${found.size} failed, ${views} pages`);
b.close();
process.exit(found.size ? 1 : 0);
