'use strict';
// The texts are written in English. In Italian the page loads it.js first, which holds the translation of each one.
const tr = (sentence, ...values) => {
  let i = 0;
  return (window.ITALIAN?.[sentence] ?? sentence).replace(/\{(\d?)\}/g, (_, n) => values[n ? n - 1 : i++]);
};
// Asks the server for the page every second and applies only what changed.
const view = document.getElementById('view');
const notices = document.getElementById('notices');
const search = document.getElementById('search'),
  newDialog = document.getElementById('new');
let fingerprint = view.dataset.h,
  waiting = 1000,
  timer = 0,
  refreshCount = 0,
  offline = false;

function notify(text, bad) {
  const p = document.createElement('p');
  p.textContent = text;
  if (bad) p.className = 'bad';
  notices.append(p);
  setTimeout(() => p.remove(), 4500);
}

// Every request says which world this page shows, so two browser tabs never get mixed up.
// It also says which language it was drawn in, because another window may have changed it.
const world = {
  'X-Language': document.documentElement.lang,
  ...(document.body.dataset.world ? { 'X-World': document.body.dataset.world } : {}),
};
const read = (url) => fetch(url, { headers: world });
/** The sheets of the world as rows of name, folder and type, or nothing if the server does not answer. */
async function readTitles() {
  const r = await read('/titles').catch(() => null);
  if (!r?.ok) return null;
  return (await r.text())
    .split('\n')
    .filter(Boolean)
    .map((row) => row.split('\t'));
}
function post(url, body, type) {
  return fetch(url, {
    method: 'POST',
    headers: { ...world, 'X-Yarnbard': '1', 'Content-Type': type || 'application/x-www-form-urlencoded' },
    body: body,
  });
}

// ---------- differences ----------
const key = (n) => (n.nodeType === 1 ? n.id || '' : '');
// Two radio buttons with different values are different choices, even when they sit in the same place.
const entry = (n) =>
  n.nodeName === 'INPUT' && /^(checkbox|radio)$/.test(n.type) ? n.name + '=' + n.getAttribute('value') : '';
const similar = (a, b) =>
  a.nodeType === b.nodeType && a.nodeName === b.nodeName && key(a) === key(b) && entry(a) === entry(b);

// What the server sent while a field was in use. It is applied when the field is free again.
const skipped = new WeakMap();
const choice = (c) => /^(checkbox|radio)$/.test(c.type) || c.nodeName === 'SELECT';
function realign(c) {
  // While someone types in a textarea, the saved value (without trailing spaces) leaves it alone until the field loses focus.
  if (c.nodeName === 'TEXTAREA' && c === document.activeElement) return;
  const n = skipped.get(c);
  if (n && c.isConnected && !c.dataset.dirty) {
    skipped.delete(c);
    fit(c, n, true);
  }
}
// In a form that has not been sent, what was typed stays, whatever the new page says.
const touched = (c) => !c.dataset.field && !choice(c) && c.type !== 'hidden' && c.value !== c.defaultValue;

function fit(old, fresh, free) {
  if (old.nodeType === 3) {
    if (old.data !== fresh.data) old.data = fresh.data;
    return;
  }
  if (old.nodeType !== 1 || old.dataset?.still) return;
  const field = /^(INPUT|TEXTAREA|SELECT)$/.test(old.nodeName);
  const inUse =
    field && !free && (old.dataset.dirty || (old.dataset.field && !choice(old) && document.activeElement === old));
  const written = field && touched(old);
  if (field) {
    if (inUse && old.dataset.field) skipped.set(old, fresh);
    else skipped.delete(old);
  }
  for (const a of [...old.attributes]) {
    if (fresh.hasAttribute(a.name) || a.name === 'open' || a.name === 'style' || a.name === 'data-dirty') continue;
    if (!(inUse && a.name === 'checked')) old.removeAttribute(a.name);
    if (a.name === 'checked' && !inUse) old.checked = false;
  }
  for (const a of fresh.attributes) {
    if (old.getAttribute(a.name) === a.value) continue;
    // A section opened or closed by hand stays as the reader left it.
    if (a.name === 'open') continue;
    if (inUse && old.dataset.field && (a.name === 'value' || a.name === 'checked')) continue;
    old.setAttribute(a.name, a.value);
    if (a.name === 'value' && field && !written && !inUse) old.value = a.value;
    if (a.name === 'checked') old.checked = true;
  }
  // Saving may have corrected the number that was typed, and then the field shows the real one.
  if (free && old.nodeName === 'INPUT' && !choice(old) && old.value !== old.defaultValue) old.value = old.defaultValue;
  if (old.nodeName === 'TEXTAREA') {
    if (!inUse && old.defaultValue !== fresh.defaultValue) {
      old.defaultValue = fresh.defaultValue;
      if (!written) old.value = fresh.defaultValue;
    }
    return;
  }
  if (old.nodeName === 'SELECT') {
    if (old.innerHTML === fresh.innerHTML || inUse) return;
    const was = old.value,
      form = !old.dataset.field;
    old.innerHTML = fresh.innerHTML;
    // In forms, a choice that has not been sent stays if it still exists.
    if (form && [...old.options].some((o) => o.value === was)) old.value = was;
    return;
  }
  children(old, fresh);
}

// Moving a piece of the page takes the cursor away from whoever is typing there, unless the browser can move it without detaching it.
const move = (where, n, before) => {
  if (where.moveBefore && n.isConnected && where.isConnected) where.moveBefore(n, before);
  else where.insertBefore(n, before);
};
function withCursor(perform) {
  const c = document.activeElement,
    writes = c?.matches?.('input, textarea') && !choice(c),
    base = writes && c.type !== 'number' ? [c.selectionStart, c.selectionEnd] : null;
  perform();
  if (!writes || document.activeElement === c || !c.isConnected) return;
  c.focus({ preventScroll: true });
  if (base && base[0] !== null) c.setSelectionRange(base[0], base[1]);
}

function children(old, fresh) {
  const withId = new Map();
  for (const n of old.children) if (n.id) withId.set(n.id, n);
  let here = old.firstChild;
  for (const n of [...fresh.childNodes]) {
    let chosen = null;
    if (n.nodeType === 1 && n.id && withId.has(n.id)) chosen = withId.get(n.id);
    else if (here && similar(here, n)) chosen = here;
    if (chosen && similar(chosen, n)) {
      if (chosen !== here) move(old, chosen, here);
      else here = here.nextSibling;
      fit(chosen, n);
    } else old.insertBefore(n, here);
  }
  while (here) {
    const after = here.nextSibling;
    here.remove();
    here = after;
  }
}

// ---------- refresh ----------
async function refresh() {
  clearTimeout(timer);
  const mine = ++refreshCount;
  let broken = null;
  if (!document.hidden && view.dataset.h) {
    const q = new URLSearchParams(location.search);
    q.set('p', location.pathname);
    q.set('h', fingerprint);
    let answered = false;
    try {
      const r = await read('/view?' + q);
      answered = true;
      if (mine !== refreshCount) return;
      if (r.status === 401) {
        location.reload();
        return;
      }
      if (r.status === 200) {
        const doc = new DOMParser().parseFromString('<body>' + (await r.text()), 'text/html');
        if (mine !== refreshCount) return;
        fingerprint = r.headers.get('X-Fingerprint');
        withCursor(() => children(view, doc.body));
        afterRefresh();
        showLatestRoll();
      }
      if (offline) {
        offline = false;
        notify(tr('Back online.'));
      }
      waiting = location.pathname === '/' ? 1000 : 2000;
    } catch (x) {
      if (mine !== refreshCount) return;
      // Only a failed request means that the server is silent. A mistake of this script is reported as such.
      if (answered) broken = x;
      else if (!offline) notify(tr('The server is not answering. Trying again.'), true);
      offline = !answered;
      waiting = 3000;
    }
  }
  timer = setTimeout(refresh, waiting);
  if (broken) reportError(broken);
}

// Long sections start closed, and this browser remembers the ones that were opened.
const views = new WeakSet();
let opened = new Set();
try {
  opened = new Set(JSON.parse(localStorage.getItem('fold') || '[]'));
} catch {
  /* everything starts closed again */
}
document.addEventListener(
  'toggle',
  (e) => {
    const k = e.target.dataset?.fold;
    if (!k) return;
    if (e.target.open) opened.add(k);
    else opened.delete(k);
    try {
      localStorage.setItem('fold', JSON.stringify([...opened]));
    } catch {
      /* it only lasts while the page is open */
    }
  },
  true
);

let sectionsView = null,
  turnSeen = '',
  queueView = null;
