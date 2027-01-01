"""The whole life of a world: creating it, building templates, writing sheets, playing a scene, and what players may never see.
Usage: PORT=8140 python3 tests/server/worlds.py EMPTY_FOLDER"""

import sys, concurrent.futures as F, time, pathlib

sys.path.insert(0, 'tests/server')
from common import *

M = pathlib.Path(sys.argv[1])


def command(t=gm, world='D', h=True, **k):
    return request('POST', '/action', t, {a.replace('__', '.'): b for a, b in k.items()}, h=h, world=world)


NoRedirect = {'D': '3-ready-campaign', 'R': '2-blank-5e'}
for n, p in NoRedirect.items():
    for full, suf in (('yes', ''), ('no', ' empty')):
        x = command(command='world.new', name=n + suf, from_='preset:' + p, full=full)
        check('new ' + n + suf, x[0] == 200, x[:2])
start_fight('D', M / 'D')
check('blank', command(command='world.new', name='B', from_='preset:1-blank', full='no')[0] == 200)
check('duplicate', command(command='world.new', name='B', from_='preset:1-blank', full='no')[0] != 200)
check(
    'copy rules',
    command(command='world.new', name='D2', from_='world:D', full='no')[0] == 200
    and json.load(open(M / 'D2/system.json'))['types'][0]['name'] == 'Character',
)
for n in ('../outside', 'a/b', '.x'):
    x = command(command='world.new', name=n, from_='preset:1-blank', full='no')
    check('bad name ' + n, not (M.parent / 'outside').exists() and not (M / 'a').exists() and not (M / '.x').exists(), x[:2])


def ann(w):
    m = re.search(r'data-undo=.(\d+)', request('GET', '/builder', gm, world=w)[1])
    return request('POST', '/undo?v=' + m.group(1), gm, {}, world=w) if m else (0, 'missing button')


# the blank system with a session has nothing to copy, but it must still be created
check('blank with a session', command(command='world.new', name='B2', from_='preset:1-blank', full='yes')[0] == 200)
check('no half-made folders', not list(M.glob('.new*')))


# classic groups: from a blank system to a complete character, and a deleted template comes back with Undo
def character(u):
    return request('GET', u, gm, world='B2')[1]


command(world='B2', command='type.new', name='Adventurer', plural='Adventurers', role='hero')
S = lambda: json.load(open(M / 'B2/system.json'))
tp = lambda: next((t for t in S()['types'] if t['key'] == 'adventurer'), None)
check('skills group', command(world='B2', command='field.pack', type='adventurer', which='skills')[0] == 200)
k = [c['key'] for c in tp()['fields']]
check(
    'complete fields without duplicates',
    len(k) == len(set(k)) == 36 and {'strength', 'level', 'hit_points', 'armor_class', 'save_charisma', 'perception'} <= set(k),
    len(k),
)
check('mod function added', [f['name'] for f in S()['functions']].count('mod') == 1)
check('initiative', tp()['initiative'] == '1d20 + mod(dexterity)')
check(
    'group already present',
    command(world='B2', command='field.pack', type='adventurer', which='classic')[0] == 400 and len(tp()['fields']) == 36,
)
check('hero', command(world='B2', command='sheet.new', type='adventurer', name='Kael')[0] == 200)
h = character('/builder')
check('delete on the tile', 'command=type.remove&amp;type=adventurer' in h or 'command=type.remove&type=adventurer' in h)
check(
    'template deleted',
    command(world='B2', command='type.remove', type='adventurer')[0] == 200 and tp() is None and any(M.glob('B2/**/Kael.md')),
)
# every page of every world
for w in [n + s for n in NoRedirect for s in ('', ' empty')] + ['B']:
    S = json.load(open(M / w / 'system.json'))
    us = (
        ['/', '/builder', '/generator', '/create', '/worlds', '/guide', '/options', '/world']
        + [f'/listing?t={t["key"]}' for t in S['types']]
        + [f'/builder?t={t["key"]}{s}' for t in S['types'] for s in ('', '&s=actions', '&s=look')]
        + [f'/builder?t={t["key"]}&d=field:{c["key"]}' for t in S['types'] for c in t['fields']]
        + [f'/sheet?f={Q.quote(str(f.relative_to(M / w)))}{s}' for f in (M / w).rglob('*.md') for s in ('', '&write=1')]
    )
    for u in us:
        x = request('GET', u, gm, world=w)
        check(w + ' ' + u, x[0] == 200 and 'class="broken"' not in x[1] and "class='broken'" not in x[1], x[0])
