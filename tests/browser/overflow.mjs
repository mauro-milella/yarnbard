// Tries every page at eleven widths and reports texts that leave their box. Usage: PORT=8142 node tests/browser/overflow.mjs
import { open, tok, sleep } from './cdp.mjs';
import { ADDRESSES } from './addresses.mjs';
const M = `(()=>{const o=[];for(const e of document.querySelectorAll('main a,main button,main .box,main .card,main .cards-choice span,main .frame,main .menu,.groups .numbers div,nav a,nav button,#side a,#side button,#side .box,.turns *')){if(!e.offsetParent||e.closest('.invite'))continue;const q=e.getBoundingClientRect(),c=getComputedStyle(e);if(c.display==='inline'||c.overflowX!=='visible')continue;const edge=parseFloat(c.borderLeftWidth)>0?3:-1;const w=document.createTreeWalker(e,4);let n;while(n=w.nextNode()){if(!n.data.trim()||getComputedStyle(n.parentElement).overflowX!=='visible'||n.parentElement.closest('svg'))continue;const g=document.createRange();g.selectNodeContents(n);let x=0;for(const r of g.getClientRects())x=Math.max(x,r.right-(q.right-edge),q.left+edge-r.left);if(x>0.5){o.push(Math.round(x)+' '+(e.className||e.tagName)+' ['+n.data.trim().slice(0,30)+']');break}}}return[...new Set(o)].slice(0,8).join(' ; ')})()`;
const b = await open();
await Promise.all(
  Object.entries(ADDRESSES).map(async ([n, u]) => {
    const p = await b.page(tok.gm, 1440, 900);
    await p.js(`document.cookie='world=D;path=/';document.cookie='language=${process.env.LANGUAGE || 'en'};path=/'`);
    await p.go(u);
    await p.js("document.querySelectorAll('main details').forEach(d=>d.open=true)");
    for (const w of [390, 740, 900, 1024, 1180, 1280, 1366, 1410, 1536, 1920, 2400]) {
      await p.measure(w, 900);
      await sleep(120);
      const m = await p.js(M);
      if (m) console.log(n, w, m);
    }
  })
);
b.close();
process.exit(0);