let outcomesSeen = [];
const readyRows = new Map();
function afterRefresh() {
  restoreOutcomes();
  for (const f of document.querySelectorAll('[data-if]')) {
    // "field=a,b" shows the piece for those values, "field=!a,b" for all the others.
    const [name, values] = f.dataset.if.split('='),
      except = values[0] === '!';
    const active =
      values
        .slice(except ? 1 : 0)
        .split(',')
        .includes(f.closest('form').elements[name].value) !== except;
    f.hidden = f.disabled = !active;
  }
  for (const d of view.querySelectorAll('[data-fold]'))
    if (!views.has(d)) {
      views.add(d);
      if (opened.has(d.dataset.fold)) d.open = true;
    }
  // A character opens when its turn comes and closes when it ends. In between, it stays as the reader left it.
  for (const d of view.querySelectorAll('.unfold')) {
    const before = readyRows.get(d.id) || '';
    if (before !== d.dataset.ready) d.open = !!d.dataset.ready;
    readyRows.set(d.id, d.dataset.ready);
  }
  // On a phone the sections of the table scroll sideways, and the open one must be in view.
  const sections = view.querySelector('.table-tabs');
  if (sections && sections !== sectionsView) {
    const f = sections.querySelector('.here');
    sections.scrollLeft = f.offsetLeft - sections.offsetLeft - 40;
    sectionsView = sections;
  }
  // In the turn strip, whoever acts now is always in view.
  const queue = view.querySelector('.turns ol'),
    now = queue?.querySelector('li.now');
  const whoNow = now?.querySelector('[data-sheet]')?.dataset.sheet || '';
  if (now && (turnSeen !== whoNow || queueView !== queue)) {
    const f = queue.getBoundingClientRect(),
      o = now.getBoundingClientRect();
    queue.scrollLeft += o.left - f.left - (f.width - o.width) / 2;
    turnSeen = whoNow;
    queueView = queue;
  }
  // Some choices only matter when at least two names have been entered.
  for (const f of view.querySelectorAll('[data-atleast]'))
    f.hidden = f.closest('form').querySelectorAll('.token').length < +f.dataset.atleast;
}

// A file name cannot contain some characters, and whoever typed the title has to know.
function warnIfRenamed(asked, where) {
  const f = where && (where.searchParams.get('done') || where.searchParams.get('f'));
  const name = f?.split('/').pop().replace(/\.md$/, '');
  if (asked && name && name !== asked.trim())
    notify(
      tr(
        'The sheet is called "{}", because the name is also the name of a file, so it cannot be too long or contain signs such as a comma or a question mark.',
        name
      )
    );
}

// Returns true when it worked, false when the server refused, null when it did not answer.
async function command(data, field) {
  const fromWhere = new URLSearchParams(location.search).get('f'),
    rename = data.get('command') === 'sheet.name';
  // While a sheet changes name the other fields wait, otherwise they would be saved under the old name.
  let finished;
  if (rename)
    renaming = new Promise((r) => {
      finished = r;
    });
  try {
    return await execute(data, field, fromWhere, rename);
  } finally {
    if (rename) {
      finished();
      renaming = null;
    }
  }
}
let renaming = null;
// After a rename the fields of the page stay the same, including the one being typed in.
function retitle(base, a) {
  // The same way of writing paths that the server uses.
  const written = (x) =>
    encodeURIComponent(x)
      .replace(/%2F/g, '/')
      .replace(/[!~*'()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const forms = [
    [written(base), written(a)],
    [base, a],
  ];
  for (const n of view.querySelectorAll('[data-field], [id], [for]'))
    for (const k of ['data-field', 'id', 'for']) {
      const v = n.getAttribute(k),
        x = v && forms.find(([x]) => v.includes(x));
      if (x)
        n.setAttribute(
          k,
          v.replace(x[0], () => x[1])
        );
    }
}
async function execute(data, field, fromWhere, rename) {
  let r, text;
  try {
    r = await post('/action', data);
    text = await r.text();
  } catch {
    notify(
      field
        ? tr('The server is not answering. What you wrote stays in the field and I will try again shortly.')
        : tr('The server is not answering, so the command was not sent.'),
      true
    );
    return null;
  }
  if (r.headers.get('X-Conflict') && field) {
    fork(field, text);
    return 'fork';
  }
  if (!r.ok) {
    notify(text, true);
    return false;
  }
  if (text && data.get('name')) warnIfRenamed(data.get('name'), new URL(text, location.href));
  if (text) {
    // Within the same page only what is needed changes, without a reload.
    const u = new URL(text, location.href);
    if (rename) retitle(data.get('f') || fromWhere, u.searchParams.get('f'));
    // Whoever moved to another sheet in the meantime stays there.
    if (
      rename &&
      data.get('f') &&
      location.pathname === '/sheet' &&
      new URLSearchParams(location.search).get('f') !== data.get('f')
    ) {
      await refresh();
      return true;
    }
    if (rename)
      dispatchEvent(
        new CustomEvent('renamed', { detail: { base: data.get('f') || fromWhere, a: u.searchParams.get('f') } })
      );
    if (u.pathname === location.pathname && u.pathname !== '/' && !(data.get('command') || '').startsWith('world.')) {
      history[data.get('command') === 'sheet.name' ? 'replaceState' : 'pushState'](null, '', u);
      await refresh();
      {
        const x = view.querySelector('.choice'),
          d = x?.closest('details');
        if (d) d.open = true;
      }
      view.querySelector('.choice')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else location.href = u;
    return true;
  }
  await refresh();
  return true;
}

// Deleting a world: the button turns on only after the word has been typed.
const deletion = document.getElementById('delete'),
  word = deletion?.querySelector('input'),
  deleteButton = deletion?.querySelector('.strong');
const wordMatches = () => word.value.trim().toLowerCase() === word.dataset.word;
function askDelete(name) {
  deletion.dataset.which = name;
  deletion.querySelector('h2').textContent = tr('Do you want to delete {}?', name);
  word.value = '';
  deleteButton.disabled = true;
  deletion.showModal();
  word.focus();
}
word?.addEventListener('input', () => {
  deleteButton.disabled = !wordMatches();
});
deletion?.querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (!wordMatches() || deleteButton.disabled) return;
  deleteButton.disabled = true;
  try {
    const r = await post(
      '/action',
      new URLSearchParams({ command: 'world.delete', world: deletion.dataset.which, word: word.value })
    );
    if (r.ok) {
      location.href = '/worlds';
      return;
    }
    notify(await r.text(), true);
  } catch {
    notify(tr('The server is not answering. The world has not been deleted.'), true);
  }
  deleteButton.disabled = false;
});

// Someone else changed the same text: the reader chooses which one to keep, and nothing is lost in the meantime.
const forks = new Map();
function fork(field, other) {
  // Each field has its own notice, which another conflict must not remove.
  const keyField = field.dataset.field,
    name = (field.labels?.[0]?.textContent || field.getAttribute('aria-label') || '').trim();
  forks.get(keyField)?.remove();
  const p = document.createElement('div'),
    text = document.createElement('p');
  p.className = 'fork bad';
  forks.set(keyField, p);
  text.textContent = tr(
    'While you were writing, somebody else changed this text, which is now "{}".',
    other.length > 160 ? other.slice(0, 160) + '...' : other
  );
  const btn = (name, perform) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.addEventListener('click', () => {
      p.remove();
      forks.delete(keyField);
      perform();
    });
    return b;
  };
  if (name) {
    const b = document.createElement('b');
    b.textContent = name;
    text.prepend(b, document.createElement('br'));
  }
  p.append(
    text,
    btn(tr('Keep mine'), () => {
      field.defaultValue = other;
      saveField(field);
    }),
    ' ',
    btn(tr('Take the other one'), () => {
      field.defaultValue = field.value = other;
      delete field.dataset.dirty;
    })
  );
  notices.append(p);
}

// ---------- commands ----------
// A question before an action that removes something. The confirm button repeats the name of the action.
const confirm = document.getElementById('confirm');
function ask(question, yes) {
  return new Promise((reply) => {
    // The second half of a double click lands on the backdrop and must not close the question.
    const opened = Date.now();
    let outcome = false;
    confirm.querySelector('p').textContent = question;
    confirm.querySelector('[data-confirm=yes]').textContent = yes;
    confirm.onclick = (e) => {
      const b = e.target.closest('[data-confirm]');
      if (b) outcome = b.dataset.confirm === 'yes';
      if (b || (e.target === confirm && Date.now() - opened > 400)) confirm.close();
    };
    confirm.onclose = () => reply(outcome);
    confirm.showModal();
    confirm.querySelector('[data-confirm=no]').focus();
  });
}
async function undo(b, skip) {
  const q = new URLSearchParams({ v: b.dataset.undo, n: b.dataset.howmany || 1 });
  if (b.dataset.redo) q.set('redo', '1');
  if (skip) q.set('skip', '1');
  let r, text;
  try {
    r = await post('/undo?' + q, '');
    text = await r.text();
  } catch {
    notify(tr('The server is not answering, so nothing has been undone.'), true);
    return;
  }
  if (r.headers.get('X-Skip') && !skip) {
    if (
      await ask(
        text + ' ' + tr('Do you want to leave it as it is and move on to the change before it?'),
        tr('Go to the one before')
      )
    )
      await undo(b, true);
    return;
  }
  if (!r.ok) notify(text, true);
  else if (!skip)
    notify(
      tr(
        b.dataset.redo
          ? 'I have redone "{}".'
          : +q.get('n') > 1
          ? 'I went back to before "{}".'
          : 'I have undone "{}".',
        text.replace(/"([^"]*)"/g, '«$1»')
      )
    );
  await refresh();
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.command) {
    if (b.dataset.ask && !(await ask(b.dataset.ask, b.textContent.trim()))) return;
    b.disabled = true;
    await command(new URLSearchParams(b.dataset.command));
    b.disabled = false;
  } else if (b.dataset.undo) {
    undo(b);
  } else if (b.dataset.open === 'search') openSearch();
  else if (b.dataset.copy) {
    // On plain http addresses the browser denies the clipboard, so the text stays selected.
    b.previousElementSibling.select();
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      notify(tr('Link copied.'));
    } catch {
      notify(
        document.execCommand('copy') ? tr('Link copied.') : tr('The link is selected and you can copy it with Ctrl+C.')
      );
    }
  } else if (b.dataset.language) {
    if (
      [...document.querySelectorAll('input, textarea')].some(
        (c) => touched(c) && c.closest('form') && c.type !== 'search'
      ) &&
      !(await ask(
        tr(
          'Changing the language reloads the page, and what you wrote without sending it is lost. Do you want to change it now?'
        ),
        tr('Change language')
      ))
    )
      return;
    document.cookie =
      'language=' + (b.dataset.language === 'en' ? 'en' : 'it') + ';path=/;max-age=31536000;samesite=lax';
    location.reload();
  } else if (b.dataset.theme) {
    document.documentElement.className = b.dataset.theme;
    document.cookie = 'theme=' + document.documentElement.className + ';path=/;max-age=31536000;samesite=lax';
  } else if (b.dataset.q !== undefined) changeQuery(b.dataset.q);
  else if (b.dataset.remove) removeToken(b.parentElement);
  else if (b.dataset.close) openSide('');
  else if (b.dataset.closeNew) closeNewDialog();
  else if (b.dataset.delete) askDelete(b.dataset.delete);
  else if (b.dataset.closeDelete) deletion.close();
  else if (b.dataset.sheet) openSheet(b.dataset.sheet);
  else if (b.dataset.roll) roll(b);
  else if (b.dataset.mode !== undefined) chooseMode(b);
  else if (b.dataset.insert) insert(b.dataset.insert);
  else if (b.dataset.name) {
    const c = b.closest('form').querySelector('[name=name], [name=opening]');
    c.value = b.dataset.name;
    c.dataset.dirty = '1';
  }
});

