"""One check for each defect found and fixed on the server.
Usage: PORT=8140 python3 tests/server/regressions.py EMPTY_FOLDER"""

import sys, time, pathlib
from common import *

M = pathlib.Path(sys.argv[1])
W = 'P'


def command(name, /, t=gm, **k):
    return request('POST', '/action', t, dict(command=name, **{a.rstrip('_'): b for a, b in k.items()}), world=W)[:2]


def system():
    return json.load(open(M / W / 'system.json'))


def session():
    return state(M / W)


def version():
    return re.search(r'data-undo=.(\d+)', request('GET', '/', gm, world=W)[1]).group(1)


def undo(q='', ver=None):
    return request('POST', f'/undo?v={ver or version()}{q}', gm, {}, world=W)[:2]


def page(u, t=gm):
    return request('GET', u, t, world=W)[1]


def sheet(f, t=gm):
    return page('/sheet?f=' + Q.quote(f), t)


def base(t, f):
    return re.search(r'data-base=.(\d+)', request('GET', '/sheet?f=' + Q.quote(f) + '&write=1', t, world=W)[1]).group(1)


def note(t, f, x, b=None):
    return request('POST', '/note', t, dict(f=f, text=x, base=b or base(t, f)), world=W)[:2]


def read_file(f):
    return (M / W / f).read_text()


def write(f, x):
    p = M / W / f
    p.parent.mkdir(exist_ok=True)
    p.write_text(x)


def roll(f):
    x = command('roll.free', formula=f)
    if x[0] != 200:
        return x
    z = session()['roll_log'][-1]
    return z['total'], [d['values'] for d in z['dice']]


check('world', command('world.new', name=W, from_='preset:1-blank', full='no')[0] == 200)
check('type', command('type.new', name='Hero', plural='Heroes', role='hero')[0] == 200)


def field(g, n, **p):
    a = command('field.new', type='hero', kind=g, name=n, section='Sheet')
    k = system()['types'][-1]['fields'][-1]['key']
    for x, y in p.items():
        a = command('field.field', type='hero', field=k, prop=x, value=y)
        check(f'{n} {x}', a[0] == 200, a)
    return k


field('text', 'Motto', highlight='yes')
field('area', 'History')
field('listing', 'Languages')
field('number', 'Strength')
field('resource', 'Life', formula='10', highlight='yes')
field('roll', 'Hit')
field('bonds', 'Backpack')
field('bond', 'Weapon')
field('number', 'Occult', secret='yes')
field('formula', 'Total', formula='10 + occult', highlight='yes')
command('player.new', name='Anna')
g = session()['players']
check('player', len(g) == 1, g)
anna = g[0]['token'] if g else ''
check('sheets', all(command('sheet.new', type='hero', name=n, visible='yes')[0] == 200 for n in ('Brenna', 'Axe', 'Black')))
B = 'Heroes/Brenna.md'
# secrets and comments
for i, x in enumerate(
    ['- > [!segreto] SPY', '1. > [!segreto] SPY', '- entry\n\t> [!segreto] SPY', '* > [!segreto|Bruno] SPY', '> [!segreto] SPY']
):
    check('note', note(gm, B, x)[0] == 200)
    check(f'secret {i}', 'SPY' not in sheet(B, anna) and 'SPY' in sheet(B), x)
    check('excerpt', 'SPY' not in page('/listing?t=hero', anna))
note(gm, B, '- > [!segreto] SPY')
command('sheet.confide', f=B, n='0', who='Anna')
check('confide in a list', 'SPY' in sheet(B, anna), read_file(B))
command('sheet.reveal', f=B, n='0')
check('reveal in a list', '[!info]' in read_file(B), read_file(B))
command('sheet.field', f=B, field='motto', value='Brave %%SPY%%')
command('scene.put', who='Brenna')
x = page('/', anna)
check('comment at the table', 'SPY' not in x and 'Brave' in x)
# secret fields inside computations
command('sheet.field', f=B, field='occult', value='3')
check('same result for everyone', all('13' in re.sub('<[^>]*>', ' ', z) for z in (sheet(B), sheet(B, anna), page('/', anna))))
check('secret field is hidden', 'Occult' not in sheet(B, anna))
# a player does not erase what they cannot see
A = session()['players'][0]['sheet']
if not A:
    command('player.field', id=session()['players'][0]['id'], prop='sheet', value=B)
    A = session()['players'][0]['sheet']