# what must not get through
st = state(M / 'D')
A, Bt = st['players'][0]['token'], st['players'][1]['token']
sch = st['screen_token']
SEG = [
    'He asked [[Grukk]] to lock him in',
    'He works for the [[House',
    'She sold the mine',
    'A quiet night for the whole village',
    'Every night Pip goes down',
    'pot of soup up to the raiders',
    'still knows the words that were carved',
    'Your grandmother call'.replace('Your', 'your'),
    'ring with the crest',
]
_note = ''.join(f.read_text() for f in (M / 'D').rglob('*.*') if f.suffix in ('.md', '.json'))
_db = (M / 'D/.yarnbard/session.db').read_bytes().decode('utf8', 'ignore')
check('the secrets searched for exist', all(x in _note or x in _db for x in SEG), [x for x in SEG if x not in _note and x not in _db])
latest = [f'/sheet?f={Q.quote(str(f.relative_to(M / "D")))}{s}' for f in (M / 'D').rglob('*.md') for s in ('', '&write=1')]
det = [f'/?d=sheet:{Q.quote(str(f.relative_to(M / "D")))}' for f in (M / 'D').rglob('*.md')]
for t, who in ((A, 'Anna'), (Bt, 'Bruno'), (sch, 'screen'), ('', 'nobody')):
    for u in (
        [
            '/',
            '/builder',
            '/generator',
            '/options',
            '/world',
            '/create',
            '/worlds',
            '/guide',
            '/listing?t=monster',
            '/listing?t=npc',
            '/listing?t=item',
            '/export',
            '/titles',
            '/search?q=grukk',
            '/search?q=notary',
            '/search?q=dreams',
            '/listing?t=place&q=lock',
        ]
        + latest
        + det
    ):
        x = request('GET', u, t, world='D')
        tr = [
            s
            for s in SEG
            + ([] if who == 'Anna' else ['asking you not to go looking'])
            + ([] if who == 'Bruno' else ['filling up on their own'])
            if s in x[1] and s not in Q.unquote(u)
        ]
        check(f'{who} {u}', not tr and x[0] != 500, (x[0], tr))
        y = request('GET', '/view?p=' + Q.quote(u) + '&h=', t, world='D')
        check(f'{who} view {u}', not [s for s in SEG if s in y[1]], y[0])
check('Anna reads her own', 'asking you not to go looking' in request('GET', '/sheet?f=Characters/Brenna%20Oakshield.md', A, world='D')[1])
for k in (
    dict(command='type.new', name='X'),
    dict(command='system.field', prop='name', value='X'),
    dict(command='scene.next'),
    dict(command='field.pack', type='character', which='backpack'),
    dict(command='type.remove', type='note'),
    dict(command='player.new', name='X'),
    dict(command='world.new', name='Z', from_='preset:1-blank'),
    dict(command='draw', name='Treasure'),
    dict(command='sheet.field', f='Characters/Silvan Moonsilver.md', field='strength', value='30'),
    dict(command='sheet.field', f='Monsters/Raider.md', field='strength', value='30'),
    dict(command='sheet.remove', f='Characters/Brenna Oakshield.md'),
):
    for t in (A, sch, ''):
        x = command(t, **k)
        check('forbidden ' + str(k), x[0] >= 400, x[:2])
check('without the header', command(h=False, command='scene.next')[0] == 403)
check('undo as a player', request('POST', '/undo?v=-1', A, {}, world='D')[0] == 403)
for u in (
    '/file/../../system.json',
    '/file/.yarnbard/session.db',
    '/file/system.json',
    '/static/../package.blood',
    '/sheet?f=../../../etc/passwd',
    '/file/%2e%2e/%2e%2e/etc/passwd',
):
    x = request('GET', u, A, world='D')
    check('path ' + u, 'root:' not in x[1] and 'SQLite' not in x[1] and '"types"' not in x[1], x[0])
# building from scratch
system = lambda: json.load(open(M / 'B/system.json'))


def b(**k):
    x = command(world='B', **k)
    check(str(k)[:90], x[0] == 200, x[:2])
    return x


