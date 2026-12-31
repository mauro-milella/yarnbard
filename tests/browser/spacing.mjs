// Photographs every page at several widths, with its sections open, and reports overflows, misaligned buttons and holes in the grids.
// Usage: PORT=8142 node tests/browser/spacing.mjs [widths separated by commas]
import { open, tok, sleep } from './cdp.mjs';
import { ADDRESSES } from './addresses.mjs';
const b = await open(),
  L = (process.argv[2] || '1440,1920,1024,390').split(',').map(Number);
const MIS = `(()=>{const r=[],W=innerWidth,vis=e=>e.offsetParent&&e.getBoundingClientRect().width>0;
if(document.documentElement.scrollWidth>W)r.push('overflows '+document.documentElement.scrollWidth);
// buttons in a row with a field: their bottom must match that of the box
for(const f of document.querySelectorAll('main form,#side form,main .row,#side .row')){if(!vis(f))continue;const q=[...f.children].flatMap(x=>x.matches('.field')?[x.querySelector('input:not([type=checkbox]):not([type=radio]),.menu,button')]:x.matches('button,a')?[x]:[]).filter(x=>x&&vis(x)).map(x=>[x,x.getBoundingClientRect()]);
for(let i=1;i<q.length;i++){const[a,A]=q[i-1],[c,C]=q[i];const row=A.top<C.bottom&&C.top<A.bottom;if(row&&Math.abs((A.top+A.bottom)-(C.top+C.bottom))>5)r.push('crooked: '+(a.name||a.textContent).slice(0,20)+' / '+(c.name||c.textContent).slice(0,20)+' '+Math.round(((C.top+C.bottom)-(A.top+A.bottom))/2))}}
// columns with very different heights
for(const g of document.querySelectorAll('.columns,.grid,.table')){const c=[...g.children].filter(vis).map(x=>x.getBoundingClientRect());const rows={};for(const x of c)(rows[Math.round(x.top)]??=[]).push(x.height);for(const k in rows){const h=rows[k];if(h.length>1&&Math.max(...h)-Math.min(...h)>260)r.push('columns unbalanced '+g.className+' '+h.map(Math.round))}}
return r.join(' | ')})()`;
try {
  for (const w of L)
    await Promise.all(
      Object.entries(ADDRESSES).map(async ([n, u]) => {
        const p = await b.page(tok.gm, w, w < 500 ? 844 : 900);
        await p.js("document.cookie='world=D;path=/'");
        await p.go(u);
        await p.js(
          "document.querySelectorAll('main details:not(.command):not(.others)').forEach(d=>{if(d.className!=='command')d.open=true})"
        );
        await sleep(150);
        const m = await p.js(MIS);
        if (m) console.log(w, n, m);
        await p.photo(`s_${n}_${w}`, true);
      })
    );
} catch (e) {
  console.log(e.stack);
} finally {
  if (b.err.length) console.log(b.err.slice(0, 3));
  b.close();
}