if A:
    a = command('sheet.field', f=A, field='motto', value='Io %%gm%%')
    command('sheet.field', f=A, field='languages', value='fighter\n%%demon%%')
    a = command('sheet.field', t=anna, f=A, field='motto', value='New')
    b = command('sheet.field', t=anna, f=A, field='languages', value='ranger')
    check(
        'hidden text stays',
        '%%gm%%' in read_file(A) and '%%demon%%' in read_file(A) and 'New' in read_file(A) and 'ranger' in read_file(A),
        (a, b, read_file(A)),
    )
    check('no %% from players', command('sheet.field', t=anna, f=A, field='story', value='al 100%% safe')[0] == 400)
else:
    check("Anna's sheet", False, session()['players'])
# undoing
F = 'Heroes/Black.md'
note(gm, F, 'One')
write(F, read_file(F) + '\nFROM OUTSIDE')
note(gm, F, 'One\nFROM OUTSIDE\nTwo')
a = undo()
check('undoes only their own', 'FROM OUTSIDE' in read_file(F) and 'Two' not in read_file(F), (a, read_file(F)))
note(gm, F, 'Alfa')
note(gm, F, 'Alfa Beta')
undo()
check('close saves are joined', 'Alfa' not in read_file(F), read_file(F))
ver = version()
s = system()
s['descr'] = 'a hand'
(M / W / 'system.json').write_text(json.dumps(s))
a = undo(ver=ver)
check('does not undo a change they cannot see', a[0] == 409 and system()['descr'] == 'a hand', a)
command('clock.new', name='Time', parts='4')
command('sheet.name', f=A, value='Renamed')
NoRedirect = 'Heroes/Renamed.md'
write(NoRedirect, read_file(NoRedirect) + '\noutside')
a = undo()
b = undo('&skip=1')
c = undo() if 'data-undo' in page('/') and 'Undo questa' in page('/') else None
check(
    'after a jump the sheet is still theirs',
    a[0] == 409 and b[0] == 200 and session()['players'][0]['sheet'] == NoRedirect,
    (a, b, c, session()['players']),
)
command('sheet.name', f=NoRedirect, value='Brenna')
# writing cut in half
write('Blocked/x.md', '[[Brenna]]')
os.chmod(M / W / 'Blocked', 0o555)
a = command('sheet.name', f=B, value='Other')
os.chmod(M / W / 'Blocked', 0o755)
check(
    'a failed write changes nothing',
    a[0] == 400 and (M / W / B).exists() and not (M / W / 'Heroes/Other.md').exists() and '[[Brenna]]' in read_file('Blocked/x.md'),
    a,
)
# formulas
for i in range(20):
    field('formula', f'Step{i}', formula='1' if i == 0 else f'max(0, min(99, (step{i - 1} + 1)))')
check('long chain', roll('1')[0] == '1' and re.search(r'>20<', sheet(B)) is not None)
field('formula', 'Tour', formula='tour + 1')
check('real recursion', 'refers to itself' in sheet(B))
command('sheet.field', f=B, field='hit', value='min(' + ','.join(['hit'] * 32) + ')')
t0 = time.time()
a = command('roll.field', f=B, field='hit')
check('formula that calls itself', a[0] == 400 and time.time() - t0 < 1, (a, time.time() - t0))
t0 = time.time()
a = roll('+'.join(['200d6'] * 330))
check('limit on dice', a[0] == 400 and time.time() - t0 < 1, a)
for f, x in [
    ('if(1 = 0, 10 / 0, 7)', '7'),
    ('if(1 = 1, 3, 1 / 0)', '3'),
    ('if(0, if(1, 1/0, 2), if(1, 8, 9))', '8'),
    ('2 * if(1, 2, 3) + 1', '5'),
    ('(' * 40 + '5' + ')' * 40, '5'),
]:
    a = roll(f)
    check(f, a[0] == x, a)