// ---------- right column ----------
function openSide(d) {
  const u = new URL(location.href);
  if (d) u.searchParams.set('d', d);
  else u.searchParams.delete('d');
  history.replaceState(null, '', u);
  for (const x of view.querySelectorAll('.choice')) x.classList.remove('choice');
  refresh().then(() => {
    const l = document.getElementById('side');
    if (l) l.scrollTop = 0;
  });
}
document.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  const v = e.target.closest('[data-side]');
  if (v) {
    e.preventDefault();
    openSide(v.dataset.side);
    return;
  }
  // A link inside a text opens the preview, so the page being read is not lost.
  const a = e.target.closest('.prose a[href^="/sheet?f="]');
  if (a) {
    e.preventDefault();
    openSide('sheet:' + new URL(a.href).searchParams.get('f'));
  }
});

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.dataset.note) {
    e.preventDefault();
    finish();
    return;
  }
  if (!f.dataset.form) return;
  e.preventDefault();
  if (newDialog.contains(f)) {
    createFromForm(f);
    return;
  }
  for (const g of f.querySelectorAll('.tokens')) addToken(g, g.lastElementChild.value);
  const data = new URLSearchParams(f.dataset.form);
  for (const [k, v] of new FormData(f)) data.append(k, v);
  if (e.submitter?.name) data.append(e.submitter.name, e.submitter.value);
  if (f.dataset.roll) addModes(data);
  // The plus and minus buttons stay on, so that quick taps all count.
  const b = f.matches('.adjust')
    ? null
    : e.submitter || f.querySelector('button.strong') || f.querySelector('button:not([data-remove])');
  if (b) b.disabled = true;
  if (await command(data)) {
    if (f.dataset.roll) resetModes();
    if (f.dataset.stays) {
      if (b) b.disabled = false;
      return;
    }
    if (!f.isConnected) return;
    f.reset();
    for (const g of f.querySelectorAll('.token')) g.remove();
    f.closest('.command')?.removeAttribute('open');
    afterRefresh();
    if (f.dataset.anchor) f.querySelector('input')?.focus();
  }
  if (b) b.disabled = false;
});

// A formula is also saved while it is typed, so the sample result updates at once.
let formulaTimer = 0;
document.addEventListener('input', (e) => {
  const c = e.target;
  if (!c.matches?.('.formula[data-field]')) return;
  clearTimeout(formulaTimer);
  formulaTimer = setTimeout(async () => {
    const data = new URLSearchParams(c.dataset.field),
      v = c.value;
    data.append('value', v);
    data.append('alive', '1');
    if (await command(data)) c.dataset.saved = v;
  }, 450);
});

// The other fields are saved when they lose focus.
// A long name or formula wraps by itself but stays one line: Enter saves it.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.defaultPrevented && !e.isComposing && e.target.matches?.('.one-row')) {
    e.preventDefault();
    e.target.blur();
  }
});
document.addEventListener('input', (e) => {
  const c = e.target;
  if (c.matches?.('.one-row') && /[\r\n]/.test(c.value)) {
    const p = c.selectionStart;
    c.value = c.value.replace(/\r?\n/g, ' ');
    c.setSelectionRange(p, p);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.field) e.target.dataset.dirty = '1';
});
// For the browser a badly written number, such as "3e", is an empty field: saving it would erase the value.
function rejectBadNumber(c) {
  if (!c.validity?.badInput) return false;
  notify(tr('This needs a number, so I put back the one that was there.'), true);
  c.value = '';
  c.value = c.defaultValue;
  delete c.dataset.dirty;
  realign(c);
  return true;
}
document.addEventListener('focusout', (e) => {
  const c = e.target;
  if (!c.dataset?.field || choice(c)) return;
  if (rejectBadNumber(c)) return;
  if (c.dataset.dirty && !savesInProgress.has(c)) {
    // A formula is already saved while it is typed, so the last version is always sent.
    if (c.matches('.formula')) {
      saveField(c);
      return;
    }
    // Whoever typed the starting value again has nothing to save.
    if (c.value === c.defaultValue) delete c.dataset.dirty;
  }
  realign(c);
});
document.addEventListener('reset', (e) => {
  for (const c of e.target.elements) delete c.dataset.dirty;
});
document.addEventListener('change', (e) => {
  const c = e.target;
  if (c.dataset.upload) {
    uploadImage(c);
    return;
  }
  if (c.closest('form')?.querySelector('[data-if]')) afterRefresh();
  if (c.dataset.field && !rejectBadNumber(c)) {
    c.dataset.dirty = '1';
    saveField(c);
  }
});
// A field sends one save at a time: if typing goes on, the next one starts after the answer.
const savesInProgress = new WeakMap();
async function saveField(c) {
  if (savesInProgress.has(c)) {
    savesInProgress.set(c, true);
    return;
  }
  savesInProgress.set(c, false);
  try {
    await sendField(c);
  } finally {
    const anchor = savesInProgress.get(c);
    savesInProgress.delete(c);
    if (anchor && c.dataset.dirty) saveField(c);
  }
}
// Whoever reloads or closes the page with the cursor still in the field does not lose what they typed.
addEventListener('pagehide', () => {
  for (const c of document.querySelectorAll('[data-field][data-dirty]')) {
    if (choice(c) || savesInProgress.has(c) || c.value === c.defaultValue || c.validity?.badInput) continue;
    const data = new URLSearchParams(c.dataset.field);
    data.append('value', c.value);
    if (c.dataset.was) data.append('was', c.defaultValue);
    fetch('/action', {
      method: 'POST',
      keepalive: true,
      headers: { ...world, 'X-Yarnbard': '1', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: data.toString(),
    }).catch(() => {});
  }
});
// The browser refuses saves over 64 KB while the page closes, and a choice between two texts has to be made here.
addEventListener('beforeunload', (e) => {
  const unsaved = [...document.querySelectorAll('[data-field][data-dirty]')];
  // Over 20000 bytes the server refuses the text, which then exists only here.
  if (
    (offline && unsaved.length) ||
    forks.size ||
    unsaved.some((c) => new TextEncoder().encode(c.value).length > 20000) ||
    unsaved.reduce((n, c) => n + encodeURIComponent(c.value).length * (c.dataset.was ? 2 : 1), 0) > 50000
  )
    e.preventDefault();
});
async function sendField(c) {
  clearTimeout(formulaTimer);
  if (renaming) await renaming;
  if (c.dataset.saved === c.value && c.matches('.formula')) {
    delete c.dataset.dirty;
    delete c.dataset.saved;
    realign(c);
    return;
  }
  const data = new URLSearchParams(c.dataset.field),
    written = c.value;
  data.append('value', c.type === 'checkbox' ? (c.checked ? 'yes' : 'no') : written);
  if (c.dataset.was) data.append('was', c.defaultValue);
  const outcome = await command(data, c);
  // Without an answer the text stays "dirty", so no refresh replaces it, and saving is tried again.
  if (outcome === null) {
    if (c.type !== 'checkbox' && c.type !== 'radio' && c.nodeName !== 'SELECT') {
      c.dataset.dirty = '1';
      setTimeout(() => {
        if (c.isConnected && c.dataset.dirty) saveField(c);
      }, 4000);
      return;
    }
  }
  if (outcome === 'fork') return;
  if (c.type === 'checkbox' || c.type === 'radio' || c.nodeName === 'SELECT' || c.value === written)
    delete c.dataset.dirty;
  if (outcome) {
    if (c.nodeName === 'TEXTAREA') c.defaultValue = written;
    realign(c);
    return;
  }
  if (c.type === 'checkbox') c.checked = c.defaultChecked;
  else if (c.type === 'radio') {
    for (const x of document.getElementsByName(c.name)) x.checked = x.defaultChecked;
  } else if (c.nodeName === 'SELECT') {
    const o = [...c.options].find((x) => x.defaultSelected);
    if (o) c.value = o.value;
  } else if (!c.matches('textarea:not(.one-row)')) c.value = c.defaultValue;
  realign(c);
}

// ---------- address: sections, filters and search ----------
function changeQuery(q, withoutTrace) {
  const u = new URL(location.href);
  for (const [k, v] of new URLSearchParams(q))
    if (v) u.searchParams.set(k, v);
    else u.searchParams.delete(k);
  if (u.href === location.href) return;
  history[withoutTrace ? 'replaceState' : 'pushState'](null, '', u);
  // A new page of entries is read from the top.
  refresh().then(() => {
    if (/^n=\d/.test(q)) document.querySelector('.lookup')?.scrollIntoView({ block: 'start' });
  });
}
addEventListener('popstate', () => {
  // Before changing sheet, what was being typed is saved under the address of the previous one.
  for (const c of view.querySelectorAll('[data-field][data-dirty]'))
    if (!rejectBadNumber(c) && c.value !== c.defaultValue) saveField(c);
  refresh();
});
let delayQ = 0;
document.addEventListener('input', (e) => {
  const c = e.target;
  if (!c.dataset.textQ) return;
  clearTimeout(delayQ);
  delayQ = setTimeout(() => changeQuery(c.dataset.textQ + '=' + encodeURIComponent(c.value) + '&n=', true), 180);
});

// ---------- popup list, used by menus and by fields with several names ----------
let listing = null;
function closeListing() {
  listing?.node.remove();
  listing = null;
}
function showListing(anchor, entries, choose, current, wide) {
  closeListing();
  if (!entries.length) return;
  const node = document.createElement('ul');
  node.className = 'listing-menu';
  node.setAttribute('role', 'listbox');
  for (const v of entries) {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.textContent = v.text;
    if (v.note) {
      const s = document.createElement('small');
      s.textContent = v.note;
      li.append(s);
    }
    if (v.value === current) li.classList.add('current');
    node.append(li);
  }
  // Above a dialog, only what is inside it can be seen.
  (document.querySelector('dialog[open]') || document.body).append(node);
  const r = anchor.getBoundingClientRect(),
    below = innerHeight - r.bottom - 12,
    above = r.top - 12;
  node.style.width = Math.max(r.width, wide ? 260 : 170) + 'px';
  node.style.left = Math.max(8, Math.min(r.left, innerWidth - node.offsetWidth - 8)) + 'px';
  const down = node.offsetHeight <= below || below >= above;
  node.style.maxHeight = Math.min(340, down ? below : above) + 'px';
  if (down) node.style.top = r.bottom + 4 + 'px';
  else node.style.bottom = innerHeight - r.top + 4 + 'px';
  listing = { node, anchor, entries, choose, here: -1 };
  // Without this the field would lose the cursor before the click.
  node.addEventListener('mousedown', (e) => e.preventDefault());
  node.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (li) chooseEntry([...node.children].indexOf(li));
  });
  const already = entries.findIndex((v) => v.value === current);
  if (already >= 0) point(already);
}
function point(i) {
  const n = listing.node.children;
  n[listing.here]?.classList.remove('chosen');
  listing.here = (i + n.length) % n.length;
  n[listing.here].classList.add('chosen');
  n[listing.here].scrollIntoView({ block: 'nearest' });
}
function chooseEntry(i) {
  const e = listing;
  closeListing();
  if (e && e.entries[i]) e.choose(e.entries[i]);
}
document.addEventListener('pointerdown', (e) => {
  if (
    listing &&
    !listing.node.contains(e.target) &&
    !(listing.anchor.closest('.with-menu') || listing.anchor).contains(e.target)
  )
    closeListing();
});
addEventListener(
  'scroll',
  (e) => {
    if (listing && e.target !== listing.node) closeListing();
  },
  true
);
addEventListener('resize', closeListing);