b(command='type.new', name='Dragon', plural='Dragons', role='opponent')
t = system()['types'][-1]['key']
for n, g in (('Fire', 'number'), ('Scales', 'resource'), ('Power', 'formula')):
    b(command='field.new', type=t, name=n, kind=g)
b(command='field.field', type=t, field='fire', prop='roll', value='(fire)d6')
b(command='field.field', type=t, field='scales', prop='formula', value='fire * 4')
b(command='field.field', type=t, field='power', prop='formula', value='fire + scales_max')
b(command='sheet.new', type=t, name='Vermilion')
b(command='sheet.field', f='Dragons/Vermilion.md', field='fire', value='5')
h = request('GET', '/sheet?f=Dragons/Vermilion.md', gm, world='B')[1]
check('computation 25', '25' in h and '20/20' in h)
b(command='scene.put', who='Vermilion', howmany='3')
check('three copies', len(state(M / 'B')['scene']) == 3)
b(command='field.field', type=t, field='fire', prop='name', value='Flame')
print('  after the new name:', [(c['key'], c.get('formula')) for c in system()['types'][-1]['fields']])
h = request('GET', '/sheet?f=Dragons/Vermilion.md', gm, world='B')[1]
check('formulas after the rename', '20/20' in h)
b(command='field.move', type=t, field='power', before='fire')
check('moved', system()['types'][-1]['fields'][0]['key'] == 'power')
before = (M / 'B/system.json').read_text()
b(command='field.remove', type=t, field='power')
check('undo field', ann('B')[0] == 200 and json.loads(before) == system())
x = command(world='B', command='roll.free', formula='2d6 +')
check('wrong formula', x[0] == 400 or x[0] == 409 or x[0] == 422, x[:2])
for f in ('9999999d6', '(' * 3000 + '1' + ')' * 3000, '1/0', '1d0', '9' * 400):
    x = command(world='B', command='roll.free', formula=f)
    check('strange formula ' + f[:12], x[0] < 500, x[:2])
# names and links, trash
b2 = lambda **k: check(str(k)[:90], (x := command(**k))[0] == 200, x[:2])
b2(command='sheet.name', f='Places/Greenhill.md', value='Hill High')
txt = ''.join(f.read_text() for f in (M / 'D').rglob('*.md'))
check('links follow the name', '[[Hill High]]' in txt and '[[Greenhill]]' not in txt)
check('undo the name', ann('D')[0] == 200 and (M / 'D/Places/Greenhill.md').exists() and not (M / 'D/Places/Hill High.md').exists())
b2(command='sheet.remove', f='Monsters/Quarry hulk.md')
check('trashed', not (M / 'D/Monsters/Quarry hulk.md').exists())
check('undo the trash', ann('D')[0] == 200 and (M / 'D/Monsters/Quarry hulk.md').exists())
# an attack changes the health of the right copy
S = json.load(open(M / 'D/system.json'))
at = next(a for a in S['types'][0]['actions'] if a['name'] == 'Attack')
br = next(p for p in st['scene'] if p['name'].startswith('Brenna'))
g2 = next(p for p in st['scene'] if p['name'] == 'Raider 2')
for _ in range(12):
    x = command(A, command='roll.action', slot=br['id'], action=at['id'], entry='Battleaxe', target=g2['id'])
    check('attack', x[0] == 200, x[:2])
q = state(M / 'D')['scene']
hp = {p['name']: {a['name']: a['value'] for a in p.get('values') or []}.get('hit_points') for p in q}
check('only Raider 2', hp['Raider 2'] is not None and int(hp['Raider 2']) < 7 and hp['Raider 1'] == '3' and hp['Raider 3'] is None, hp)
check('Raider untouched', 'hit_points:' not in (M / 'D/Monsters/Raider.md').read_text())
# ---- what went wrong once
read = lambda f, w='D': (M / w / f).read_text()


def note(t, f, text, base, world='D'):
    return request('POST', '/note', t, dict(f=f, text=text, base=base), world=world)


def base(t, f, world='D'):
    return re.search(r'data-base=.(\d+)', request('GET', '/sheet?f=' + Q.quote(f) + '&write=1', t, world=world)[1]).group(1)