a = roll('if(1 = 1, 1d4, 1d100)')
check('only the right branch rolls', len(a[1]) == 1, a)
for f in ['if(1, 2)', 'if(1, 2, 3, 4)', 'if(1, 2, dunno)', 'if(1, 2, 3', '(' * 900 + '5' + ')' * 900]:
    a = roll(f)
    check('error ' + f[:20], a[0] == 400, a)
a = command('function.new', text='bonus(value) = floor(value / 2)')
check('parameter named value', roll('bonus(10)')[0] == '5', a)
check('impossible parameter', command('function.new', text='f(e) = e + 1')[0] == 400)
# files written by Obsidian
write('Notes/Empty.md', '')
check('empty note', note(gm, 'Notes/Empty.md', 'Hello')[0] == 200 and 'Hello' in read_file('Notes/Empty.md'))
undo()
check('undo on an empty note', (M / W / 'Notes/Empty.md').exists())
write('Heroes/Block.md', '---\ntype: hero\nhistory: |-\n  Before row\n  Second row\nmotto: >\n  one\n  two\nstrength: 4\n---\nx')
x = sheet('Heroes/Block.md')
check('indented text', 'Before row' in x and 'Second row' in x and 'one two' in x and '|-' not in x)
write('Heroes/Axe.md', '---\ntype: hero\nstrength: 4\n---\n')
write('Heroes/Block.md', '---\ntype: hero\nweapon: "[[Heroes/Axe]]"\nbackpack: ["[[Axe|la mine]]"]\n---\n')
field('formula', 'Strong', formula='weapon.strength + 90')
check('link with its folder', '>94<' in sheet('Heroes/Block.md'))
command('sheet.detach', f='Heroes/Block.md', field='backpack', value='Axe')
check('unlink with a label', 'la mine' not in read_file('Heroes/Block.md'), read_file('Heroes/Block.md'))
write('Places/River.md', 'a')
write('Other/River.md', 'b')
write('Other/c.md', '[[Places/River]] [[Other/River|x]] [[Places/River#s]]')
a = command('sheet.name', f='Places/River.md', value='Rio')
check(
    'sheets with the same name',
    read_file('Other/c.md').strip() == '[[Places/Rio]] [[Other/River|x]] [[Places/Rio#s]]',
    (a, read_file('Other/c.md')),
)
# numbers
write('Heroes/Block.md', '---\ntype: hero\nlife: 7.5\n---\n')
command('sheet.delta', f='Heroes/Block.md', field='life', amount='1', toward='minus')
check(
    'decimals', 'life: "6.5"' in read_file('Heroes/Block.md') or 'life: 6.5' in read_file('Heroes/Block.md'), read_file('Heroes/Block.md')
)
check('name made of symbols only', command('type.new', name='???', plural='???')[0] == 400)
s = system()
s['last_id'] = 9223372036854775807
(M / W / 'system.json').write_text(json.dumps(s))
a = command('action.new', type='hero', name='Hit')
check('absurd number', a[0] == 200 and request('GET', '/', gm, world=W)[0] == 200, a)
# ---------- second round
import os

field('resource', 'Vigor', formula='20')
field('number', 'Occult2')
s = system()
T = [t for t in s['types'] if t['key'] == 'hero'][0]
for c in T['fields']:
    if c['key'] == 'occult2':
        c['secret'] = True
(M / W / 'system.json').write_text(json.dumps(s))
field('formula', 'Total2', formula='10 + occult2')
field('roll', 'Hit2')
field('area', 'Diary2')
field('text', 'Motto2')
B = 'Heroes/Trial two.md'


def two(x, body=''):
    write(B, f'---\ntype: hero\nauthor: Anna\n{x}\n---\n{body}')


def command_as_player(name, /, t=anna, **k):
    return command(name, t, f=B, **k)


