'use strict';
// The guided tour. It is not a separate page: it points at the real buttons of the app and moves on when they are used.
{
  const MEMORY = 'tour';
  const one = (s, base = document) => base.querySelector(s),
    all = (s, base = document) => [...base.querySelectorAll(s)];
  const q = (k) => new URLSearchParams(location.search).get(k) || '';
  const onPage = (p, t) => location.pathname === p && (t === undefined || q('t') === t);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (n) => !!n && n.checkVisibility() && n.getClientRects().length > 0;
  const worldHere = () => {
    try {
      return decodeURIComponent(document.body.dataset.world || '');
    } catch {
      return '';
    }
  };
  const closed = (n) => {
    let d = null;
    for (
      let x = n?.parentElement?.closest('details:not([open])');
      x;
      x = x.parentElement?.closest('details:not([open])')
    )
      d = x;
    return d;
  };
  const shown = (n) => (!n || visible(n) ? n : one(':scope > summary', closed(n) || document.createElement('i')) || n);
  // "Next" clicks what the light is pointing at: first it opens the closed section, then it makes the choice. Only texts are left to type.
  const clickTarget = (p) => {
    if (S.review && !p.choice) return null;
    let e = null;
    try {
      e = p.el?.() || null;
    } catch {
      return null;
    }
    const s = shown(e);
    if (e && s !== e && visible(s)) return s;
    return p.touch?.() || null;
  };
  // A choice is made by whoever clicks it or by "Next", and in both cases the tour moves to the following step.
  const choice = (right, touch) => ({
    choice: true,
    ready: right,
    touch: () => (right() ? null : touch()),
    before: () => {
      S.chosen = right();
    },
    done: () => {
      const g = right();
      if (!g) S.chosen = false;
      return g && !S.chosen && !one('#side [data-dirty]');
    },
  });
  const choiceRadio = (r) =>
    choice(
      () => !!r()?.checked,
      () => card(r())
    );
  // The entries of a menu are chosen by opening it, so the reader sees where they come from.
  async function chooseFrom(p, value) {
    const n = prop(p);
    if (n?.type === 'radio') {
      press(card(all(`#side [data-field*="prop=${p}"]`).find((x) => same(x.value, value))));
      return;
    }
    const i = [...n.options].findIndex((o) => same(o.value, value));
    press(n.closest('.with-menu'));
    await sleep(450);
    const entry = all('.listing-menu li')[i];
    if (entry) press(entry);
    else {
      n.selectedIndex = i;
      n.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  const opens = (id) => ({
    el: () => one(`#${id} > summary`),
    done: () => !!one('#' + id)?.open,
    perform: () => press(`#${id} > summary`),
  });
  let S = null;
  try {
    S = JSON.parse(localStorage.getItem(MEMORY));
  } catch {
    S = null;
  }
  const remember = () => {
    try {
      localStorage.setItem(MEMORY, JSON.stringify(S));
    } catch {
      /* without storage the tour lasts one page */
    }
  };

  // ---------- how to click and type on behalf of the reader ----------
  const press = (n) => {
    const e = typeof n === 'string' ? one(n) : n;
    e?.click();
    return !!e;
  };
  function write(n, text) {
    const e = typeof n === 'string' ? one(n) : n;
    if (!e) return;
    e.focus();
    e.value = text;
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const withText = (s, t, base) => all(s, base).find((x) => x.textContent.trim().startsWith(t) && visible(x));
  // A form inside a closed section counts too: in that case the section to open is pointed at.
  const form = (command) => {
    const f = all(`form[data-form^="command=${command}"]`);
    return f.find(visible) || f.find(closed);
  };
  const send = (f) => f?.requestSubmit(one('button.strong', f) || one('button', f));

  // ---------- what is on the page ----------
  const T = () => S.type,
    build = (s = '') => `/builder?t=${encodeURIComponent(T())}${s && '&s=' + s}`;
  // Sheets created in Italian have Italian field names, and whoever changes language halfway finds the earlier ones.
  const ITALIAN = {
    strength: 'forza',
    dexterity: 'destrezza',
    constitution: 'costituzione',
    intelligence: 'intelligenza',
    wisdom: 'saggezza',
    charisma: 'carisma',
    hit_points: 'punti_ferita',
    perception: 'percezione',
    coins: 'monete',
    origin: 'origine',
    damage: 'danno',
    proficiency: 'competenza',
    level: 'livello',
    armor_class: 'classe_armatura',
  };
  const english = document.documentElement.lang === 'en';
  // The formulas to type use the names that really exist, even if the language changed halfway through.
  const ofType = (k) =>
    S.fields?.includes(k) ? k : S.fields?.includes(ITALIAN[k]) ? ITALIAN[k] : english ? k : ITALIAN[k];
  const ofSystem = (k) => ((S.system || (english ? 'en' : 'it')) === 'en' ? k : ITALIAN[k]);
  const word = (it, en) => (english ? en : it);
  const same = (k, name) => k === name || k === ITALIAN[name];
  const fields = () => all('#canvas .piece').map((x) => x.dataset.drag);
  const newField = (kind) =>
    all('#canvas .piece').find((x) => !S.before?.includes(x.dataset.drag) && x.dataset.kind === kind)?.dataset.drag;
  const prop = (p) => one(`#side [data-field*="prop=${p}"]`);
  const frameOf = (p) => {
    const n = prop(p);
    return n?.closest('.field') || n;
  };
  const radio = (f, name, val) => one(`input[name="${name}"][value="${val}"]`, f || undefined);
  const card = (i) => i?.closest('label');
  const formWorld = () => form('world.new');
  const DND = 'preset:2-blank-5e';
  const formField = () => form('field.new');
  const fieldFormPlace = () => formField() || one('#new-field > summary');
  // Inside a form one thing is pointed at each time: first the choice, then the name, then the button.
  const typeRight = (type) => {
    const f = form('sheet.new'),
      r = visible(f) && radio(f, 'type', type);
    return r && !r.checked ? card(r) : null;
  };
  const nextInForm = (f, name, val) => {
    const s = radio(f, name, val);
    if (s && !s.checked) return card(s);
    const t = f.elements.name;
    return t.closest('.row') || (t.value.trim() ? one('button.strong', f) : t.closest('label'));
  };
  const row = () => Math.max(0, ...all('[data-row]').map((x) => +x.dataset.row));
  // The last line written by the hero, because other rolls do not move the tour on.
  const rowHero = () =>
    Math.max(
      0,
      ...all('[data-row]')
        .filter((x) => one('b', x)?.textContent === nameOf(S.hero))
        .map((x) => +x.dataset.row)
    );
  const scene = () => all('.fighter');
  const settingValue = (p) => {
    const n = prop(p);
    return n?.type === 'radio' ? one(`#side [data-field*="prop=${p}"]:checked`)?.value : n?.value;
  };
  const file = (name) => (S[name] ? '/sheet?f=' + encodeURIComponent(S[name]) : '/');
  const onFile = (name) => location.pathname === '/sheet' && q('f') === S[name];
  const nameOf = (f) => (f || '').split('/').pop().replace(/\.md$/, '');
  const fieldSheet = (k) => one(`main [data-field^="command=sheet."][data-field$="field=${k}"]`);
  const damage = () => fieldSheet('damage') || fieldSheet(ITALIAN.damage);
  const atTable = () => location.pathname === '/' && !q('s');
  const insideSide = (d) => q('d').startsWith(d);
  const cardOf = (type) => one(`main .world:has([data-drag-type="${type}"])`);
  const typeToDelete = () => 'faction';

  // A field to add: kind, name, section. The step ends when something new appears in the template.
  const add = (id, title, text, kind, name, section) => ({
    id,
    title,
    text,
    go: () => build(),
    here: () => onPage('/builder', T()) && !q('s'),
    el: () => {
      const f = formField();
      return f ? nextInForm(f, 'kind', kind) : fieldFormPlace();
    },
    before: () => {
      S.before = fields();
    },
    done: () => !!newField(kind),
    after: () => {
      S[id] = newField(kind);
    },
    touch: () => {
      const r = radio(formField(), 'kind', kind);
      return r?.checked ? null : card(r);
    },
    ready: () => !!formField()?.elements.name.value.trim(),
    needs: tr('To go on, write a name, for example {}.', name),
    prepare: () => {
      const n = formField()?.elements.section;
      if (n && !n.dataset.proposal) {
        n.dataset.proposal = '1';
        n.dataset.dirty = '1';
        n.value = section;
      }
    },
    perform: () => send(formField()),
  });
  const group = (id, title, text, which, trial) => ({
    id,
    title,
    text,
    go: () => build(),
    here: () => onPage('/builder', T()) && !q('s'),
    el: () => one(`[data-command$="which=${which}"]`),
    done: () => [].concat(trial).every((x) => fields().some((k) => same(k, x))),
    // The group follows the level that already exists, whatever it is called.
    prepare: () => {
      const b = one(`[data-command$="which=${which}"]`);
      if (b && S.level && !b.dataset.command.includes('level='))
        b.dataset.command = b.dataset.command.replace('which=', `level=${S.level}&which=`);
    },
    perform: () => press(`[data-command$="which=${which}"]`),
  });
  const broken = (p) => {
    const n = frameOf(p)?.nextElementSibling;
    return n?.matches('.formula-result.broken') ? n : null;
  };
  // A setting in the right column. "Next" turns on when there is a value, and for a formula when the app understands it.
  const set = (id, title, text, where, p, value) => ({
    id,
    title,
    text,
    base: where.base,
    go: () => where().url,
    here: () => insideSide(where().d),
    el: () => frameOf(p),
    ...(value
      ? choice(
          () => same(settingValue(p), value()),
          () => () => chooseFrom(p, value())
        )
      : {
          ready: () =>
            !['', '0', '1d20', 'Prima scelta\nSeconda scelta', 'First choice\nSecond choice'].includes(
              settingValue(p)?.trim() ?? ''
            ) && !broken(p),
          needs: () => {
            const g = broken(p);
            return g
              ? tr('The formula is not right yet. {}', g.textContent)
              : tr('To go on, write a value in the highlighted box.');
          },
        }),
  });
  const ofField = (k) => Object.assign(() => ({ url: build() + '&d=field:' + S[k], d: 'field:' + S[k] }), { base: k });
  // Whoever goes back finds the action they had already added.
  const actionDone = () => S.action && one(`main .piece[data-side="${S.action}"]`);
  const ofAction = Object.assign(() => ({ url: build('actions') + '&d=' + (S.action || ''), d: 'action:' }), {
    base: 'attacks',
  });

  // The result of a roll stays in the middle of the screen for a while: the step closes after it has been read.
  const tumble = document.getElementById('tumble');
  const othersWorlds = () => {
    if (onPage('/worlds')) S.others = all('[data-delete]').map((x) => x.dataset.delete);
  };
  const othersTypes = () => {
    if (onPage('/builder', '')) S.types = all('[data-drag-type]').map((x) => x.dataset.dragType);
    roleChosen();
  };
  const roleChosen = () => {
    const f = form('type.new');
    if (f) S.role = f.elements.role.value;
  };
  const fieldsBefore = () => {
    S.before ??= fields();
  };
  const onStrength = () => ['field:strength', 'field:forza'].includes(q('d'));
  const CHAPTERS = [
    [
      tr('The system'),
      [
        {
          id: 'beginning',
          title: tr("Let's build a classic character"),
          text: tr(
            'I will point at one thing at a time on the real pages of the app. You can click it yourself or press "Next", which clicks it for you. You will only have to write the names and the formulas, and if you stop, the tour remembers where you were.'
          ),
          go: '/worlds',
          here: () => onPage('/worlds'),
          beginning: true,
        },
        {
          id: 'open-world',
          skip: 'world',
          prepare: othersWorlds,
          title: tr('Open "New world"'),
          text: tr(
            'A world contains the rules, the characters and the places of one of your games. To begin, we will create one just for the tour.'
          ),
          go: '/worlds',
          here: () => onPage('/worlds'),
          ...opens('new-world'),
        },
        {
          id: 'systems',
          skip: 'world',
          prepare: othersWorlds,
          title: tr('The ready-made systems'),
          text: tr(
            'A system is a set of rules and sheets to start from. You can choose a completely blank story, one that already has the main rules of fifth edition, or a ready-made campaign with characters, monsters and places.'
          ),
          go: '/worlds',
          here: () => onPage('/worlds'),
          el: () => one('.cards-choice', formWorld()),
        },
        {
          id: 'dnd',
          skip: 'world',
          prepare: othersWorlds,
          title: tr('Choose the story with the 5E rules'),
          text: tr(
            'For the character of a fantasy adventure it is best to start from here, because the system already contains the templates for the weapons and the monsters we will use shortly. There are no sheets, so everything you see will have been created by you.'
          ),
          go: '/worlds',
          here: () => onPage('/worlds'),
          el: () => card(radio(formWorld(), 'from', DND)),
          ...choiceRadio(() => radio(formWorld(), 'from', DND)),
        },
        {
          id: 'world',
          title: tr('Name it and create it'),
          text: tr(
            'Every world is a separate folder, so you can experiment without touching the others. Write a name, for example Tutorial, and press "Create the world".'
          ),
          go: '/worlds',
          here: () => onPage('/worlds') || atTable(),
          el: () => formWorld()?.elements.name.closest('.row'),
          before: () => {
            S.others = all('[data-delete]').map((x) => x.dataset.delete);
          },
          done: () => atTable() && !!worldHere() && !S.others?.includes(worldHere()),
          after: () => {
            S.world = worldHere();
            S.system = document.documentElement.lang;
          },
          // If the page was reloaded, the choices of the previous steps are back to their defaults.
          prepare: () => {
            const f = formWorld();
            if (!f || f.dataset.ready) return;
            f.dataset.ready = '1';
            for (const [k, x] of [['from', DND]]) if (!radio(f, k, x)?.checked) press(radio(f, k, x));
          },
          ready: () => {
            const n = formWorld()?.elements.name.value.trim().toLowerCase();
            return !!n && !S.others?.some((x) => x.toLowerCase() === n);
          },
          needs: tr('To go on, write the name of the world, different from the ones you already have.'),
          perform: () => {
            const f = formWorld();
            press(radio(f, 'from', DND));
            send(f);
          },
        },
      ],
    ],
    [
      tr('The template'),
      [
        {
          id: 'open-builder',
          title: tr('The world is ready'),
          text: tr(
            'This is the table, where you play. It is empty now, so first open "Build", the page where you decide how your game is made.'
          ),
          go: '/',
          here: () => atTable(),
          el: () => one('nav a[href="/builder"]'),
          done: () => onPage('/builder'),
          perform: () => press('nav a[href="/builder"]'),
        },
        {
          id: 'templates',
          skip: 'type',
          prepare: othersTypes,
          title: tr('A template for each type of sheet'),
          text: tr(
            'The system has brought all these templates with it. Each one describes a sheet, with its fields and its actions, and you can click it to change it. The "Delete" button removes the ones you do not need, but keep Weapons and Monsters because we will use them shortly.'
          ),
          go: '/builder',
          here: () => onPage('/builder', ''),
          el: () => one('main .cards'),
        },
        {
          id: 'new',
          skip: 'type',
          prepare: othersTypes,
          title: tr('Create one of your own'),
          text: tr(
            'There is already a template for characters, but the best way to understand how it works is to build one from scratch. Open "New template".'
          ),
          go: '/builder',
          here: () => onPage('/builder', ''),
          el: () => one('#new-type > summary'),
          done: () => !!one('#new-type')?.open,
          perform: () => press('#new-type > summary'),
        },
        {
          id: 'role',
          skip: 'type',
          prepare: othersTypes,
          title: tr('It will be a hero'),
          text: tr(
            'The role tells the app how to use the sheet. A hero is given to a player, an opponent enters the scene in several copies, and everything else is only there to be looked up.'
          ),
          go: '/builder',
          here: () => onPage('/builder', ''),
          el: () => card(radio(form('type.new'), 'role', 'hero')) || one('#new-type > summary'),
          ...choiceRadio(() => radio(form('type.new'), 'role', 'hero')),
        },
        {
          id: 'type',
          title: tr('Choose the name'),
          text: tr(
            'Write what it is called, first in the singular and then in the plural, for example Adventurer and Adventurers. Then press "Create the template", which is at the bottom of the box.'
          ),
          go: '/builder',
          here: () => onPage('/builder'),
          el: () => form('type.new') || one('#new-type > summary'),
          before: () => {
            S.types = all('[data-drag-type]').map((x) => x.dataset.dragType);
          },
          done: () => onPage('/builder') && !!q('t') && !!S.types && !S.types.includes(q('t')),
          after: () => {
            S.type = q('t');
            delete S.before;
            if (S.role && S.role !== 'hero') {
              command(new URLSearchParams({ command: 'type.field', type: S.type, prop: 'role', value: 'hero' }));
              notify(tr('The tour needs a hero, so I chose that role for your template.'));
            }
          },
          prepare: roleChosen,
          ready: () => {
            const e = form('type.new')?.elements;
            return !!e && !!e.name.value.trim() && !!e.plural.value.trim() && e.role.value === 'hero';
          },
          needs: tr('To go on, write both names.'),
          perform: () => send(form('type.new')),
        },
      ],
    ],
    [
      tr('The fields'),
      [
        {
          id: 'open-field',
          skip: 'class',
          prepare: fieldsBefore,
          title: tr('Add the first field'),
          text: tr('The template is still empty. Open "New field" to see what you can put in it.'),
          go: () => build(),
          here: () => onPage('/builder', T()) && !q('s'),
          ...opens('new-field'),
        },
        {
          id: 'kinds',
          skip: 'class',
          prepare: fieldsBefore,
          title: tr('What a sheet is made of'),
          text: tr(
            'The sheet is a collection of fields, and each field can contain different things. There are numbers, resources that go up and down like hit points, values that work themselves out, choices from a list, texts and links to other sheets.'
          ),
          go: () => build(),
          here: () => onPage('/builder', T()) && !q('s'),
          el: () => one('.families', formField() || undefined) || fieldFormPlace(),
        },
        add(
          'class',
          tr('The first field is the class'),
          tr(
            'Choose "Choice", write Class as the name and Identity as the section, then press "Add the field". Sections are the boxes into which the sheet is divided.'
          ),
          'choice',
          tr('Class'),
          tr('Identity')
        ),
        set(
          'classes',
          tr('Write the classes of your game'),
          tr(
            'When you click a field its settings open. Write one class per line, for example Fighter, Scholar and Healer.'
          ),
          ofField('class'),
          'choices'
        ),
        add(
          'level',
          tr('The level'),
          tr('Add another field, of type Number, and call it Level. It makes hit points and proficiency grow.'),
          'number',
          tr('Level'),
          tr('Identity')
        ),
        set(
          'first',
          tr('You start at level one'),
          tr(
            'The starting value is written into every new sheet by itself. A 1 is enough here, but you could also put dice in its place.'
          ),
          ofField('level'),
          'formula'
        ),
        {
          id: 'highlight',
          base: 'level',
          title: tr('Highlight it'),
          text: tr(
            'Highlighted fields can also be read in the list of sheets and during a fight, without opening the whole sheet.'
          ),
          go: () => ofField('level')().url,
          here: () => insideSide('field:' + S.level),
          el: () => one('#side [data-command*="prop=highlight"]'),
          done: () => !!one('#side [data-command*="prop=highlight"].active'),
          perform: () => press('#side [data-command*="prop=highlight"]'),
        },
        group(
          'six',
          tr('The six abilities'),
          tr(
            'Adding everything by hand would take a long time, and this is why there are "Ready-made groups". Open the section and click the first group, which contains Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma.'
          ),
          'classic',
          ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma']
        ),
        {
          id: 'touch',
          base: 'six',
          title: tr('See how Strength is made'),
          text: tr('You can also change the fields that came with a group. Click Strength to see its settings.'),
          go: () => build(),
          here: () => onPage('/builder', T()) && !q('s'),
          el: () => one('#p-strength') || one('#p-forza'),
          done: onStrength,
          after: () => {
            S.strength = q('d');
          },
          perform: () => press(one('#p-strength') || one('#p-forza')),
        },
        {
          id: 'dice',
          base: 'six',
          title: tr('Dice inside a formula'),
          text: tr(
            'The starting value 4d6k3 means "roll four six-sided dice and keep the highest three". Further down, the roll formula uses mod(value), a function that turns a score into its modifier, so that a 16 becomes +3.'
          ),
          go: () => build() + '&d=' + (S.strength || 'field:' + ofSystem('strength')),
          here: onStrength,
          el: () => frameOf('formula'),
        },
        group(
          'combat',
          tr('The values for combat'),
          tr(
            'Open "Ready-made groups" again and click the one for combat. It adds hit points, armor class, proficiency, initiative and speed. They are already tied to the level and the abilities, so they update by themselves.'
          ),
          'combat',
          'hit_points'
        ),
        group(
          'talents',
          tr('Skills and saving throws'),
          tr(
            'In "Ready-made groups", also click the one for skills. It brings six saving throws and eighteen skills, from stealth to persuasion. On the sheet you only have to say which ones the character is proficient in, and click the name to roll.'
          ),
          'skills',
          'perception'
        ),
        add(
          'passive',
          tr('A value you calculate yourself'),
          tr(
            'Now a formula of your own. Add a "Calculated value" called Passive perception, which is how much the character notices without searching.'
          ),
          'formula',
          tr('Passive perception'),
          tr('Skills')
        ),
        set(
          'computed',
          tr('Write the formula'),
          () =>
            tr(
              'Passive perception is 10 plus the Wisdom modifier, so write {}. Below the formula you can see right away what it gives, or what is wrong with it.',
              `10 + mod(${ofType('wisdom')})`
            ),
          ofField('passive'),
          'formula'
        ),
        add(
          'weapons',
          tr('Weapons are sheets too'),
          tr(
            'A weapon has its own damage dice, so it deserves a sheet of its own. Add "Several links", call it Weapons and put it in the Equipment section.'
          ),
          'bonds',
          tr('Weapons'),
          tr('Equipment')
        ),
        set(
          'toward',
          tr('Link only weapons'),
          tr('Choose Weapons in this menu. When you fill in the sheet, you will only be offered sheets of that type.'),
          ofField('weapons'),
          'toward',
          () => 'weapon'
        ),
        group(
          'backpack',
          tr('The backpack'),
          tr('Open "Ready-made groups" once more and click the backpack, which adds the items carried and the coins.'),
          'backpack',
          'coins'
        ),
        group(
          'story',
          tr('The personal story'),
          tr(
            'The last group is for those who love roleplaying. It contains the origin, the desire, the flaw and a secret that only you will be able to read.'
          ),
          'story',
          'origin'
        ),
        {
          id: 'order',
          title: tr('Tidy up whenever you like'),
          text: tr(
            'The template of the character is complete. You can drag the fields from one place to another, even between sections, and you change the name of a section by clicking it.'
          ),
          go: () => build(),
          here: () => onPage('/builder', T()) && !q('s'),
          el: () => one('#canvas .section'),
        },
        {
          id: 'look',
          title: tr('Give it a face'),
          text: tr(
            'On this page you choose the drawing and the color of the template. Open "Look and role" and try the ones you like.'
          ),
          go: () => build(),
          here: () => onPage('/builder', T()),
          el: () => withText('.tabs a', tr('Look')),
          done: () => q('s') === 'look',
          perform: () => press(withText('.tabs a', tr('Look'))),
        },
        {
          id: 'drawing',
          title: tr('A drawing and a color'),
          text: tr(
            'If you want to change it, click a drawing, otherwise go on. It helps you recognize the adventurers in the menu, in the lists and during a fight.'
          ),
          go: () => build('look'),
          here: () => onPage('/builder', T()) && q('s') === 'look',
          el: () => one('main .icons'),
        },
      ],
    ],
    [
      tr('The actions'),
      [
        {
          id: 'actions',
          title: tr('What it can do'),
          text: tr(
            'The fields say what the character is like, while the actions are the buttons it will use during play. Open the "Actions" page.'
          ),
          go: () => build('look'),
          here: () => onPage('/builder', T()),
          el: () => withText('.tabs a', tr('Actions')),
          done: () => q('s') === 'actions',
          perform: () => press(withText('.tabs a', tr('Actions'))),
        },
        {
          id: 'attacks',
          title: tr('Add an attack'),
          text: tr('Write Attack and press "Add". You can do the same for a spell, a cure or a special check.'),
          go: () => build('actions'),
          here: () => onPage('/builder', T()) && q('s') === 'actions',
          el: () => actionDone() || form('action.new'),
          done: () => all('main .piece[data-side^="action:"]').length > 0 && insideSide('action:'),
          after: () => {
            S.action = q('d');
          },
          ready: () => !!actionDone() || !!form('action.new')?.elements.name.value.trim(),
          needs: tr('To go on, write the name of the action.'),
          perform: () => {
            if (actionDone()) press(actionDone());
            else send(form('action.new'));
          },
        },
        {
          id: 'per',
          base: 'attacks',
          title: tr('One button for each weapon'),
          text: tr(
            'If the action repeats for each item in Weapons, somebody who carries a sword and a bow will have two buttons, each with its own damage.'
          ),
          go: () => ofAction().url,
          here: () => insideSide('action:'),
          el: () => frameOf('per'),
          ...choice(
            () => settingValue('per') === S.weapons,
            () => () => chooseFrom('per', S.weapons)
          ),
          serveNow: () =>
            prop('per') && !all('option, input', frameOf('per')).some((x) => x.value === S.weapons) ? 'weapons' : '',
        },
        set(
          'hit_roll',
          tr('The roll to hit'),
          () =>
            tr(
              'As tradition has it, you roll a twenty-sided die and add the Strength modifier and the proficiency. The formula is {}.',
              `1d20 + mod(${ofType('strength')}) + ${ofType('proficiency')}`
            ),
          ofAction,
          'roll'
        ),
        set(
          'succeeds',
          tr('When it hits'),
          tr('Choose "The total is at least", because the attack succeeds if it reaches a certain number.'),
          ofAction,
          'comparison',
          () => '>='
        ),
        set(
          'threshold',
          tr('The defense of the target'),
          () =>
            tr(
              'The number to reach is the armor class of whoever is attacked. With the word target and a dot you read the values of their sheet, so write {}.',
              word('bersaglio.', 'target.') + ofSystem('armor_class')
            ),
          ofAction,
          'threshold'
        ),
        {
          ...set(
            'critical',
            tr('The natural twenty'),
            tr(
              'If the twenty-sided die shows exactly 20, the hit is critical and the damage dice are rolled twice. Write 20, or leave zero if you do not want criticals.'
            ),
            ofAction,
            'critical'
          ),
          ready: undefined,
          needs: '',
        },
        set(
          'damage_roll',
          tr('The damage'),
          () =>
            tr(
              'Damage needs the weapon you hit with, which formulas call item. Write {}.',
              `${word('voce.', 'item.')}${ofSystem('damage')} + mod(${ofType('strength')})`
            ),
          ofAction,
          'effect'
        ),
        set(
          'goes_down',
          tr('What goes down'),
          tr('Choose Hit points. From now on whoever is hit loses them automatically, and nobody has to do the sums.'),
          ofAction,
          'on',
          () => 'hit_points'
        ),
        {
          id: 'sentence',
          base: 'attacks',
          title: tr('Check what happens'),
          text: tr(
            'This sentence sums up the action in plain words. If what you read is what you wanted, the template is ready to play.'
          ),
          go: () => ofAction().url,
          here: () => insideSide('action:'),
          el: () => one('#side .digest'),
        },
      ],
    ],
    [
      tr('The first sheets'),
      [
        {
          id: 'create',
          title: tr('Forge a weapon'),
          text: tr(
            'The "+ Create" button is always here and works for anything, from characters to places. Click it to create the first weapon.'
          ),
          go: () => ofAction().url,
          here: () => true,
          el: () => one('nav a[href="/create"]'),
          done: () => newDialog.open,
          perform: () => press('nav a[href="/create"]'),
        },
        {
          id: 'weapon',
          title: tr('A longsword'),
          text: tr(
            'Choose Weapon among the types of sheet, write Longsword as the name and press "Create". The text is optional.'
          ),
          go: '/create?type=weapon',
          here: () => true,
          el: () => {
            const f = form('sheet.new');
            return f ? nextInForm(f, 'type', 'weapon') : one('nav a[href="/create"]');
          },
          before: () => {
            delete S.already;
            watched = 0;
          },
          prepare: () => already('weapon').catch(() => {}),
          done: () => !!found() || (!newDialog.open && !onPage('/create') && /^sheet:(Weapons|Armi)\//.test(q('d'))),
          after: () => {
            S.weapon = found() || note();
            if (found() && !onFile('weapon'))
              setTimeout(() => {
                location.href = file('weapon');
              });
          },
          touch: () => typeRight('weapon'),
          ready: () => !visible(form('sheet.new')) || withName('weapon'),
          needs: tr('To go on, write the name of the weapon.'),
          perform: () => {
            if (visible(form('sheet.new'))) send(form('sheet.new'));
            else press('nav a[href="/create"]');
          },
        },
        {
          id: 'open',
          base: 'weapon',
          title: tr('Open the sheet'),
          text: tr('You can already read the new sheet in this box. Open it to fill it in.'),
          go: () => file('weapon'),
          here: () => insideSide('sheet:') || onFile('weapon'),
          el: () => withText('#side a', tr('Open the sheet')),
          done: () => onFile('weapon'),
          perform: () => press(withText('#side a', tr('Open the sheet'))),
        },
        {
          id: 'damage',
          base: 'weapon',
          title: tr('How much it hurts'),
          text: tr('A longsword rolls an eight-sided die, so write 1d8 in Damage. What you write is saved by itself.'),
          go: () => file('weapon'),
          here: () => onFile('weapon'),
          el: () => damage()?.closest('.box') || damage(),
          ready: () => !!damage()?.value.trim(),
          needs: tr('To go on, write the damage dice.'),
        },
        {
          id: 'hero',
          title: tr('Now the hero'),
          text: tr(
            'Open "+ Create" again, choose Adventurer, make up a name and press "Create". The scores are rolled at the same moment.'
          ),
          go: () => '/create?type=' + S.type,
          here: () => true,
          el: () => {
            const f = form('sheet.new');
            return f ? nextInForm(f, 'type', S.type) : one('nav a[href="/create"]');
          },
          before: () => {
            delete S.already;
            watched = 0;
          },
          prepare: () => already(S.type).catch(() => {}),
          done: () =>
            !!found() ||
            (!newDialog.open && location.pathname === '/sheet' && q('f') !== S.weapon && !!fieldSheet(S.class)),
          after: () => {
            S.hero = found() || q('f');
            if (found() && !onFile('hero'))
              setTimeout(() => {
                location.href = file('hero');
              });
          },
          touch: () => typeRight(S.type),
          ready: () => !visible(form('sheet.new')) || withName(S.type),
          needs: tr('To go on, write the name of your hero.'),
          perform: () => {
            if (visible(form('sheet.new'))) send(form('sheet.new'));
            else press('nav a[href="/create"]');
          },
        },
        {
          id: 'wield',
          base: 'hero',
          sheet: 'weapon',
          title: tr('Put the sword in their hand'),
          text: tr('In the Weapons field, start writing the name of the sword and choose the entry that appears.'),
          go: () => file('hero'),
          here: () => onFile('hero'),
          el: () => bonds()?.closest('.box'),
          done: () => !!bonds() && !!one('.chips .chip:not(.missing)', bonds().closest('.box')),
          perform: async () => {
            if (!known(bonds().value, 'weapon')) {
              write(bonds(), nameOf(S.weapon));
              await sleep(600);
            }
            send(bonds().form);
          },
        },
        {
          id: 'fillin',
          base: 'hero',
          title: tr('Fill in the rest at random'),
          text: tr(
            '"Fill in the empty fields" draws the class and the proficiencies you have not chosen yet, without touching what you wrote. It is also good for improvising a character on the spot.'
          ),
          go: () => file('hero'),
          here: () => onFile('hero'),
          el: () => withText('main button', tr('Fill in')),
          done: () => !!fieldSheet(S.class)?.value,
          perform: () => press(withText('main button', tr('Fill in'))),
        },
        {
          id: 'trial',
          base: 'hero',
          title: tr('Roll the first die'),
          text: tr(
            "You can roll the names that have a die next to them. Click Strength and look at the result, which appears on everyone's screen."
          ),
          go: () => file('hero'),
          here: () => onFile('hero'),
          el: () => rollStrength(),
          before: () => {
            S.row = row();
          },
          done: () => row() > S.row && !!tumble?.hidden,
          perform: () => (row() > S.row ? press('#tumble') : press(rollStrength())),
        },
        {
          id: 'bestiary',
          title: tr('You need an enemy'),
          text: tr('In the menu there is a list for each template, including the one you built. Open the Monsters.'),
          go: () => file('hero'),
          here: () => true,
          el: () => one('nav a[href="/listing?t=monster"]'),
          done: () => onPage('/listing', 'monster'),
          perform: () => press('nav a[href="/listing?t=monster"]'),
        },
        {
          id: 'monster',
          title: tr('Let one be made'),
          text: tr(
            'With "Create at random" the app makes up a monster complete with name, defense and attack. If you prefer, you can write it yourself with the button next to it.'
          ),
          go: '/listing?t=monster',
          here: () => onPage('/listing', 'monster') || location.pathname === '/sheet',
          el: () => withText('main button', tr('Create at random')),
          done: () => (location.pathname === '/sheet' ? ![S.weapon, S.hero].includes(q('f')) : !!note()),
          after: () => {
            S.monster = note() || q('f');
          },
          perform: () => press(withText('main button', tr('Create at random'))),
        },
      ],
    ],
    [
      tr('The first fight'),
      [
        {
          id: 'table',
          title: tr('Off to the table'),
          text: tr('The "At the table" page is the one you will keep open while you play, together with your players.'),
          go: '/listing?t=monster',
          here: () => true,
          el: () => one('nav .group-menu a[href="/"]'),
          done: atTable,
          perform: () => press('nav .group-menu a[href="/"]'),
        },
        {
          id: 'enter',
          base: 'hero',
          title: tr('The hero enters'),
          text: tr('A single click brings into the scene all the heroes you have created.'),
          go: '/',
          here: atTable,
          el: () => withText('main button', tr('Bring in the heroes')),
          done: () => present(S.hero),
          serveNow: () => (withoutHero() === 'hero' ? 'hero' : ''),
          perform: () => press(withText('main button', tr('Bring in the heroes'))),
        },
        {
          id: 'enemy',
          base: 'monster',
          sheet: 'monster',
          title: tr('And then the monster'),
          text: tr(
            'Click the "Who enters the scene?" field, choose the monster and press "Bring in". With the number of copies you could bring in a whole pack.'
          ),
          go: '/',
          here: atTable,
          el: () => form('scene.put'),
          done: () => scene().some((x) => x.dataset.role === 'opponent'),
          perform: async () => {
            const f = form('scene.put'),
              t = one('.tokens > input[type=text]', f);
            if (!one('.token', f) && !known(t?.value, 'monster')) {
              write(t, nameOf(S.monster));
              await sleep(600);
            }
            send(form('scene.put'));
          },
        },
        {
          id: 'initiative',
          title: tr('Who goes first?'),
          text: tr('With "Initiative" the app rolls for everyone and puts the turns in order in the strip at the top.'),
          go: '/',
          here: atTable,
          el: () => withText('main button', tr('Initiative')),
          done: () => !!one('.turns'),
          perform: () => press(withText('main button', tr('Initiative'))),
        },
        {
          id: 'turn',
          base: 'enter',
          title: tr("Wait for the hero's turn"),
          text: tr(
            'The monster got the first turn. If you like, you can make it attack from its sheet, then press "Next" in the strip to move on to the hero.'
          ),
          go: '/',
          here: atTable,
          el: () => withText('.turns button', tr('Next')),
          done: () => !!ofTurn(),
          serveNow: () => withoutHero(),
          perform: () => press(withText('.turns button', tr('Next'))),
        },
        {
          id: 'hit',
          base: 'enter',
          title: tr('Attack with the sword'),
          text: tr('Here is the button you built, with the name of the weapon. Click it to choose the target.'),
          go: '/',
          here: atTable,
          el: () => one('.command', ofTurn() || document.createElement('i')),
          before: () => {
            S.row = rowHero();
          },
          done: () => !!one('.command[open]', ofTurn() || document.createElement('i')) || rowHero() > S.row,
          serveNow: () => inTurn(),
          perform: () => press(one('.command > summary', ofTurn())),
        },
        {
          id: 'roll',
          base: 'enter',
          title: tr('Roll to hit'),
          text: tr(
            'If there is only one enemy in the scene it is already chosen, otherwise click the one you want to hit. Then press "Roll" and the app will compare the result with its armor class.'
          ),
          go: '/',
          here: atTable,
          el: () =>
            one('.command[open]', ofTurn() || document.createElement('i')) ||
            one('.command', ofTurn() || document.createElement('i')),
          before: () => {
            S.row ??= rowHero();
          },
          done: () => rowHero() > S.row && !!tumble?.hidden,
          touch: () => {
            const d = ofTurn();
            if (!d || rowHero() > S.row) return null;
            if (!one('.command[open]', d)) return one('.command > summary', d);
            const b = all('.command[open] input[name=target]', d);
            return b.some((x) => x.checked)
              ? null
              : card(b.find((x) => x.closest('label').textContent.includes(nameOf(S.monster))) || b[0]);
          },
          serveNow: () => inTurn(),
          perform: () => {
            if (rowHero() > S.row) {
              press('#tumble');
              return;
            }
            const d = one('.command[open]', ofTurn()) || one('.command', ofTurn());
            send(one('form', d));
          },
        },
        {
          id: 'outcome',
          title: tr('How it went'),
          text: tr(
            'Everything that happens stays written here. If the hit landed, the monster\'s hit points have already gone down. With "Undo this change" you go back one step, and the same button is also in the sheets and in Build.'
          ),
          go: '/',
          here: atTable,
          el: () => one('#story') || one('#side'),
        },
      ],
    ],
    [
      tr('Tidying up'),
      [
        {
          id: 'goback',
          title: tr('What do you not need?'),
          text: tr(
            'A ready-made system always contains something extra. Go back to "Build" and let\'s see how to delete it.'
          ),
          go: '/',
          here: () => true,
          el: () => one('nav a[href="/builder"]'),
          done: () => onPage('/builder', ''),
          perform: () => press('nav a[href="/builder"]'),
        },
        {
          id: 'delete',
          title: tr('Delete a template'),
          text: tr(
            'Try with the Factions, which you have not used in this world. Click "Delete" next to the name and confirm in the window that opens.'
          ),
          go: '/builder',
          here: () => onPage('/builder', ''),
          el: () => (confirm.open ? one('[data-confirm=yes]') : one('.small', cardOf(typeToDelete()) || undefined)),
          done: () =>
            onPage('/builder', '') && !confirm.open && all('[data-drag-type]').length > 0 && !cardOf(typeToDelete()),
          perform: () => press(confirm.open ? '[data-confirm=yes]' : one('.small', cardOf(typeToDelete()))),
        },
        {
          id: 'reconsider',
          title: tr('Have you changed your mind?'),
          text: tr(
            'The "Undo this change" button brings the template back as it was before. Try it now with the Factions, because it also works for sheets, fields and actions.'
          ),
          go: '/builder',
          here: () => onPage('/builder', ''),
          el: () => one('#side [data-undo]:not([data-redo], [data-howmany])'),
          done: () => !!cardOf(typeToDelete()),
          perform: () => press('#side [data-undo]:not([data-redo], [data-howmany])'),
        },
        {
          id: 'worlds',
          title: tr('Your worlds'),
          text: tr('You still have to see where a whole world ends up, so open "My worlds".'),
          go: '/builder',
          here: () => true,
          el: () => one('nav a[href="/worlds"]'),
          done: () => onPage('/worlds'),
          perform: () => press('nav a[href="/worlds"]'),
        },
        {
          id: 'reuse',
          title: tr('Reuse a world or delete it'),
          text: tr(
            'When you create a new world, you can start from the rules of one you already have, which then becomes a system of yours. With "Delete" you remove it from the list and its folder goes into the trash, and to be safe you will be asked to write a word.'
          ),
          go: '/worlds',
          here: () => onPage('/worlds'),
          el: () => all('.world').find((x) => one(`[data-delete="${CSS.escape(S.world)}"]`, x)),
        },
        {
          id: 'end',
          title: tr('Now it is up to you'),
          text: tr(
            'You have built a classic character and taken them into a fight. In "Players and world" you will find the links to invite the people who play with you, in the "Random generator" the names and the loot to make up, and in the "Guide" the manual with everything else.'
          ),
          go: '/worlds',
          here: () => true,
          el: () => null,
          last: true,
        },
      ],
    ],
  ];
  const STEPS = CHAPTERS.flatMap(([name, steps], c) =>
    steps.map((p, i) => ({ ...p, chapter: name, c, i, of: steps.length }))
  );
  // "Next" turns on only when the typed name is that of a sheet that really exists.
  let titles = [],
    asked = 0;
  function known(name, type) {
    const n = (name || '').trim().toLowerCase();
    if (!n) return false;
    if (Date.now() - asked > 4000) {
      asked = Date.now();
      readTitles().then((rows) => {
        titles = rows ?? titles;
      });
    }
    return titles.some((x) => x[0].toLowerCase() === n && (!type || x[2] === type));
  }
  // Says whether the world has at least one sheet of that type. Until the list has been read after the step began, it says nothing.
  let entrance = Date.now(),
    askedAt = 0,
    latest = null;
  function none(type) {
    if (Date.now() - askedAt > 4000) {
      const now = (askedAt = Date.now());
      readTitles().then((rows) => {
        if (rows) latest = { now, rows };
      });
    }
    return !!latest && latest.now > entrance && !latest.rows.some((x) => x[2] === type);
  }
  // Attacking is only possible in the hero's turn and with an opponent in the scene. Otherwise the tour goes back to the missing step.
  // Without the button that brings the heroes in, the hero of the tour was renamed or no longer exists.
  const withoutHero = () =>
    present(S.hero) ? '' : withText('main button', tr('Bring in the heroes')) ? 'enter' : 'hero';
  const inTurn = () =>
    withoutHero()
      ? withoutHero()
      : !scene().some((x) => x.dataset.role === 'opponent')
      ? 'enemy'
      : !ofTurn()
      ? 'turn'
      : !one('.command', ofTurn())
      ? none('weapon')
        ? 'weapon'
        : 'wield'
      : '';
  // The templates of the system that the tour uses later on.
  const withoutTemplates = () =>
    !!one('nav a[href^="/listing?t="]') && ['weapon', 'monster'].some((t) => !one(`nav a[href="/listing?t=${t}"]`));
  const deleted = () => {
    const b = one('.last [data-undo]:not([data-howmany], [data-redo])');
    return b && one('.last p')?.textContent.includes(tr('Deleted the template')) ? b : null;
  };
  // Athletics mentions Strength too, so the field is looked up by key.
  const rollStrength = () =>
    one('main .rollable[data-roll$="field=strength"], main .rollable[data-roll$="field=forza"]') ||
    rollable('Strength') ||
    rollable('Forza');
  const rollable = (n) => one(`main .rollable[title*="${n}"]`) || withText('main .rollable', n);
  const bonds = () => one(`#l\\:${CSS.escape(S.weapons || tr('weapons'))}`);
  // If the requested sheet already exists, for example because the reader went back, it is used instead of asking for another.
  let watched = 0;
  async function already(type) {
    if (Date.now() - watched < 1500) return;
    watched = Date.now();
    const p = step(),
      rows = (await readTitles()) ?? [],
      name = rows.find((x) => x[2] === type)?.[0];
    if (!name) return;
    const doc = new DOMParser().parseFromString(
      await (await read('/search?q=' + encodeURIComponent(name))).text(),
      'text/html'
    );
    const a = all('a[href^="/sheet?f="]', doc).find((x) => x.textContent === name);
    if (a && S && step() === p && !S.review) {
      S.already = { step: p.id, f: new URL(a.href, location.href).searchParams.get('f') };
      if (newDialog.open) newDialog.close();
    }
  }
  const found = () => (S.already?.step === step().id ? S.already.f : '');
  const withName = (type) => {
    const e = form('sheet.new')?.elements;
    return !!e && !!e.name.value.trim() && e.type.value === type;
  };
  const note = () => (q('d').startsWith('sheet:') ? q('d').slice(6) : location.pathname === '/sheet' ? q('f') : '');
  const present = (f) => scene().some((x) => one('.name', x)?.textContent.startsWith(nameOf(f)));
  const ofTurn = () =>
    scene().find((x) => x.classList.contains('now') && one('.name', x)?.textContent === nameOf(S.hero));

  // ---------- the bubble ----------
  let stop = 0,
    light = null,
    bubble = null,
    drawn = '',
    busy = false,
    lost = 0,
    last = null;
  function assemble() {
    if (bubble) return;
    light = document.createElement('div');
    light.id = 'tour-light';
    light.hidden = true;
    bubble = document.createElement('div');
    bubble.id = 'tour';
    bubble.setAttribute('role', 'dialog');
    bubble.setAttribute('aria-label', tr('Guided tour'));
    bubble.setAttribute('aria-live', 'polite');
  }
  function dismantle() {
    light?.remove();
    bubble?.remove();
    light = bubble = null;
    drawn = '';
  }
  const el = (name, className, text) => {
    const n = document.createElement(name);
    if (className) n.className = className;
    if (text) n.textContent = text;
    return n;
  };
  const btn = (text, datum, className) => {
    const b = el('button', className, text);
    b.type = 'button';
    b.dataset.tour = datum;
    return b;
  };

  const resolve = (x) => (typeof x === 'function' ? x() : x || '');
  function paint(p, state) {
    const ready = S.review || !!clickTarget(p) || !p.ready || p.ready(),
      signature = [p.id, state, ready, S.review, busy, resolve(p.text), ready ? '' : resolve(p.needs)].join();
    if (signature === drawn) return;
    drawn = signature;
    const n = STEPS.indexOf(p),
      bar = el('div', 'advance'),
      amount = el('i'),
      btns = el('div', 'row');
    amount.style.width = Math.round(((n + 1) / STEPS.length) * 100) + '%';
    bar.append(amount);
    const pieces = [
      el('small', '', tr('Part {} of {}, {}', p.c + 1, CHAPTERS.length, p.chapter)),
      el('h2', '', p.title),
      el('p', '', resolve(p.text)),
    ];
    if (S.review) {
      pieces.push(el('p', 'missing', tr('You have already done this step, so there is no need to repeat it.')));
      btns.append(btn(tr('Next'), 'next', 'strong'));
    } else if (state === 'elsewhere') {
      pieces.push(
        el('p', 'missing', tr('You are on another page now. When you want, I will take you back to where we were.'))
      );
      btns.append(btn(tr('Take me there'), 'take', 'strong'));
    } else if (state === 'world') {
      pieces.push(el('p', 'missing', tr('The tour continues in the world "{}".', S.world)));
      btns.append(btn(tr('Open it'), 'world', 'strong'));
    } else if (state === 'restore') {
      pieces.push(
        el(
          'p',
          'missing',
          tr('You deleted a template that the tour needs, but I can put it back right away as it was.')
        )
      );
      btns.append(btn(tr('Put it back'), 'restore', 'strong'));
    } else if (state === 'without') {
      pieces.push(
        el(
          'p',
          'missing',
          tr(
            'This world is missing the Weapons or the Monsters, which the tour needs. You can put them back with "Go further back" on the Build page, or start again in a new world.'
          )
        )
      );
      btns.append(btn(tr('Start again'), 'restart', 'strong'));
    } else if (p.last) btns.append(btn(tr('Finish the tour'), 'end', 'strong'));
    else {
      const b = btn(n ? tr('Next') : tr("Let's begin"), 'next', 'strong');
      if (!ready) {
        b.disabled = true;
        pieces.push(el('p', 'missing', resolve(p.needs)));
      }
      btns.append(b);
    }
    if (busy) for (const b of btns.children) b.disabled = true;
    btns.append(el('span', 'space'));
    if (n && p.id !== 'open-builder' && state !== 'world') btns.append(btn(tr('Back'), 'back', 'quiet'));
    if (!p.last) btns.append(btn(tr('Leave'), 'leave', 'quiet'));
    const own = bubble.contains(document.activeElement);
    bubble.replaceChildren(...pieces, bar, btns);
    // Keyboard users start again from the bubble, unless they were typing in a field.
    pieces[1].tabIndex = -1;
    if (bubble.isConnected && (own || document.activeElement === document.body))
      pieces[1].focus({ preventScroll: true });
  }

  // The bubble sits next to what it points at, on the side with room. On a phone it sits at the top or bottom, whichever is free.
  function inView(target, narrow, h) {
    target.scrollIntoView({ block: 'center', inline: 'center' });
    if (!narrow) return;
    // On a phone the bubble takes part of the screen, so the useful center is that of what remains.
    const r = target.getBoundingClientRect(),
      free = innerHeight - h - 20,
      offset = r.height > free ? r.top - 10 : r.top + r.height / 2 - free / 2;
    let c = target.parentElement;
    while (
      c &&
      c !== document.body &&
      !(/auto|scroll/.test(getComputedStyle(c).overflowY) && c.scrollHeight > c.clientHeight)
    )
      c = c.parentElement;
    (c && c !== document.body ? c : window).scrollBy({ top: offset, behavior: 'instant' });
  }
  function place(target, newStep) {
    const home = one('dialog[open]') || document.body;
    if (light.parentElement !== home) {
      home.append(light);
      home.append(bubble);
      if (document.activeElement === document.body) one('h2', bubble)?.focus({ preventScroll: true });
    }
    const L = innerWidth,
      A = innerHeight,
      m = 12;
    const put = (x, y) => {
      bubble.style.left = Math.round(Math.max(10, Math.min(x, L - bubble.offsetWidth - 10))) + 'px';
      bubble.style.top = Math.round(Math.max(10, Math.min(y, A - bubble.offsetHeight - 10))) + 'px';
    };
    light.hidden = !target;
    if (!target) {
      put(L - bubble.offsetWidth - 24, A - bubble.offsetHeight - 24);
      return;
    }
    let r = target.getBoundingClientRect();
    const narrow = L <= 720,
      w = bubble.offsetWidth,
      h = bubble.offsetHeight;
    // First bring it into view, then measure again.
    if (newStep && (narrow || r.top < 8 || r.bottom > A - 8)) {
      if (!narrow && r.height > A - 40) target.scrollIntoView({ block: 'start' });
      else inView(target, narrow, h);
      r = target.getBoundingClientRect();
    }
    // Inside a dialog the light never crosses the edge.
    const d = home === document.body ? { left: 0, top: 0, right: L, bottom: A } : home.getBoundingClientRect();
    const x = Math.max(4, d.left, r.left - 6),
      y = Math.max(4, d.top, r.top - 6),
      x2 = Math.min(L - 4, d.right, r.right + 6),
      y2 = Math.min(A - 4, d.bottom, r.bottom + 6);
    if (x2 - x < 8 || y2 - y < 8) light.hidden = true;
    Object.assign(light.style, {
      left: x + 'px',
      top: y + 'px',
      width: Math.max(0, x2 - x) + 'px',
      height: Math.max(0, y2 - y) + 'px',
    });
    if (narrow) {
      put(10, (y + y2) / 2 > A / 2 ? 10 : A - h - 10);
      return;
    }
    const high = Math.min(y, A - h - 10);
    if (L - x2 >= w + m + 10) put(x2 + m, high);
    else if (A - y2 >= h + m + 10) put(x, y2 + m);
    else if (y >= h + m + 10) put(x, y - h - m);
    else if (x >= w + m + 10) put(x - w - m, high);
    else put(L - w - 24, A - h - 24);
  }

  // ---------- moving on ----------
  const step = () => STEPS[S.n];
  function goTo(n) {
    S.n = Math.max(0, Math.min(n, STEPS.length - 1));
    delete S.entered;
    entrance = Date.now();
    remember();
    lost = 0;
    last = null;
    update();
  }
  function advance() {
    if (!S.review) step().after?.();
    S.review = S.review && S.n + 1 < S.maximum;
    if (!S.review) S.maximum = Math.max(S.maximum || 0, S.n + 1);
    goTo(S.n + 1);
  }

  const index = (id) => STEPS.findIndex((x) => x.id === id);
  let waitingTurn = 0;
  function goBack(p, said) {
    // Without the template the builder page shows the list, so the tour starts again from there.
    const n0 = onPage('/builder') && !one('main .tabs') ? 'new' : p.base;
    let n = n0 ? index(n0) : S.n - 1;
    if (n < 0 || n >= S.n) n = Math.max(0, S.n - 1);
    notify(said || tr('What this step needed is no longer there, so we go back to the point where it is created.'));
    S.review = false;
    S.maximum = n;
    goTo(n);
  }
  // A sheet renamed during the tour is still the same one.
  addEventListener('renamed', (e) => {
    if (!S) return;
    for (const k of ['weapon', 'hero', 'monster']) if (S[k] && S[k] === e.detail.base && e.detail.a) S[k] = e.detail.a;
    remember();
  });
  // The same tour can be open in two windows: they move together.
  addEventListener('storage', (e) => {
    if (e.key !== MEMORY) return;
    try {
      S = JSON.parse(e.newValue);
    } catch {
      S = null;
    }
    drawn = '';
    last = null;
    update();
  });

  function update() {
    if (!S || S.still) {
      dismantle();
      return;
    }
    const p = step();
    if (!p) {
      S = null;
      remember();
      dismantle();
      return;
    }
    assemble();
    // The first steps create the world, all the others only count inside it.
    if (p.c > 0 && worldHere() !== S.world) {
      paint(p, 'world');
      place(null);
      return;
    }
    if (onPage('/builder', T()) && !q('s') && fields().length) S.fields = fields();
    let target = null,
      here = true,
      done = false;
    try {
      here = p.here();
      // The starting snapshot is only taken on the right page, otherwise the comparison means nothing.
      if (S.entered !== p.id && !S.review && here) {
        S.entered = p.id;
        p.before?.();
        remember();
      }
      done = !S.review && (!p.before || S.entered === p.id) && !!p.done?.();
    } catch {
      done = false;
    }
    if (done) {
      if (Date.now() >= stop) advance();
      return;
    }
    if (!S.review && p.skip) {
      const n = index(p.skip);
      let already = false;
      try {
        already = !!STEPS[n].done();
      } catch {
        already = false;
      }
      if (already) {
        S.n = n;
        advance();
        return;
      }
    }
    if (!S.review && p.c > 0 && S.n < index('outcome') && withoutTemplates()) {
      paint(p, deleted() ? 'restore' : 'without');
      place(deleted());
      return;
    }
    if (!S.review && here && p.sheet && none(p.sheet)) {
      goBack({ base: p.sheet });
      return;
    }
    const before = !S.review && here && !busy && p.serveNow?.();
    if (!before) waitingTurn = 0;
    else {
      waitingTurn ||= Date.now();
      if (Date.now() - waitingTurn > 1500) {
        waitingTurn = 0;
        goBack(
          { base: before },
          before === 'turn' ? tr("It is somebody else's turn now, so we wait for the hero's turn again.") : ''
        );
        return;
      }
    }
    try {
      target = shown(p.el?.()) || null;
    } catch {
      target = null;
    }
    if (!visible(target)) target = null;
    if (here && !S.review) p.prepare?.();
    // While the page refreshes the button may be missing for a moment.
    const missing = !here || (!target && p.el && !p.last && !p.beginning);
    if (missing) {
      lost ||= Date.now();
      if (!S.review && drawn.startsWith(p.id + ',') && Date.now() - lost < 1200) return;
    } else lost = 0;
    paint(p, missing && !busy ? 'elsewhere' : 'here');
    // On small screens the right column covers the page: if the step sits underneath, it is closed.
    const side = one('#side.opened');
    if (
      target &&
      side &&
      !side.contains(target) &&
      !one('dialog[open]') &&
      getComputedStyle(side).position === 'fixed'
    ) {
      openSide('');
      return;
    }
    const slot = p.id + (target?.id || target?.className || '') + (target?.textContent.length || 0),
      first = !!target && last !== slot;
    if (first) last = slot;
    place(missing ? null : target, first);
  }

  // If the next step is on another page the tour goes there at once, without asking for another click.
  function followStep() {
    const p = S && step();
    if (!p || (p.c > 0 && worldHere() !== S.world)) return;
    try {
      if (!p.here()) openStepPage(p);
    } catch {
      /* the tour takes care of it later */
    }
  }

  async function openStepPage(p) {
    const u = typeof p.go === 'function' ? p.go() : p.go;
    lost = 0;
    // If this is already the right page and what is needed is missing, someone deleted it: the tour goes back to the step that creates it.
    if (S.tried === p.id && location.pathname + location.search === u) {
      delete S.tried;
      goBack(p);
      return;
    }
    S.tried = p.id;
    remember();
    if (location.pathname + location.search === u) location.reload();
    else location.href = u;
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-tour]');
    if (!b) return;
    const p = S && step();
    switch (b.dataset.tour) {
      case 'go':
        if (S && !S.finished) {
          delete S.still;
          remember();
          update();
          if (S.n === 0 && !onPage('/worlds')) location.href = '/worlds';
          return;
        } // otherwise the tour begins
      // falls through
      case 'restart':
        S = { n: 0, maximum: 0 };
        remember();
        drawn = '';
        if (onPage('/worlds')) update();
        else location.href = '/worlds';
        return;
      case 'leave':
        S.still = 1;
        remember();
        dismantle();
        invites();
        notify(tr('The tour stops here. You can pick it up from the Guide whenever you like.'));
        return;
      case 'end':
        S = { n: 0, finished: 1, still: 1 };
        remember();
        dismantle();
        invites();
        return;
      case 'back':
        S.review = true;
        goTo(S.n - 1);
        followStep();
        return;
      case 'take':
        openStepPage(p);
        return;
      case 'restore': {
        const a = deleted();
        if (a) await undo(a);
        drawn = '';
        update();
        return;
      }
      case 'world':
        b.disabled = true;
        {
          const r = await command(new URLSearchParams({ command: 'world.open', world: S.world }));
          if (r === null) b.disabled = false;
          if (r === false) {
            S = { n: 0, maximum: 0 };
            remember();
            location.href = '/worlds';
          }
        }
        return;
      case 'next': {
        // The field being typed in is saved when it loses focus, so this waits until that has happened.
        document.activeElement?.blur?.();
        busy = true;
        update();
        for (let i = 0; i < 40 && one('#side [data-field][data-dirty], main [data-field][data-dirty]'); i++)
          await sleep(100);
        if (!S || step() !== p) {
          busy = false;
          update();
          return;
        }
        // Saving may have found out that the formula is wrong.
        const t = clickTarget(p);
        if (!t && !S.review && p.ready && !p.ready()) {
          busy = false;
          update();
          return;
        }
        if (!t && (S.review || !p.perform || p.done?.())) {
          busy = false;
          advance();
          followStep();
          return;
        }
        // Where a button only has to be clicked, "Next" clicks it. The step then closes by itself, once the page has changed.
        // A flash on the target shows what is about to be clicked.
        light?.classList.add('touch');
        await sleep(280);
        light?.classList.remove('touch');
        stop = Date.now() + 450;
        try {
          if (typeof t === 'function') await t();
          else if (t) press(t);
          else await p.perform();
          await sleep(500);
        } catch (x) {
          console.warn('visit', p.id, x.message);
          notify(tr('I did not manage it this time. Try clicking the highlighted spot.'), true);
        }
        busy = false;
        update();
      }
    }
  });
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && e.target.closest?.('#tour')) e.stopPropagation();
    },
    true
  );

  // The buttons on the worlds page and in the guide say whether there is a tour to resume.
  function invites() {
    const v = one('#tour-go'),
      d = one('#tour-restart');
    if (!v) return;
    const underway = !!S && !S.finished && S.maximum > 0,
      text = underway ? tr('Continue the tour') : S?.finished ? tr('Take the tour again') : tr('Start the tour');
    if (v.textContent !== text) v.textContent = text;
    if (d.hidden === underway) d.hidden = !underway;
  }

  setInterval(() => {
    invites();
    update();
  }, 250);
  for (const x of ['scroll', 'resize'])
    addEventListener(
      x,
      () => {
        if (S && !S.still && bubble) update();
      },
      { capture: true, passive: true }
    );
  invites();
  update();
}