# formulas with typographic marks: they are read or refused, and the server stays up
for f, good in (('2d6 × 2', 1), ('2d6 − 1', 1), ('2d6 €', 0), ('€', 0), ('1d6 🎲', 0), ('0,5 + 1', 0)):
    x = command(command='roll.free', formula=f)
    check('formula ' + f, (x[0] == 200) == bool(good) and x[0] != 500, x[:2])
b(command='field.field', type=t, field='power', prop='formula', value='fire € 2')
check('broken formula saved', request('GET', '/sheet?f=Dragons/Vermilion.md', gm, world='B')[0] == 200)
ann('B')
# a player cannot read hidden sheets through formulas
SIL = 'Characters/Silvan Moonsilver.md'
BRE = 'Characters/Brenna Oakshield.md'
b2(command='sheet.field', f=SIL, field='past', value='[[Grukk]]')
x = command(Bt, command='roll.free', formula='background.armor_class', f=SIL)
check('no hidden sheets', x[0] == 400 and '17' not in x[1], x[:2])
x = command(Bt, command='roll.free', formula='very secret', f=SIL)
check('no secret names', x[0] == 400 and '"secret"' not in x[1], x[:2])
x = command(Bt, command='sheet.new', type='png', name='The Notary')
check('the hidden name is not told', x[0] == 400 and 'Notary' not in x[1], x[:2])
check('change on a secret field', command(Bt, command='sheet.delta', f=SIL, field='secret', toward='plus', amount='1')[0] == 400)
# a player writes where the Game Master has a secret
x = note(A, BRE, 'Text of Anna.', base(A, BRE))
tx = read(BRE)
check('Anna writes and the secret stays', x[0] == 200 and 'Text of Anna.' in tx and 'asking you not to go looking' in tx, x[:2])
x = note(A, BRE, 'Text of Anna, two.', x[1])
check('and writes again', x[0] == 200 and read(BRE).count('asking you not to go looking') == 1 and 'two.' in read(BRE), x[:2])
check('no secrets from players', note(A, BRE, '> [!segreto]\n> me', x[1])[0] == 403)
check('conflict in the note', note(gm, BRE, 'other', '123')[0] == 409)
# the text of the notes can be undone and repeated
check('undo the note', (x := ann('D'))[0] == 200 and 'Brenna' in x[1] and 'Text of Anna' not in read(BRE), x[:2])


def vers(w='D'):
    return re.search(r'data-undo=.(\d+)', request('GET', '/', gm, world=w)[1]).group(1)


check('repeat the note', request('POST', '/undo?redo=1&v=' + vers(), gm, {}, world='D')[0] == 200 and 'two.' in read(BRE))
ann('D')
# two ways of changing the same long text
TL = 'traits_and_bonds'
was = re.search(TL + r': "(.*)"', read(BRE)).group(1)
check('long text', command(command='sheet.field', f=BRE, field=TL, value='Of master.', was=was)[0] == 200)
x = command(A, command='sheet.field', f=BRE, field=TL, value='Of Anna.', was=was)
check('conflict in the long text', x[0] == 409 and x[1] == 'Of master.' and x[2].get('X-Conflict') == '1', x[:2])
check('long text, second time', command(A, command='sheet.field', f=BRE, field=TL, value='Of Anna.', was='Of master.')[0] == 200)
# change made in Obsidian: undo stops, and that entry can be skipped
(M / 'D' / BRE).write_text(read(BRE) + '\nFrom Obsidian.')
x = ann('D')
check('undo stopped', x[0] == 409 and x[2].get('X-Skip') == '1', x[:2])
x = request('POST', '/undo?skip=1&v=' + vers(), gm, {}, world='D')
check('skip', x[0] == 200 and 'From Obsidian.' in read(BRE), x[:2])


# two worlds in two browser tabs
def using(w, cookie, **k):
    q = U.Request(
        BASE + '/action',
        data=Q.urlencode({a.replace('__', '.'): c for a, c in k.items()}).encode(),
        headers={'Cookie': f'yarnbard={gm}; world={cookie}', 'X-Yarnbard': '1', 'X-World': Q.quote(w)},
        method='POST',
    )
    try:
        return opener.open(q).status
    except U.HTTPError as e:
        return e.code