function openMenu(s) {
  if (listing?.anchor === s) {
    closeListing();
    return;
  }
  s.focus();
  showListing(
    s,
    [...s.options].map((o) => ({ value: o.value, text: o.textContent })),
    (v) => {
      if (s.value === v.value) return;
      s.value = v.value;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    },
    s.value
  );
}
document.addEventListener('click', (e) => {
  const m = e.target.closest('.with-menu');
  if (m) {
    e.preventDefault();
    openMenu(m.querySelector('select'));
  }
});
// Without this the second click would take the cursor from the menu, which would close and open again.
document.addEventListener('mousedown', (e) => {
  if (e.target.closest?.('.with-menu')) e.preventDefault();
});
document.addEventListener('focusout', (e) => {
  if (listing && listing.anchor.contains(e.target)) closeListing();
});

// ---------- fields with several names ----------
function addToken(g, name) {
  const field = g.lastElementChild;
  name = name.replace(/,/g, ' ').trim();
  field.value = '';
  if (!name) return;
  const already = [...g.querySelectorAll('input[type=hidden]')].some(
    (x) => x.value.toLowerCase() === name.toLowerCase()
  );
  if (already) {
    notify(tr('{} is already in the list.', name));
    return;
  }
  const s = document.createElement('span'),
    i = document.createElement('input'),
    b = document.createElement('button');
  s.className = 'token';
  s.append(name);
  i.type = 'hidden';
  i.name = g.dataset.name;
  i.value = name;
  b.type = 'button';
  b.dataset.remove = '1';
  b.textContent = '×';
  b.setAttribute('aria-label', tr('Remove {}', name));
  s.append(i, b);
  field.before(s);
  afterRefresh();
}
function removeToken(token) {
  const g = token.parentElement;
  token.remove();
  g.lastElementChild.focus();
  afterRefresh();
}
function suggestNames(field) {
  const g = field.parentElement,
    source = document.getElementById(g.id.replace('g-', 'f-')),
    q = field.value.trim().toLowerCase();
  const already = [...g.querySelectorAll('input[type=hidden]')].map((x) => x.value);
  const entries = [...source.children]
    .map((li) => ({ value: li.dataset.v, text: li.dataset.v, note: li.textContent }))
    .filter((v) => v.value.toLowerCase().includes(q) && !already.includes(v.value));
  for (let i = entries.length; i--; )
    if (entries.findIndex((v) => v.value === entries[i].value) < i) entries.splice(i, 1);
  entries.sort((a, b) => b.value.toLowerCase().startsWith(q) - a.value.toLowerCase().startsWith(q));
  showListing(
    g,
    entries.slice(0, 40),
    (v) => {
      addToken(g, v.value);
      field.focus();
    },
    undefined,
    true
  );
  if (q && listing) point(0);
}
document.addEventListener('input', (e) => {
  if (!e.target.matches('.tokens > input[type=text]')) return;
  if (e.target.value.includes(',')) {
    addToken(e.target.parentElement, e.target.value);
    closeListing();
  } else suggestNames(e.target);
});
document.addEventListener('focusin', (e) => {
  if (e.target.matches('.tokens > input[type=text]')) suggestNames(e.target);
});
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('tokens')) e.target.lastElementChild.focus();
});

document.addEventListener(
  'keydown',
  (e) => {
    const menu = e.target.nodeName === 'SELECT',
      names = e.target.matches?.('.tokens > input[type=text]'),
      sheetSearch = e.target.dataset?.suggest !== undefined,
      prose = !!e.target.dataset?.connect;
    if (!menu && !names && !sheetSearch && !prose) return;
    if (listing && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      point(listing.here + (e.key === 'ArrowDown' ? 1 : listing.here < 0 ? 0 : -1));
      return;
    }
    if (listing && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeListing();
      return;
    }
    if (prose) {
      if (listing && (e.key === 'Enter' || e.key === 'Tab')) {
        e.preventDefault();
        chooseEntry(Math.max(0, listing.here));
      }
      return;
    }
    if (sheetSearch) {
      if (e.key === 'Enter' && listing?.here >= 0 && listing.entries[listing.here].value) {
        e.preventDefault();
        chooseEntry(listing.here);
      }
      return;
    }
    if (menu) {
      if (listing && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        chooseEntry(listing.here);
      } else if (listing && e.key.length === 1) {
        e.preventDefault();
        const i = listing.entries.findIndex((v) => v.text.toLowerCase().startsWith(e.key.toLowerCase()));
        if (i >= 0) point(i);
      } else if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openMenu(e.target);
      }
      return;
    }
    const g = e.target.parentElement;
    if (e.key === 'Enter' && (e.target.value.trim() || listing?.here >= 0)) {
      e.preventDefault();
      // The highlighted entry counts if it begins like the typed text. Otherwise the text counts.
      const v = listing?.entries[listing.here],
        q = e.target.value.trim().toLowerCase();
      if (v && (!q || v.value.toLowerCase().includes(q))) chooseEntry(listing.here);
      else {
        addToken(g, e.target.value);
        closeListing();
      }
    } else if (e.key === 'Backspace' && !e.target.value) {
      const u = g.querySelector('.token:last-of-type');
      if (u) removeToken(u);
    }
  },
  true
);

async function uploadImage(c) {
  const file = c.files[0];
  if (!file) return;
  if (file.size > 12000000) {
    notify(tr('This picture is over the limit of 12 MB.'), true);
    return;
  }
  const r = await post(
    '/upload?per=' + c.dataset.upload + '&id=' + encodeURIComponent(c.dataset.id || ''),
    file,
    'application/octet-stream'
  );
  c.value = '';
  if (!r.ok) notify(await r.text(), true);
  else if (c.dataset.then) {
    // The picture belongs to no sheet, and a command says what to do with it.
    const data = new URLSearchParams(c.dataset.then);
    data.set('image', await r.text());
    await command(data);
  } else refresh();
}