two('strength: 3')
command_as_player('sheet.field', field='hit2', value='-' * 1900 + 'hit2')
a = command_as_player('roll.field', field='hit2')
check('symbols in a row', a[0] == 400, a)
command_as_player('sheet.field', field='hit2', value='-' * 8400 + '1')
a = command_as_player('roll.field', field='hit2')
check('very long formula', a[0] == 400, a)
check('minus minus', roll('--5')[0] == '5' and roll('-+-+-3')[0] == '-3')
two('occult2: 77\nmotto2: hello\ndiary2: "mine\\n\\n> [!segreto] SPY\\n\\nfine %%NOTE%%"', 'text\n\n> [!segreto] BODYSPY\n\ntail')
a = command_as_player('sheet.copy')
f = 'Heroes/Trial two copy.md'
x = read_file(f)
check(
    'copy without secrets',
    a[0] == 200
    and not any(k in x for k in ('77', 'SPY', 'NOTE'))
    and 'hello' in x
    and 'tail' in x
    and x.count('---') == 2
    and 'type: "hero"' in x,
    x,
)
two('occult2: 77')
command_as_player('sheet.field', field='hit2', value='1 + total2')
a = command_as_player('roll.field', field='hit2')
check('roll with a secret computation', a[0] == 200, a)
command_as_player('sheet.field', field='hit2', value='1 + occult2')
a = command_as_player('roll.field', field='hit2')
check('secret field mentioned', a[0] == 400 and 'I do not know' in a[1], a)
a = command_as_player('roll.free', formula='occult2')
check('secret field by hand', a[0] == 400, a)
two('diary2: "Beginning\\n\\n> [!segreto] INFIELD"', '> [!segreto] INBODY\n\nhello')
command('sheet.confide', f=B, n='0', who='Anna')
check('confide the right one', '[!segreto|Anna] INBODY' in read_file(B) and '[!segreto] INFIELD' in read_file(B), read_file(B))
command('sheet.reveal', f=B, n='0')
x = read_file(B)
check('reveal the right one', '> [!info] Revealed\n> INBODY' in x and '[!segreto] INFIELD"' in x, x)
two('visible: true', '> [!segreto] one\n%%jotting%%\n> SPY2\n\nhello')
x = sheet(B, anna)
check('comment inside a secret', 'SPY2' not in x and 'hello' in x)
note(anna, B, 'hello world')
x = read_file(B)
check('the comment stays in the secret', '> [!segreto] one\n%%jotting%%\n> SPY2' in x and 'hello world' in x, x)
before = x
note(anna, B, 'hello world.')
check('rewriting does not duplicate', read_file(B).count('SPY2') == 1 and read_file(B).count('%%') == 2, read_file(B))
two('', '- [ ] > [!segreto] Task\n\nvedi')
command('sheet.confide', f=B, n='0', who='Anna')
check('confide in the checkbox', '- [ ] > [!segreto|Anna] Task' in read_file(B) and 'Task' in sheet(B, anna), read_file(B))
command('sheet.confide', f=B, n='0', who='Anna')
check('and goes back', '- [ ] > [!segreto] Task' in read_file(B), read_file(B))
two('', 'one\n\n> [!segreto|Anna] MINE\n\ntwo %%opened')
note(anna, B, 'one changed\n\ntwo')
check('comment left open', 'MINE' in sheet(B, anna) and '%%opened%%' in read_file(B), read_file(B))
(M / W / '.yarnbard').chmod(0o500)
dbs = [q for q in (M / W / '.yarnbard').iterdir()]
[q.chmod(0o400) for q in dbs]
a = command('type.new', name='Ghost', plural='Ghosts')
[q.chmod(0o600) for q in dbs]
(M / W / '.yarnbard').chmod(0o700)
check(
    'refused command leaves no trace',
    a[0] == 400 and 'Ghost' not in (M / W / 'system.json').read_text() and 'Ghost' not in page('/builder'),
    a,
)
(M / W / 'Heroes/Latin.md').write_bytes('Café'.encode('latin-1'))
a = command('sheet.field', f='Heroes/Latin.md', field='strength', value='2')
check('a file that is not UTF-8 is named', a[0] == 400 and 'Latin.md' in a[1], a)
(M / W / 'Heroes/Latin.md').unlink()
two('vigor: 7,5')
command('sheet.delta', f=B, field='vigor', amount='1', toward='minus')
check('resource with a comma', '6.5' in read_file(B), read_file(B))
two('vigor: much')
a = command('sheet.delta', f=B, field='vigor', amount='1', toward='minus')
check('unreadable resource', a[0] == 400 and 'vigor: much' in read_file(B), a)
write('Heroes/Blade.md', '---\ntype: hero\n---\n')
write('Other/tab.md', '| [[Blade\\|la mine]] | [[Blade]] |')
check('link in a table', '%5C' not in sheet('Other/tab.md'))
command('sheet.name', f='Heroes/Blade.md', value='Dark')
check('rename in a table', read_file('Other/tab.md').strip() == '| [[Dark\\|la mine]] | [[Dark]] |', read_file('Other/tab.md'))
two('strength : 3')
command('sheet.field', f=B, field='strength', value='9')
check('space before the colon', read_file(B).count('strength') == 1 and '9' in read_file(B), read_file(B))
two('"strength": 3')
command('sheet.field', f=B, field='strength', value='9')
check('key in quotes', read_file(B).count('strength') == 1, read_file(B))
write(B, '\ufeff---\ntype: hero\nstrength: 3\n---\nx')
command('sheet.field', f=B, field='strength', value='9')
check('mark at the start of the file', read_file(B).count('---') == 2 and 'strength: 9' in read_file(B), read_file(B))
two('motto2: "one\n  two"\nstrength: 4')
x = sheet(B)
check('quotes over two lines', 'one two' in x and '&quot;one' not in x)
write('Monsters/x.md', 'x')
long = 'L' * 245 + '.md'
write('Heroes/' + long, '---\ntype: hero\n---\n')
a = command('sheet.remove', f='Heroes/' + long)
check('very long name in the trash', a[0] == 200, a)
# adversarial review: nothing hidden reaches a player
write('Weapons/Sword secret.md', '---\ntype: weapon\ndamage: 77\n---\n')
command('type.new', name='Weapon2', plural='Weapons', role='')
tA = system()['types'][-1]['key']
command('field.new', type=tA, kind='number', name='Damage', section='Sheet')
write('Weapons/Sword secret.md', f'---\ntype: {tA}\ndamage: 77\n---\n')