check(
    'the world of the page counts',
    using('B', 'D', command='system.field', prop='descr', value='World B') == 200
    and system()['descr'] == 'World B'
    and json.load(open(M / 'D/system.json'))['descr'] != 'World B',
)
check('closed world', using('Missing', 'D', command='system.field', prop='descr', value='X') == 409)
# system.json changed by hand
k = system()
k['descr'] = 'A hand'
(M / 'B/system.json').write_text(json.dumps(k, ensure_ascii=False))
b(command='system.field', prop='name', value='New B')
check('manual edits stay', system()['descr'] == 'A hand' and system()['name'] == 'New B')
good = (M / 'B/system.json').read_text()
(M / 'B/system.json').write_text('{ broken')
check(
    'a broken file is not overwritten',
    command(world='B', command='system.field', prop='name', value='Z')[0] == 400 and (M / 'B/system.json').read_text() == '{ broken',
)
(M / 'B/system.json').write_text(good)
# names: plural and links with the folder
b(command='type.field', type=t, prop='plural', value='Dragons ancient')
check('sheets are not lost', f'type: "{t}"' in (M / 'B/Dragons/Vermilion.md').read_text())
(M / 'D/Notes/Vie.md').write_text('[[Places/Greenhill]] e [[Greenhill |il town]]')
b2(command='sheet.name', f='Places/Greenhill.md', value='Hill High')
check('links with the folder', read('Notes/Vie.md') == '[[Places/Hill High]] e [[Hill High|il town]]', read('Notes/Vie.md'))
ann('D')
# scene: order, names, turn, conditions, who is down
sc = lambda: state(M / 'D')
b2(command='scene.end')
b2(command='scene.put', who='Raider', howmany='3')
b2(command='scene.initiative')
q = sc()
check('in order', [p['init_score'] for p in q['scene']] == sorted((p['init_score'] for p in q['scene']), reverse=True))
now = q['scene'][q['turn']]['id']
b2(command='scene.put', who='Quarry hulk', howmany='4')
q = sc()
check(
    'new ones are sorted and the turn stays',
    [p['init_score'] for p in q['scene']] == sorted((p['init_score'] for p in q['scene']), reverse=True)
    and q['scene'][q['turn']]['id'] == now,
)
g1 = next(p for p in q['scene'] if p['name'] == 'Raider 1')
b2(command='scene.remove', id=g1['id'])
b2(command='scene.put', who='Raider')
nn = [p['name'] for p in sc()['scene']]
check('different names', len(set(nn)) == len(nn), nn)
q = sc()
og = next(p for p in q['scene'] if p['name'] == 'Quarry hulk 1')
b2(command='scene.touch', id=og['id'])
b2(command='sheet.remove', f='Monsters/Raider.md')
q = sc()
check('the turn stays with whoever has it', q['scene'][q['turn']]['id'] == og['id'])
ann('D')
b2(command='scene.state', id=og['id'], name='Poisoned', round='1')
check('condition visible to everyone', 'Poisoned' in request('GET', '/', A, world='D')[1])
q = sc()
i = q['turn']
n = len(q['scene'])
after = q['scene'][(i + 1) % n]
b2(command='sheet.delta', slot=after['id'], field='hit_points', toward='minus', amount='999')
check('down, and everyone sees it', 'Down' in request('GET', '/', Bt, world='D')[1])
b2(command='scene.next')
q = sc()
check('whoever is down is skipped', q['scene'][q['turn']]['id'] == q['scene'][(i + 2) % n]['id'], q['turn'])
for _ in range(n):
    command(command='scene.next')
check('the condition ends', not any(p.get('conditions') for p in sc()['scene']))
b2(command='scene.end')
# spells: slots per level, hits to split, half damage
D_ = json.load(open(M / 'D/system.json'))
Z = {a['name']: a['id'] for a in D_['types'][0]['actions']}
b2(command='sheet.new', type='spell', name='Copper ray')
[
    b2(command='sheet.field', f='Spells/Copper ray.md', field=c, value=w)
    for c, w in (('level', '2'), ('how_it_hits', 'Always hits'), ('dice', '2d6'))
]
b2(command='sheet.attach', f=SIL, field='spells', value='Copper ray')
b2(command='scene.put', who='Quarry hulk', howmany='3')
b2(command='scene.put', who='Silvan Moonsilver')
q = sc()
me = next(p for p in q['scene'] if 'Silvan' in p['name'])
og = [p for p in q['scene'] if 'Quarry hulk' in p['name']]
x = command(command='roll.action', slot=me['id'], action=Z['Cast without a roll'], entry='Copper ray', target=og[0]['id'])
check('cannot cast without a second level slot', x[0] == 400 and 'Second' in x[1], x[:2])
b2(command='sheet.field', f=SIL, field='second_level_slots_per_day', value='2')
b2(command='roll.action', slot=me['id'], action=Z['Cast without a roll'], entry='Copper ray', target=og[0]['id'])
check('uses the right slot', 'second_level_slots: 1' in read(SIL).replace('"', ''))
b2(command='sheet.field', f=SIL, field='first_level_slots_per_day', value='9')
b2(command='sheet.delta', f=SIL, field='first_level_slots', toward='plus', amount='9')