// ---------- shared grid ----------
// A piece moves by dragging it, by clicking it and then a square, or with the arrow keys.
let held = null,
  picked = '';
const gridNow = () => document.getElementById('grid');
function squareAt(e) {
  const g = gridNow(),
    p = new DOMPoint(e.clientX, e.clientY).matrixTransform(g.getScreenCTM().inverse()),
    within = (n, most) => Math.max(0, Math.min(most - 1, Math.floor(n / 10)));
  return [within(p.x, +g.dataset.columns), within(p.y, +g.dataset.rows)];
}
const placeAt = (n, [x, y]) => n.setAttribute('transform', `translate(${x * 10 + 5} ${y * 10 + 5})`);
function aim(square) {
  const t = gridNow()?.querySelector('.grid-target');
  if (!t) return;
  t.setAttribute('visibility', square ? 'visible' : 'hidden');
  if (square) {
    t.setAttribute('x', square[0] * 10);
    t.setAttribute('y', square[1] * 10);
  }
}
function pick(id) {
  picked = id;
  for (const n of document.querySelectorAll('.piece')) n.classList.toggle('picked', n.dataset.piece === id);
}
async function movePiece(n, [x, y]) {
  if (+n.dataset.x === x && +n.dataset.y === y) return;
  placeAt(n, [x, y]);
  const data = new URLSearchParams({ command: 'board.move', id: n.dataset.piece, x, y, alive: 1 });
  if (!(await command(data))) placeAt(n, [+n.dataset.x, +n.dataset.y]);
}
document.addEventListener('pointerdown', (e) => {
  const n = e.target.closest?.('.piece.movable');
  if (!n || e.button || held) return;
  held = { n, pointer: e.pointerId, x: e.clientX, y: e.clientY, square: null };
  // While a piece is in the hand, the refresh leaves the grid alone.
  gridNow().dataset.still = '1';
});
document.addEventListener('pointermove', (e) => {
  if (!held || e.pointerId !== held.pointer) return;
  if (!held.square && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 5) return;
  held.square = squareAt(e);
  held.n.classList.add('held');
  placeAt(held.n, held.square);
  aim(held.square);
});
function release(e, drop) {
  if (!held || e.pointerId !== held.pointer) return;
  const { n, square } = held;
  held = null;
  aim(null);
  n.classList.remove('held');
  delete gridNow()?.dataset.still;
  if (square && drop) {
    pick('');
    movePiece(n, square);
  } else if (square) placeAt(n, [+n.dataset.x, +n.dataset.y]);
  else if (drop) {
    pick(picked === n.dataset.piece ? '' : n.dataset.piece);
    justPicked = true;
  }
}
let justPicked = false;
document.addEventListener('pointerup', (e) => release(e, true));
document.addEventListener('pointercancel', (e) => release(e, false));
document.addEventListener('click', (e) => {
  const first = justPicked;
  justPicked = false;
  if (first || !picked || !e.target.closest?.('#grid')) return;
  const n = document.getElementById('piece-' + picked);
  pick('');
  if (n) movePiece(n, squareAt(e));
});
document.addEventListener('keydown', (e) => {
  const n = e.target.closest?.('.piece.movable'),
    step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!n || !step) return;
  e.preventDefault();
  const g = gridNow(),
    x = +n.dataset.x + step[0],
    y = +n.dataset.y + step[1];
  if (x >= 0 && y >= 0 && x < +g.dataset.columns && y < +g.dataset.rows) movePiece(n, [x, y]);
});

// ---------- editor ----------
const editor = document.getElementById('editor');
let saveJob = 0,
  saving = false,
  titles = [],
  other = null;

if (editor) {
  const t = editor.elements.text,
    mirror = editor.querySelector('pre'),
    list = editor.querySelector('.suggested');
  const outcome = editor.querySelector('.outcome'),
    tally = editor.querySelector('.tally'),
    fork = editor.querySelector('.mismatch');
  const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // The mirror under the text colors headings, links and secrets. The characters are the same, so the lines match.
  const paint = () => {
    let secret = false;
    mirror.innerHTML =
      t.value
        .split('\n')
        .map((r) => {
          if (/^>\s*\[!(secret|segreto)[\]|]/i.test(r)) secret = true;
          else if (!r.trim()) secret = false;
          let h = escapeHtml(r)
            .replace(/\[\[[^\]]*\]\]/g, '<i class="l">$&</i>')
            .replace(/\*\*[^*]+\*\*/g, '<i class="g">$&</i>')
            .replace(/(^|[^*])(\*[^*\s][^*]*\*)(?!\*)/g, '$1<i class="c">$2</i>');
          const type = secret ? 's' : /^#{1,6} /.test(r) ? 't' : r.startsWith('>') ? 'q' : '';
          return type ? '<i class="' + type + '">' + h + '</i>' : h;
        })
        .join('\n') + '\n ';
    const n = (t.value.match(/[\p{L}\p{N}'’]+/gu) || []).length;
    tally.textContent = n === 1 ? tr('1 word') : tr('{} words', n);
  };

  const write = (text, base = t.selectionStart, a = t.selectionEnd) => {
    t.focus();
    t.setSelectionRange(base, a);
    // execCommand keeps Ctrl+Z working.
    if (!document.execCommand('insertText', false, text)) {
      t.setRangeText(text, base, a, 'end');
      t.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const save = async () => {
    clearTimeout(saveJob);
    if (!editor.dataset.dirty || other !== null) return other === null;
    if (saving) {
      saveJob = setTimeout(save, 300);
      return false;
    }
    saving = true;
    const text = t.value;
    try {
      const r = await post('/note', new URLSearchParams({ f: editor.dataset.note, text, base: editor.dataset.base }));
      const body = await r.text();
      if (r.ok) {
        editor.dataset.base = body;
        if (t.value === text) {
          delete editor.dataset.dirty;
          outcome.textContent = tr('Saved');
        } else saveJob = setTimeout(save, 1000);
        return true;
      }
      if (r.status === 409) {
        other = { text: body, base: r.headers.get('X-Fingerprint') };
        fork.hidden = false;
        outcome.textContent = tr('Not saved');
      } else outcome.textContent = body;
    } catch {
      outcome.textContent = tr(
        'The change is not saved because the server is not answering. I will try again shortly.'
      );
      saveJob = setTimeout(save, 3000);
    } finally {
      saving = false;
    }
    return false;
  };
  window.finish = async () => {
    while (saving) await new Promise((r) => setTimeout(r, 50));
    if (await save()) {
      const u = new URL(location.href);
      u.searchParams.delete('write');
      location.href = u;
    }
  };

  t.addEventListener('input', () => {
    editor.dataset.dirty = '1';
    outcome.textContent = '';
    paint();
    suggest();
    clearTimeout(saveJob);
    saveJob = setTimeout(save, 1200);
  });

  // ----- links: [[ opens the list of notes -----
  let chosen = 0;
  const opened = () => {
    const m = t.value.slice(0, t.selectionStart).match(/\[\[([^\]\n|]*)$/);
    return m && t.selectionStart === t.selectionEnd ? m[1] : null;
  };
  const complete = (name) => {
    const q = opened();
    if (q === null) return;
    const base = t.selectionStart - q.length;
    const after = t.value.slice(t.selectionStart, t.selectionStart + 2) === ']]' ? 2 : 0;
    write(name + ']]', base, t.selectionStart + after);
    list.hidden = true;
  };
  function suggest() {
    const q = opened();
    if (q === null) {
      list.hidden = true;
      return;
    }
    const searched = q.toLowerCase();
    const entries = titles
      .filter((v) => v[0].toLowerCase().includes(searched))
      .sort((a, b) => b[0].toLowerCase().startsWith(searched) - a[0].toLowerCase().startsWith(searched))
      .slice(0, 7);
    chosen = 0;
    list.replaceChildren(
      ...entries.map((v) => {
        const li = document.createElement('li');
        li.dataset.name = v[0];
        li.append(v[0]);
        const s = document.createElement('small');
        s.textContent = v[1];
        li.append(s);
        return li;
      })
    );
    if (q.trim() && !entries.some((v) => v[0].toLowerCase() === searched)) {
      const li = document.createElement('li');
      li.dataset.name = q.trim();
      li.append(tr('Link "{}", to be created later', q.trim()));
      list.append(li);
    }
    list.hidden = !list.children.length;
    if (list.hidden) return;
    list.children[0].className = 'chosen';
    // The position of the cursor is read from the mirror.
    const walker = document.createTreeWalker(mirror, NodeFilter.SHOW_TEXT);
    let rest = t.selectionStart,
      n;
    while ((n = walker.nextNode()) && rest > n.length) rest -= n.length;
    const r = document.createRange();
    r.setStart(n, rest);
    r.collapse(true);
    const c = r.getBoundingClientRect(),
      f = editor.getBoundingClientRect();
    list.style.left = Math.min(c.left - f.left, f.width - 260) + 'px';
    list.style.top = c.bottom - f.top + 6 + 'px';
  }
  list.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const li = e.target.closest('li');
    if (li) complete(li.dataset.name);
  });
  t.addEventListener('blur', () => {
    list.hidden = true;
  });

  const around = (a, b = a) => {
    const i = t.selectionStart,
      j = t.selectionEnd,
      s = t.value.slice(i, j);
    write(a + s + b);
    if (!s) t.setSelectionRange(i + a.length, i + a.length);
    else t.setSelectionRange(i + a.length, j + a.length);
  };
  const toggleLinePrefix = (sign) => {
    const i = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1;
    const r = t.value.slice(i);
    if (r.startsWith(sign)) write('', i, i + sign.length);
    else write(sign, i, i);
  };
  const tools = {
    title: () => toggleLinePrefix('## '),
    bold: () => around('**'),
    italic: () => around('*'),
    listing: () => toggleLinePrefix('- '),
    quote: () => toggleLinePrefix('> '),
    link: () => {
      around('[[', '');
      suggest();
    },
    secret: () =>
      write(
        (t.selectionStart && t.value[t.selectionStart - 1] !== '\n' ? '\n' : '') +
          (window.ITALIAN ? '\n> [!segreto]\n> ' : '\n> [!secret]\n> ')
      ),
    quiet: () => {
      document.body.classList.toggle('quiet');
      t.focus();
    },
  };
  editor.addEventListener('mousedown', (e) => {
    if (e.target.closest('[data-sign]')) e.preventDefault();
  });
  editor.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sign]'),
      s2 = e.target.closest('[data-keep]');
    if (s) tools[s.dataset.sign]();
    if (s2) {
      editor.dataset.base = other.base;
      if (s2.dataset.keep === 'other') {
        write(other.text, 0, t.value.length);
      }
      other = null;
      fork.hidden = true;
      editor.dataset.dirty = '1';
      save();
    }
  });

  t.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (!list.hidden) {
      const entries = [...list.children];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        entries[chosen].className = '';
        chosen = (chosen + (e.key === 'ArrowDown' ? 1 : entries.length - 1)) % entries.length;
        entries[chosen].className = 'chosen';
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        complete(entries[chosen].dataset.name);
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        list.hidden = true;
        return;
      }
    }
    if (ctrl && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      tools.bold();
    } else if (ctrl && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      tools.italic();
    } else if (ctrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') document.body.classList.remove('quiet');
    else if (e.key === 'Enter' && !e.shiftKey && !ctrl) {
      // A new line inside a list or a quote: the next line begins the same way.
      const i = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1,
        m = t.value.slice(i, t.selectionStart).match(/^(\s*)([-*>]|(\d+)\.) (.*)$/);
      if (!m) return;
      e.preventDefault();
      if (!m[4].trim()) write('', i, t.selectionStart);
      else write('\n' + m[1] + (m[3] ? +m[3] + 1 + '.' : m[2]) + ' ');
    }
  });

  const image = async (file) => {
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      if (file) notify(tr('Notes only accept PNG, JPEG and WebP images.'), true);
      return;
    }
    const r = await post('/upload?per=note', file, 'application/octet-stream'),
      name = await r.text();
    if (r.ok) write('\n![[' + name + ']]\n');
    else notify(name, true);
  };
  editor.querySelector('[data-paste]').addEventListener('change', (e) => {
    image(e.target.files[0]);
    e.target.value = '';
  });
  // A spreadsheet copies a text and an image together, and in that case the text is wanted.
  t.addEventListener('paste', (e) => {
    const f = [...e.clipboardData.files][0];
    if (f && !e.clipboardData.getData('text/plain').trim()) {
      e.preventDefault();
      image(f);
    }
  });
  t.addEventListener('dragover', (e) => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault();
  });
  t.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files[0];
    if (f) {
      e.preventDefault();
      image(f);
    }
  });

  readTitles().then((rows) => {
    titles = rows ?? [];
  });
  paint();
  t.focus();
  t.setSelectionRange(t.value.length, t.value.length);
  addEventListener('beforeunload', (e) => {
    if (editor.dataset.dirty) e.preventDefault();
  });
}