def field2(g, n, **p):
    command('field.new', type='hero', kind=g, name=n, section='Sheet')
    k = [t for t in system()['types'] if t['key'] == 'hero'][0]['fields'][-1]['key']
    for x, y in p.items():
        a = command('field.field', type='hero', field=k, prop=x, value=y)
        check(f'{n} {x}', a[0] == 200, a)
    return k


field2('formula', 'Blow', formula='weapon.damage + 1000')
command('sheet.new', type='hero', name='Stealthy', visible='yes')
FU = 'Heroes/Stealthy.md'
command('sheet.author', f=FU, value='Anna')
head = '---\nweapon: "[[Sword secret]]"\noccul​t: 99\nimage: x.png\n---\nhello'.replace('\u200b', '')
check('note with fake properties', note(anna, FU, head)[0] == 200)
a = command('sheet.copy', anna, f=FU)
copy = Q.unquote(a[1].split('f=')[-1])
x = read_file(copy) if a[0] == 200 else ''
check(
    'the copy invents no properties',
    a[0] == 200 and x.split('---')[1].count('weapon') == 0 and 'occult' not in x.split('---')[1] and '1077' not in sheet(copy, anna),
    (a, x),
)
a = command('sheet.new', anna, type='hero', name='Bom', text='\ufeff' + head)
check(
    'invisible mark at creation',
    a[0] == 200 and 'weapon' not in read_file('Heroes/Bom.md').split('---')[1] and '1077' not in sheet('Heroes/Bom.md', anna),
    (a, read_file('Heroes/Bom.md') if a[0] == 200 else ''),
)
write('Heroes/Bare.md', 'only text')
command('sheet.author', f='Heroes/Bare.md', value='Anna')
write('Heroes/Bare2.md', 'only text')
a = note(gm, 'Heroes/Bare2.md', head)
check('note without properties', a[0] == 200 and '1077' not in sheet('Heroes/Bare2.md'), (a, read_file('Heroes/Bare2.md')))
field2('resource', 'Shield', formula='50', highlight='yes')
cT = field2('roll', 'Thrust', highlight='yes')
write(
    FU,
    f'---\ntype: hero\nvisible: true\nauthor: Anna\nshield: "10 %%in reality 40%%"\n{cT}: "1d6 %%the dragon%%"\nbackpack: "%%[[Sword secret]]%%"\n---\n',
)
command('scene.put', f=FU, name='Stealthy')
x = page('/', anna) + sheet(FU, anna)
check('comments in short fields', 'dragon' not in x and 'reality' not in x and 'Sword secret' not in x)
a = command('roll.field', anna, f=FU, field=cT)
check('roll with a comment', a[0] == 200, a)
a = command('sheet.delta', anna, f=FU, field='shield', toward='minus', amount='1')
check('resource with a comment', a[0] == 200 and '9 %%in reality 40%%' in read_file(FU), (a, read_file(FU)))
command('action.new', type='hero', name='Forbidden')
z = [t for t in system()['types'] if t['key'] == 'hero'][0]['actions'][-1]
g_ = lambda p, y: command('action.field', type='hero', id=z['id'], prop=p, value=y)
for p_, y in (('roll', '1d20'), ('when', '1 = 2')):
    g_(p_, y)
