"""The random generator: combinations, invented words, sheets of the world, secrets, imported files, and no names from published manuals.
Usage: PORT=8140 python3 tests/server/generator.py EMPTY_FOLDER"""

import sys

sys.path.insert(0, 'tests/server')
from common import *

M = sys.argv[1]
W = 'Gen'


def command(**k):
    return request('POST', '/action', gm, k, world=W)


def gen(f, n=20):
    x = request('GET', '/generate?' + Q.urlencode(dict(f=f, n=n)), gm, world=W)
    return x[1].split('\n') if x[0] == 200 and x[1] else []


request('POST', '/action', gm, dict(command='world.new', name=W, from_='preset:3-ready-campaign', full='yes'))
check('new', command(command='set.new', name='Colors', rows='red\ngreen\nblue')[0] == 200)
command(command='set.new', name='Beasts', rows='élan\ndragon\n5x wolf')
command(command='set.new', name='Empty', rows='')
x = gen('Il {^Beasts} {Colors}')
check('combines', x and all(re.fullmatch(r'Il (Élan|Dragon|Wolf) (red|green|blue)', y) for y in x), x)
# Nine combinations exist, but a rare one may not come up.
check('no duplicates', len(set(x)) == len(x) and 7 <= len(x) <= 9, x)
x = gen('{Beasts}{ Colors |}!')
check('an entry or nothing', any(y in ('wolf!', 'dragon!') for y in x) and any('red' in y or 'blue' in y for y in x), x)
x = gen('{hero=Colors} e {hero}')
check('remembers', x and all(y.split(' e ')[0] == y.split(' e ')[1] for y in x), x)
x = gen('{!hero=Colors}{hero}')
check('remembers silently', sorted(x) == sorted(['red', 'green', 'blue']), x)
x = gen('{~Names}')
names = next(t['lines'] for t in json.load(open(f'{M}/{W}/system.json'))['tables'] if t['name'] == 'Names')
check('invents', len(x) > 8 and not set(x) & set(names) and all(2 < len(y) < 17 and y[0].isupper() for y in x), x)
x = gen('{Places}')
check('sheets of the world', 'Greenhill' in x, x)
x = gen('{Non-player characters}')
check('the Game Master sees everything', 'The Notary' in x, x)
command(command='set.new', name='Who', rows='{Non-player characters}')
for _ in range(25):
    command(command='draw', name='Who', opened='1')
g = state(f'{M}/{W}')
t = json.dumps(g, ensure_ascii=False)
check('players never get a hidden name', 'Aldina' in t and '"Grukk"' not in t)
x = gen('{1d6} {if(1 >= 2, 5, 7)} {dunno}')
check('dice and formulas', x and all(re.fullmatch(r'[1-6] 7 \{dunno\}', y) for y in x), x)
check('empty sets break nothing', gen('{Empty}') is not None and gen('{~Empty}') == [], '')
command(command='set.new', name='Tour', rows='{Tour} {Tour} {Tour} {Tour}')
check(
    'a set that calls itself stops',
    request('GET', '/generate?f=%7BTour%7D&n=30', gm, world=W)[0] == 200 and all(len(y) < 2100 for y in gen('{Tour}')),
)
for f in (
    '{',
    '}',
    '{}',
    '{|}',
    '{^}',
    '{~}',
    '{!}',
    '{=}',
    '{a=}',
    '{=a}',
    '{{Colors}}',
    '{^^~Colors}',
    '{~~Colors}',
    'è{^è|ù}ù',
    '{' * 900,
    '{^' * 400 + 'x' + '}',
):
    check('survives ' + f[:12], request('GET', '/generate?' + Q.urlencode(dict(f=f, n=3)), gm, world=W)[0] == 200)
for n in ('a{b', 'a|b', 'a=b', '^a', '~a'):
    check('bad name ' + n, command(command='set.new', name=n, rows='x')[0] == 400)
check(
    'import',
    command(command='set.import', rows='## origin\n{!h=name}{h} e {h}\n## name\nAda\nIda')[0] == 200
    and set(gen('{origin}')) == {'Ada e Ada', 'Ida e Ida'},
    gen('{origin}'),
)
check('importing twice says so', command(command='set.import', rows='## origin\nx')[0] == 400)
check('keep', command(command='set.keep', text='Rooster Red')[0] == 200 and gen('{Set aside}') == ['Rooster Red'])
check('show', command(command='generate.show', text='Inn Trial')[0] == 200 and 'Inn Trial' in json.dumps(state(f'{M}/{W}')))
request('POST', '/action', gm, dict(command='player.new', name='Zoe'), world=W)
a = state(f'{M}/{W}')['players'][-1]['token']
check(
    'players cannot generate',
    request('GET', '/generate?f=%7BPlaces%7D', a, world=W)[0] == 403
    and all(
        request('POST', '/action', a, k, world=W)[0] == 400
        for k in (dict(command='generate.show', text='x'), dict(command='set.keep', text='x'), dict(command='set.import', rows='## z\nx'))
    ),
)
# Nothing that comes from the manuals in the ready-made systems and in the texts of the app.
import glob, os

NO = re.compile(
    r'dungeons|d&d|goblin|hobbit|halfling|tiefling|warlock|stregone|dragonborn|dragonide|beholder|mind flayer|magic missile|dardo incantato|fire ?ball|palla di fuoco|mani brucianti|burning hands|fiamma sacra|sacred flame|scimitar|scimitarra|barbaro|barbarian|paladin|umanoid|humanoid|non mort[oi]\b|undead|trucchett|cantrip',
    re.I,
)
for f in (
    glob.glob('presets/**/*', recursive=True)
    + glob.glob('*.md')
    + glob.glob('locales/**/*', recursive=True)
    + glob.glob('static/*.js')
    + glob.glob('src/*.blood')
):
    if os.path.isfile(f):
        z = NO.findall(open(f).read())
        check('names from manuals in ' + f, not z, z)
check(
    'attribution',
    all(
        'This work includes material taken from the System Reference Document 5.1' in json.load(open(f))['credits']
        and json.load(open(f))['credits'].count('Wizards') == 1
        for f in glob.glob('presets/*/[23]-*/system.json', recursive=True)
    ),
)

finish('generator')