// ---------- [[ in the other textareas ----------
let namesNote = null;
// Where the cursor is: an invisible copy of the textarea, with the same text up to there.
function caretAnchor(t) {
  const c = document.createElement('div'),
    st = getComputedStyle(t),
    r = t.getBoundingClientRect(),
    sign = document.createElement('span');
  for (const k of ['font', 'lineHeight', 'padding', 'border', 'letterSpacing', 'boxSizing']) c.style[k] = st[k];
  Object.assign(c.style, {
    position: 'fixed',
    visibility: 'hidden',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    width: r.width + 'px',
    left: r.left + 'px',
    top: r.top - t.scrollTop + 'px',
  });
  sign.textContent = '[';
  c.append(t.value.slice(0, t.selectionStart), sign);
  document.body.append(c);
  const s = sign.getBoundingClientRect();
  c.remove();
  return {
    getBoundingClientRect: () => ({ left: s.left, top: s.top, bottom: s.bottom, width: 0 }),
    contains: (x) => t.contains(x),
  };
}
async function suggestNote(t) {
  const opened = () => t.value.slice(0, t.selectionStart).match(/\[\[([^\]\n|]*)$/);
  if (!opened()) {
    closeListing();
    return;
  }
  if (!namesNote) {
    namesNote = await readTitles();
    if (!namesNote) return;
    setTimeout(() => {
      namesNote = null;
    }, 20000);
  }
  const m = opened();
  if (!m || document.activeElement !== t) {
    closeListing();
    return;
  }
  const q = m[1].toLowerCase(),
    before = (v) => (v[0].toLowerCase().startsWith(q) ? 0 : 1);
  const entries = namesNote
    .filter((v) => v[0].toLowerCase().includes(q))
    .sort((a, b) => before(a) - before(b))
    .slice(0, 8);
  showListing(
    caretAnchor(t),
    entries.map((v) => ({ value: v[0], text: v[0], note: v[1] })),
    (v) => {
      const base = t.selectionStart - m[1].length,
        after = t.value.slice(t.selectionStart, t.selectionStart + 2) === ']]' ? 2 : 0;
      t.focus();
      t.setSelectionRange(base, t.selectionStart + after);
      if (!document.execCommand('insertText', false, v.value + ']]'))
        t.setRangeText(v.value + ']]', base, t.selectionEnd, 'end');
    },
    null,
    true
  );
  if (listing) point(0);
}
let delayProse = 0;
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset.connect) return;
  suggestNote(t);
  // It also saves during pauses, without waiting for the field to lose focus.
  clearTimeout(delayProse);
  delayProse = setTimeout(() => {
    if (t.isConnected && t.dataset.dirty) t.dispatchEvent(new Event('change', { bubbles: true }));
  }, 1500);
});

// ---------- sheets of the combatants ----------
function openSheet(id) {
  const n = document.getElementById(id);
  if (!n) {
    // The turns are also above the grid, where the characters are one page away.
    if (location.pathname === '/') location.href = '/#' + id;
    return;
  }
  const row = n.querySelector('.unfold');
  if (row) row.open = true;
  n.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

// ---------- creation dialog ----------
async function openNew(url) {
  const q = new URLSearchParams(new URL(url, location.href).search);
  q.set('p', '/create');
  let text = '';
  try {
    const r = await read('/view?' + q);
    if (r.status !== 200) throw 0;
    text = await r.text();
  } catch {
    location.href = url;
    return;
  }
  const inside = new DOMParser().parseFromString('<body>' + text, 'text/html').getElementById('center');
  newDialog.querySelector('.content').replaceChildren(...inside.childNodes);
  if (!newDialog.open) newDialog.showModal();
  newDialog.scrollTop = 0;
  afterRefresh();
  newDialog.querySelector('input[name=name]')?.focus();
}
document.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  const a = e.target.closest('a[href^="/create"]');
  if (!a || location.pathname === '/create') return;
  e.preventDefault();
  openNew(a.href);
});
async function createFromForm(f) {
  const data = new URLSearchParams(f.dataset.form),
    b = f.querySelector('button.strong');
  for (const [k, v] of new FormData(f)) data.append(k, v);
  if (b) b.disabled = true;
  try {
    const r = await post('/action', data),
      where = await r.text();
    if (!r.ok) {
      notify(where, true);
      return;
    }
    namesNote = null;
    newDialog.close();
    const u = new URL(where || '/', location.href),
      note = u.searchParams.get('f');
    // The new sheet opens on the right, without leaving the page.
    if (where && !note) {
      location.href = where;
      return;
    }
    notify(tr('Created the sheet "{}".', (note || '').split('/').pop().replace(/\.md$/, '')));
    warnIfRenamed(data.get('name'), u);
    if (
      location.pathname === '/sheet' ||
      location.pathname === '/options' ||
      location.pathname === '/world' ||
      location.pathname === '/guide' ||
      location.pathname === '/worlds'
    )
      location.href = where;
    else openSide('sheet:' + note);
  } catch {
    notify(tr('The server is not answering, so nothing has been created.'), true);
  } finally {
    if (b) b.disabled = false;
  }
}
// What has already been typed is not lost to a key pressed by mistake.
const started = () =>
  [...newDialog.querySelectorAll('input:not([type=hidden], [type=radio], [type=checkbox]), textarea')].some(
    (x) => x.value !== x.defaultValue
  );