z = [t for t in system()['types'] if t['key'] == 'hero'][0]['actions'][-1]
a = command('roll.action', anna, f=FU, action=z['id'])
check('action not available', z.get('when') == '1 = 2' and a[0] == 400, (z, a))
g_('when', '')
g_('cost', '5000')
g_('cost_of', 'occult')
z = [t for t in system()['types'] if t['key'] == 'hero'][0]['actions'][-1]
a = command('roll.action', anna, f=FU, action=z['id'])
check('cost from a secret field', a[0] == 400 and 'Occult' not in a[1] and '5000' not in a[1] and 'pay' in a[1], (z, a))
# two sheets with the same name
write('Weapons/Scythe.md', f'---\ntype: {tA}\nvisible: true\ndamage: 3\n---\n')
write('Secret/Scythe.md', f'---\ntype: {tA}\ndamage: 666\n---\n')
a = command('sheet.field', anna, f=FU, field='weapon', value='Weapons/Scythe')
check(
    'sheets with the same name',
    a[0] == 200 and '[[Weapons/Scythe]]' in read_file(FU) and '1003' in sheet(FU, anna) and '1666' not in sheet(FU, anna),
    (a, read_file(FU)),
)
# language marks in the files, absurd values, messages of the formulas
write('Heroes/Signs.md', '---\ntype: hero\n---\n' + '⸢⸱' * 10000 + 'x' + '⸣' * 10000)
sheet('Heroes/Signs.md')
write('Heroes/Troll ⸢⸱.md', 'x')
check('nested marks', request('GET', '/', gm, world=W)[0] == 200 and '⸱' not in page('/'))
write('Heroes/Signs.md', '---\ntype: hero\n---\nBefore ⸢one⸱two⸣ after')
a = note(gm, 'Heroes/Signs.md', 'new')
check('no false conflict', a[0] == 200, a)
check('name alone', 'must be followed by a dot' in command('roll.free', formula='target + 1')[1])
check('name as written', '"floor"' in command('roll.free', formula='floor()')[1], command('roll.free', formula='floor()'))
(M / W).rename(M / 'P9')
a = command('clock.new', name='X', sections='4')
check('folder moved', a[0] == 409 and not (M / W).exists(), a)
(M / 'P9').rename(M / W)
check('folder moved back', command('clock.new', name='X', sections='4')[0] == 200)
# ready-made groups continue in the language of the ones already there
command('type.new', name='Mixed', plural='Mixed', role='')
tM = system()['types'][-1]['key']
command('field.pack', type=tM, which='classic')
command('field.pack', type=tM, which='combat')
a = request('POST', '/action', gm, dict(command='field.pack', type=tM, which='skills'), world=W, language='it')
k = [c['key'] for c in system()['types'][-1]['fields']]
check('groups in one language only', a[0] == 200 and 'forza' not in k and 'livello' not in k and len(k) > 20, (a[:2], k))
check('secrets at creation', command('sheet.new', anna, type='hero', name='Clever', text='a %%b')[0] == 400)
check('branch without a target', roll('if(1, 5, target.strength)')[0] == '5')
check('zero dice kept', roll('4d6t0')[0] == '0')
check('server still running', request('GET', '/', gm, world=W)[0] == 200)
finish('regressions')