def pf(k):
    return int({a['name']: a['value'] for a in next(p for p in sc()['scene'] if p['id'] == k)['values']}.get('hit_points', 58))


def three():
    pr = [pf(o['id']) for o in og]
    x = request(
        'POST',
        '/action',
        gm,
        [('command', 'roll.action'), ('slot', me['id']), ('action', Z['Cast without a roll']), ('entry', 'Needle swarm')]
        + [('target', o['id']) for o in og],
        world='D',
    )
    check('three needles', x[0] == 200, x[:2])
    return [a - pf(o['id']) for a, o in zip(pr, og)]


d = [c for _ in range(4) for c in three()]
check('one needle each', all(2 <= c <= 5 for c in d), d)
already = max(z['id'] for z in sc()['roll_log'])
for _ in range(4):
    x = request(
        'POST',
        '/action',
        gm,
        [('command', 'roll.action'), ('slot', me['id']), ('action', Z['Cast with a saving throw']), ('entry', 'Furnace breath')]
        + [('target', o['id']) for o in og],
        world='D',
    )
check('half damage on a save', any('instead of' in z['text'] for z in sc()['roll_log'] if z['id'] > already), x[:2])
b2(command='scene.end')
# filling in does not erase
before = read(BRE)
b2(command='sheet.random', f=BRE)
after = read(BRE)
check('full fields stay', all(z in after for z in before.split('---')[1].strip().split('\n')), after[:300])
# invitations: the Game Master does not lose their access by mistake
x = request('GET', '/enter?t=' + A, gm)
check('notice to the Game Master', x[0] == 200 and 'private window' in x[1] and not x[2].get('Set-Cookie'), x[0])
check('the invitation works', request('GET', '/enter?t=' + A)[0] == 303)
# images of hidden sheets
import base64

png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
q_ = U.Request(
    BASE + '/upload?per=sheet&id=' + Q.quote('Monsters/Quarry hulk.md'),
    data=png,
    headers={'Cookie': f'yarnbard={gm}; world=D', 'X-Yarnbard': '1'},
    method='POST',
)
im = opener.open(q_).read().decode()
check('image', request('GET', '/file/' + im, gm, world='D')[0] == 200)
check('hidden image', request('GET', '/file/' + im, A, world='D')[0] == 404)
# the old path with forms is gone, and the guided tour is sent only to the Game Master
check('old commands', command(command='step.templates')[0] == 400 and command(command='world.tutorial')[0] == 400)
check(
    'tour only for the GM',
    'tour.js' in request('GET', '/', gm, world='D')[1]
    and 'tour.js' not in request('GET', '/', A, world='D')[1]
    and 'data-tour' not in request('GET', '/guide', A, world='D')[1],
)
# together
with F.ThreadPoolExecutor(12) as e:
    rr = list(e.map(lambda i: command(command='clock.new', name=f'o{i}', sections='4')[0], range(24)))
check('24 at once', rr == [200] * 24 and sum(o['name'].startswith('o') for o in state(M / 'D')['clocks']) == 24, rr)


def ms(f, n=20):
    t = time.time()
    [f() for _ in range(n)]
    return round((time.time() - t) * 1000 / n, 1)


print(
    '  ms: table',
    ms(lambda: request('GET', '/', gm, world='D')),
    'template',
    ms(lambda: request('GET', '/builder?t=character', gm, world='D')),
    'roll',
    ms(lambda: command(command='roll.free', formula='1d20')),
)

finish('worlds')