async function closeNewDialog() {
  if (
    !started() ||
    (await ask(tr('If you close now, what you wrote will be lost. Do you want to close anyway?'), tr('Close')))
  )
    newDialog.close();
}
newDialog.addEventListener('cancel', (e) => {
  if (e.target === newDialog && started()) {
    e.preventDefault();
    if (!confirm.open) closeNewDialog();
  }
});
newDialog.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !listing && started()) {
    e.preventDefault();
    if (!confirm.open) closeNewDialog();
  }
});
newDialog.addEventListener('click', (e) => {
  if (e.target === newDialog && !started()) newDialog.close();
});

// ---------- search and keyboard ----------
function openSearch() {
  if (search.open || document.querySelector('dialog[open]')) return;
  search.showModal();
  search.querySelector('input').select();
}
let delay = 0;
search.querySelector('input').addEventListener('input', (e) => {
  clearTimeout(delay);
  delay = setTimeout(async () => {
    const r = await read('/search?q=' + encodeURIComponent(e.target.value));
    if (r.ok) search.querySelector('.results').innerHTML = await r.text();
  }, 200);
});
search.addEventListener('click', (e) => {
  if (e.target === search) search.close();
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
    return;
  }
  // Outside text fields Ctrl+Z undoes the last change, and with Shift it repeats it.
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches?.('input, textarea, select')) {
    // On its own the browser would undo the last text typed in any field, even one that is out of sight.
    e.preventDefault();
    const b =
      !document.querySelector('dialog[open]') &&
      view.querySelector(e.shiftKey ? '[data-undo][data-redo]' : '[data-undo]:not([data-redo], [data-howmany])');
    if (b) undo(b);
    return;
  }
  if (
    e.key === 'Escape' &&
    !document.querySelector('dialog[open]') &&
    new URLSearchParams(location.search).has('d') &&
    !e.target.matches?.('input, textarea, select')
  )
    openSide('');
  // Arrow keys move between commands, as in the menus of old role-playing video games.
  if (/^Arrow/.test(e.key) && e.target.matches?.('.command > summary')) {
    e.preventDefault();
    const entries = [...e.target.closest('.btns').querySelectorAll('.command > summary')];
    entries[(entries.indexOf(e.target) + (/Down|Right/.test(e.key) ? 1 : entries.length - 1)) % entries.length].focus();
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
// ---------- rolls ----------
const modesHere = () => document.getElementById('modes');
function addModes(data) {
  const m = modesHere();
  if (!m) return;
  data.set('mode', m.querySelector('[data-mode].here')?.dataset.mode || '');
  data.set('bonus', m.querySelector('[name=bonus]').value || '0');
  if (m.querySelector('[name=secret]')?.checked) data.set('secret', '1');
}
function chooseMode(b) {
  for (const x of b.parentElement.children) {
    x.classList.toggle('here', x === b);
    x.setAttribute('aria-pressed', x === b);
  }
}
// Advantage and bonus count for one roll only. "Only I can see it" stays until it is turned off.
function resetModes() {
  const m = modesHere();
  if (!m) return;
  chooseMode(m.querySelector('[data-mode=""]'));
  m.querySelector('[name=bonus]').value = '0';
}
async function roll(b) {
  const data = new URLSearchParams(b.dataset.roll);
  addModes(data);
  b.disabled = true;
  if (await command(data)) resetModes();
  b.disabled = false;
}

// The last roll is shown large, with rolling dice, in everyone's browser.
const tumble = document.getElementById('tumble');
const logHere = () => document.querySelector('#log, #log-empty');
let lastRow = logHere() ? +(view.querySelector('[data-row]')?.dataset.row || 0) : null,
  hideTimer = 0,
  diceTimer = 0;
function showLatestRoll() {
  // If the log was not on the page when it opened, the rolls it holds when it appears are already old.
  if (lastRow === null) {
    if (logHere()) lastRow = Math.max(0, ...[...view.querySelectorAll('[data-row]')].map((r) => +r.dataset.row));
    return;
  }
  const rows = [...view.querySelectorAll('[data-row]')].filter((r) => +r.dataset.row > lastRow);
  if (!rows.length) return;
  lastRow = Math.max(...rows.map((r) => +r.dataset.row));
  // In order: first the roll, then what it caused. A drawn entry is shown even without dice.
  rows.reverse();
  const r = rows.find((x) => x.querySelector('.rolled-die')) || rows.find((x) => x.dataset.large);
  if (!r) return;
  clearTimeout(hideTimer);
  clearInterval(diceTimer);
  const dice = [...r.querySelectorAll('.rolled-die')].slice(0, 12).map((d) => d.cloneNode(true));
  const row = document.createElement('div'),
    below = document.createElement('p'),
    tot = document.createElement('strong');
  row.className = 'rolled-dice';
  row.append(...dice);
  tot.textContent = r.querySelector('.tot')?.textContent || '';
  below.textContent = r.querySelector('b').textContent + ' · ' + r.querySelector('span').textContent;
  const following = rows
    .filter((x) => x !== r && x.querySelector('.tot'))
    .slice(0, 4)
    .map((x) => {
      const p = document.createElement('p'),
        n = document.createElement('b');
      p.className = 'following ' + x.className;
      n.textContent = x.querySelector('.tot').textContent;
      p.append(n, ' ' + x.querySelector('b').textContent + ' ' + x.querySelector('span').textContent);
      return p;
    });
  tumble.className = r.className;
  tumble.replaceChildren(...(dice.length ? [row, tot] : []), below, ...following);
  tumble.hidden = false;
  const finish = () => {
    clearInterval(diceTimer);
    dice.forEach((d) => {
      d.textContent = d.dataset.actual;
      d.classList.remove('rolling');
    });
    tumble.classList.add('done');
  };
  dice.forEach((d) => {
    d.dataset.actual = d.textContent;
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
  else {
    let n = 0;
    dice.forEach((d) => d.classList.add('rolling'));
    diceTimer = setInterval(() => {
      if (++n > 9) {
        finish();
        return;
      }
      dice.forEach((d) => {
        const f = +d.title.slice(1) || 3;
        d.textContent = 1 + Math.floor(Math.random() * f);
      });
    }, 60);
  }
  hideTimer = setTimeout(() => {
    clearInterval(diceTimer);
    tumble.hidden = true;
  }, 3200 + following.length * 900);
}
tumble.addEventListener('click', () => {
  tumble.hidden = true;
});

// ---------- fields that look up a sheet by name ----------
async function suggestSheets(field) {
  if (!namesNote) {
    namesNote = await readTitles();
    if (!namesNote) return;
    setTimeout(() => {
      namesNote = null;
    }, 15000);
  }
  if (document.activeElement !== field) return;
  const q = field.value.trim().toLowerCase(),
    type = field.dataset.suggest;
  const entries = namesNote
    .filter((v) => (!type || v[2] === type) && v[0].toLowerCase().includes(q))
    .sort((a, b) => b[0].toLowerCase().startsWith(q) - a[0].toLowerCase().startsWith(q))
    .slice(0, 40)
    .map((v) => ({ value: v[0], text: v[0], note: type ? '' : v[1] }));
  showListing(
    field,
    entries.length
      ? entries
      : [{ value: '', text: q ? tr('No sheet has this name') : tr('There is nothing to link yet') }],
    (v) => {
      if (!v.value) return;
      field.value = v.value;
      field.form.requestSubmit();
    },
    undefined,
    true
  );
  if (q && listing && entries.length) point(0);
}
for (const type of ['input', 'focusin'])
  document.addEventListener(type, (e) => {
    if (e.target.dataset?.suggest !== undefined) suggestSheets(e.target);
  });

// ---------- builder ----------
let lastFormula = null;
document.addEventListener('focusin', (e) => {
  if (e.target.classList?.contains('formula')) lastFormula = e.target.id || e.target;
});
document.addEventListener('mousedown', (e) => {
  if (e.target.closest?.('[data-insert]')) e.preventDefault();
});
function insert(text) {
  const c = typeof lastFormula === 'string' ? document.getElementById(lastFormula) : lastFormula;
  if (!c?.isConnected) {
    notify(tr('First click the formula where you want to add it.'));
    return;
  }
  c.focus();
  if (!document.execCommand('insertText', false, text)) c.setRangeText(text, c.selectionStart, c.selectionEnd, 'end');
}
let dragged = null;
document.addEventListener('dragstart', (e) => {
  const x = e.target.closest?.('[data-drag], [data-drag-type]');
  if (!x) return;
  dragged = x;
  x.classList.add('taken');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', '');
});
const where = (e) => {
  if (!dragged) return null;
  return dragged.dataset.drag ? e.target.closest('[data-drag], [data-section]') : e.target.closest('[data-drag-type]');
};
document.addEventListener('dragover', (e) => {
  const x = where(e);
  if (!x) return;
  e.preventDefault();
  for (const y of view.querySelectorAll('.here-above')) y.classList.remove('here-above');
  if (x !== dragged) x.classList.add('here-above');
});
document.addEventListener('drop', async (e) => {
  const x = where(e);
  if (!x || x === dragged) return;
  e.preventDefault();
  const d = new URLSearchParams();
  if (dragged.dataset.drag) {
    d.set('command', 'field.move');
    d.set('type', document.getElementById('canvas').dataset.type);
    d.set('field', dragged.dataset.drag);
    if (x.dataset.drag) d.set('before', x.dataset.drag);
    else d.set('section', x.dataset.section);
  } else {
    d.set('command', 'type.move');
    d.set('type', dragged.dataset.dragType);
    d.set('before', x.dataset.dragType);
  }
  await command(d);
});
document.addEventListener('dragend', () => {
  dragged?.classList.remove('taken');
  dragged = null;
  for (const y of view.querySelectorAll('.here-above')) y.classList.remove('here-above');
});
// From the keyboard: Alt and the arrows move the field.
document.addEventListener('keydown', (e) => {
  const x = e.target.closest?.('[data-drag]');
  if (!x || !e.altKey || !/^Arrow(Up|Down)$/.test(e.key)) return;
  e.preventDefault();
  const all = [...view.querySelectorAll('[data-drag]')],
    i = all.indexOf(x),
    neighbor = e.key === 'ArrowUp' ? all[i - 1] : all[i + 2];
  if (e.key === 'ArrowUp' ? !neighbor : i === all.length - 1) return;
  const d = new URLSearchParams({
    command: 'field.move',
    type: document.getElementById('canvas').dataset.type,
    field: x.dataset.drag,
  });
  if (neighbor) d.set('before', neighbor.dataset.drag);
  else d.set('section', all[i + 1].closest('[data-section]').dataset.section);
  command(d).then(() => document.getElementById(x.id)?.focus());
});

afterRefresh();
timer = setTimeout(refresh, waiting);

// On a phone the menu scrolls sideways: the entry of the open page is brought to the center.
let entryView = '';
function centerEntry() {
  const a = document.querySelector('nav a.here'),
    n = a?.closest('nav');
  if (!n || n.scrollWidth <= n.clientWidth || entryView === a.href) return;
  entryView = a.href;
  const r = a.getBoundingClientRect(),
    q = n.getBoundingClientRect();
  const pinned = [...n.querySelectorAll(':scope > .search, :scope > .button')].reduce(
    (sum, x) => sum + x.offsetWidth + 6,
    0
  );
  n.scrollLeft += r.left - q.left - pinned - (q.width - pinned - r.width) / 2;
}
centerEntry();
// Text is measured again once the fonts have arrived.
document.fonts.ready.then(() => {
  // The guided tour may have moved the menu to point at another entry.
  if (document.querySelector('#tour-light:not([hidden])')) return;
  entryView = '';
  centerEntry();
});
new MutationObserver(centerEntry).observe(document.body, {
  subtree: true,
  attributes: true,
  attributeFilter: ['class'],
  childList: true,
});

// ---------- random generator ----------
let whereMixing = 'recipe';
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('[data-mix-here], #side textarea')) whereMixing = e.target;
});
document.addEventListener('mousedown', (e) => {
  if (e.target.closest?.('[data-mix], [data-mix-dice]')) e.preventDefault();
});
function mix(piece) {
  let c = typeof whereMixing === 'string' ? document.getElementById(whereMixing) : whereMixing;
  if (!c?.isConnected) c = document.getElementById('recipe');
  if (!c) return;
  c.focus();
  // A space goes between one piece and the next, unless there is one already or a line is beginning.
  const before = c.value.slice(0, c.selectionStart),
    text = (/[^\s'’(]$/.test(before) ? ' ' : '') + piece;
  if (!document.execCommand('insertText', false, text)) c.setRangeText(text, c.selectionStart, c.selectionEnd, 'end');
}
function resultItem(text) {
  const li = document.createElement('li'),
    s = document.createElement('span'),
    t = document.createElement('div');
  s.textContent = text;
  t.className = 'row';
  for (const [k, name] of [
    ['keep', tr('Keep')],
    ['show', tr('Show the players')],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'small';
    b.dataset.outcome = k;
    b.textContent = name;
    t.append(b);
  }
  const a = document.createElement('a');
  a.className = 'small';
  a.href = '/create?name=' + encodeURIComponent(text.slice(0, 80));
  a.textContent = tr('Create a sheet');
  t.append(a);
  li.append(s, t);
  return li;
}
// The page is redrawn after every command, and the results have to stay where they are.
function restoreOutcomes(fresh) {
  const u = document.getElementById('outcomes');
  if (!u || !outcomesSeen.length || (u.children.length && !fresh)) return;
  u.replaceChildren(...outcomesSeen.map(resultItem));
  document.getElementById('save-recipe').hidden = false;
}
async function generate() {
  const f = document.getElementById('recipe').value.trim();
  if (!f) {
    notify(tr('Click at least one set, or write something between curly brackets.'));
    return;
  }
  const r = await read('/generate?' + new URLSearchParams({ f, n: document.getElementById('howmany').value || 5 })),
    rows = r.ok ? (await r.text()).split('\n').filter(Boolean) : [];
  if (!rows.length) {
    notify(tr('Nothing came out. Check that the sets contain at least one entry.'), true);
    return;
  }
  outcomesSeen = rows;
  restoreOutcomes(true);
}
document.addEventListener(
  'submit',
  async (e) => {
    if (e.target.id === 'combine') {
      e.preventDefault();
      e.stopPropagation();
      generate();
    }
    if (e.target.id === 'save-recipe') {
      e.preventDefault();
      e.stopPropagation();
      await command(
        new URLSearchParams({
          command: 'set.new',
          name: e.target.elements.name.value,
          rows: document.getElementById('recipe').value.replace(/\n/g, ' '),
        })
      );
    }
  },
  true
);
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-mix], [data-mix-dice], [data-how], [data-outcome], [data-tracery]');
  if (!b) return;
  if (b.dataset.mixDice) mix('{' + b.dataset.mixDice + '}');
  else if (b.dataset.mix) {
    const c = document.querySelector('#how .here')?.dataset.how || '';
    mix('{' + (c === '~' ? '~' : '') + b.dataset.mix + (c === '|' ? '|' : '') + '}');
  } else if ('how' in b.dataset)
    for (const x of document.querySelectorAll('#how [data-how]')) {
      x.classList.toggle('here', x === b);
      x.setAttribute('aria-pressed', x === b);
    }
  else if (b.dataset.outcome) {
    b.disabled = true;
    const text = b.closest('li').querySelector('span').textContent;
    await command(new URLSearchParams({ command: b.dataset.outcome === 'keep' ? 'set.keep' : 'generate.show', text }));
  } else if (b.dataset.tracery === 'import') importTracery(document.getElementById('tracery-text').value);
  else exportTracery();
});

// Tracery writes #symbol.modifier# and [name:#symbol#], which here are {symbol} and {!name=symbol}.
const fromTracery = (text, names) =>
  text
    .replace(/\\(.)/g, (_, c) => (c === '#' ? '\u0001' : c))
    .replace(/\[(\w+):#([^#\]]+)#\]/g, (_, k, v) => `{!${k}=${names.get(v.split('.')[0]) || v.split('.')[0]}}`)
    .replace(/\[(\w+):([^\]#]+)\]/g, (_, k, v) => `{!${k}=${v.split(',').join('|')}${v.includes(',') ? '' : '|' + v}}`)
    .replace(/#((?:\{[^}]*\})*)([^#]+)#/g, (_, before, x) => {
      const [s, ...m] = x.split('.');
      return `${before}{${m.some((y) => /^capitalize/.test(y)) ? '^' : ''}${names.get(s) || s}}`;
    })
    .replace(/\u0001/g, '#');
async function importTracery(text) {
  let g = null;
  try {
    g = JSON.parse(text);
  } catch {
    /* the message below says so */
  }
  if (!g || typeof g !== 'object' || Array.isArray(g)) {
    notify(tr('The text is not a Tracery file. It must begin and end with a curly bracket.'), true);
    return;
  }
  // A symbol with the same name as a set gets a number, so the two are not confused.
  const used = new Set([...document.querySelectorAll('[data-mix]')].map((x) => x.dataset.mix.toLowerCase())),
    names = new Map();
  for (const k of Object.keys(g)) {
    let n = k.replace(/[{}|=^~!]/g, ' ').trim() || 'x',
      i = 2;
    const base = n;
    while (used.has(n.toLowerCase())) n = base + ' ' + i++;
    used.add(n.toLowerCase());
    names.set(k, n);
  }
  const rows = Object.entries(g)
    .map(
      ([k, v]) =>
        `## ${names.get(k)}\n` +
        []
          .concat(v)
          .map((x) => fromTracery(String(x).replace(/\n/g, ' '), names))
          .join('\n')
    )
    .join('\n');
  await command(new URLSearchParams({ command: 'set.import', rows }));
}
async function exportTracery() {
  const r = await read('/export');
  if (!r.ok) {
    notify(tr('I cannot read your sets.'), true);
    return;
  }
  const g = {},
    symbol = (x) => x.trim().replace(/[^\p{L}\p{N}]+/gu, '_'),
    tab = (await r.json()).tables || [],
    names = new Set(tab.map((t) => t.name.toLowerCase()));
  for (const t of tab)
    g[symbol(t.name)] = t.lines
      .flatMap((x) => {
        const m = x.match(/^(\d{1,2})x (.*)$/);
        return Array(m ? Math.min(+m[1], 99) : 1).fill(m ? m[2] : x);
      })
      .map((x) =>
        x
          .replace(/#/g, '\\#')
          .replace(/\{(\^?)([^{}|=~!]+)\}/g, (match, capital, n) =>
            names.has(n.trim().toLowerCase()) ? `#${symbol(n)}${capital ? '.capitalize' : ''}#` : match
          )
      );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(g, null, 1)], { type: 'application/json' }));
  a.download = 'tracery.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// A turn clicked in another section of the table arrives here with the character to open.
if (location.hash.startsWith('#slot-')) openSheet(location.hash.slice(1));
