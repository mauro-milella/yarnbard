"""The table: how a ready adventure starts, and what the Game Master shows to the players."""

import struct
import sys
import time
import zlib

sys.path.insert(0, 'tests/server')
from common import *

W = 'T'
F = f'{sys.argv[1]}/{W}'
request('POST', '/action', gm, dict(command='world.new', name=W, from_='preset:3-ready-campaign', full='yes'))


def command(what, t=gm, **k):
    return request('POST', '/action', t, dict(command=what, **k), world=W)[:2]


SECTIONS = ('', 'grid', 'log', 'clocks', 'pictures', 'inventory')


def section(name, t=gm):
    return request('GET', '/?s=' + name, t, world=W)[1]


def page(t=gm):
    """All the sections of the table together."""
    return ''.join(section(name, t) for name in SECTIONS)


def picture(tone):
    """A PNG of one pixel, large enough to be recognised."""
    part = lambda n, d: struct.pack('>I', len(d)) + n + d + struct.pack('>I', zlib.crc32(n + d))
    return (
        b'\x89PNG\r\n\x1a\n'
        + part(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0))
        + part(b'IDAT', zlib.compress(bytes([0, tone, 0, 0])))
        + part(b'IEND', b'')
    )


S = state(F)
anna, bruno, screen = S['players'][0]['token'], S['players'][1]['token'], S['screen_token']
check('the adventure starts calmly', not S['scene'] and not S['clocks'] and not S['round'] and not S['roll_log'], S)
check('no clocks on the page', "class='clocks'" not in page())
check('tools only for the Game Master', 'tool-picture' in page() and 'tool-picture' not in page(anna) + page(screen))

# pictures
code, one = request('POST', '/upload?per=table', gm, picture(10), world=W)[:2]
time.sleep(0.01)  # the name of a picture is the time it arrived
code2, two = request('POST', '/upload?per=table', gm, picture(200), world=W)[:2]
check('uploaded', code == code2 == 200 and one != two, (one, two))
see = lambda f, t: request('GET', '/file/' + f, t, world=W)[0]
check('offered to the Game Master only', one in page() and one not in page(anna))
check('a picture not shown is refused', see(one, anna) == 404)
check('shown', command('show.image', image=one)[0] == 200 and one in page(anna) and one in page(screen))
check('and now it opens', see(one, anna) == 200 and see(two, anna) == 404)
for bad in ('../system.json', 'nothing.png', '', '.hidden.png'):
    check('picture refused ' + bad, command('show.image', image=bad)[0] == 400)
check('the picture is still there', one in page(anna))

# messages
check('a message', command('show.text', title='A letter', text='Come **alone** <script>x</script>')[0] == 200)
p = page(anna)
check('it is read', 'A letter' in p and '<strong>alone</strong>' in p and '<script>x' not in p)
check('the picture is private again', see(one, anna) == 404)
check('an empty message', command('show.text', text='  ')[0] == 400)
check('taken away', command('show.clear')[0] == 200 and 'A letter' not in page(anna))

# grid
command('scene.put', who='Brenna Oakshield')
command('scene.put', who='Silvan Moonsilver')
command('scene.put', who='Raider', howmany=3)
check('closed at first', "id='grid'" not in page(anna))
check('opened', command('board.open')[0] == 200 and "id='grid'" in page(anna) and "id='grid'" in page(screen))
places = lambda: {x['name']: (x['x'], x['y']) for x in state(F)['scene']}
q = places()
check('everybody has a square', len(set(q.values())) == 5 and all(x >= 0 and y >= 0 for x, y in q.values()), q)
ids = {x['name']: x['id'] for x in state(F)['scene']}
check('Anna moves her own', command('board.move', anna, id=ids['Brenna Oakshield'], x=5, y=4)[0] == 200)
check('there it is', places()['Brenna Oakshield'] == (5, 4))
for other in ('Silvan Moonsilver', 'Raider 1'):
    check('but not ' + other, command('board.move', anna, id=ids[other], x=1, y=1)[0] == 400)
check('the screen moves nothing', command('board.move', screen, id=ids['Brenna Oakshield'], x=1, y=1)[0] >= 400)
for k in ('show.image', 'show.text', 'show.clear', 'board.close', 'board.size', 'board.marker', 'board.visible', 'board.image'):
    check('players cannot ' + k, command(k, anna, image=one, text='x', name='x')[0] == 400)
command('board.move', id=ids['Raider 1'], x=999, y=-5)
check('never outside', places()['Raider 1'] == (15, 0), places())
command('board.marker', name='Trapdoor', hidden='on')
command('board.marker', name='Chest')
p = page(anna)
check('a hidden piece is a secret', 'Trapdoor' in page() and 'Trapdoor' not in p and 'Chest' in p)
trap = state(F)['board']['markers'][0]['id']
check('players cannot move pieces', command('board.move', anna, id=trap, x=1, y=1)[0] == 400)
command('board.reveal', id=trap)
check('revealed', 'Trapdoor' in page(anna))
command('board.remove', id=trap)
check('removed', f'piece-{trap}' not in page())
command('board.size', columns=6, rows=5)
q = list(places().values()) + [(m['x'], m['y']) for m in state(F)['board']['markers']]
check('a smaller grid keeps everybody', all(0 <= x < 6 and 0 <= y < 5 for x, y in q) and len(set(q)) == len(q), q)
command('board.image', image=two)
check('the background opens', see(two, anna) == 200 and two in page(anna))
command('board.visible')
check('hidden from the players', "id='grid'" not in page(anna) + page(screen) and "id='grid'" in page() and see(two, anna) == 404)
check('nobody moves on a hidden grid', command('board.move', anna, id=ids['Brenna Oakshield'], x=1, y=1)[0] == 400)
check(
    'undo', request('POST', '/undo?v=' + re.search(r'data-undo=.(\d+)', page())[1], gm, {}, world=W)[0] == 200 and "id='grid'" in page(anna)
)
command('board.close')
check('put away', "id='grid'" not in page() and see(two, anna) == 404)
# sections
command('show.text', title='A letter', text='Come alone')
check('one section at a time', 'battlefield' in section('') and 'battlefield' not in section('grid') + section('log'))
check('the message is in its section', 'Come alone' in section('pictures', anna) and 'Come alone' not in section('', anna))
check('and the others announce it', all('now-showing' in section(x, anna) for x in SECTIONS if x != 'pictures'))
check('the shared screen holds everything', 'Come alone' in section('', screen) and 'battlefield' in section('', screen))
check('a wrong section opens the scene', 'battlefield' in section('nothing'))

# inventories
check('only the Game Master prepares', command('inventory.prepare', anna)[0] == 400 and command('inventory.prepare')[0] == 200)
bags = lambda: state(F)['inventories']
group, annas, brunos = (x['id'] for x in bags()[:3])
things = lambda bag: {x['name']: x['amount'] for x in next(l for l in bags() if l['id'] == bag)['things']}
thing = lambda bag, name: next(x['id'] for l in bags() if l['id'] == bag for x in l['things'] if x['name'] == name)
check('one for the group and one for each player', len(bags()) == 1 + len(S['players']), bags())
check('added by a player', command('inventory.add', anna, id=group, name='Rope <b>', amount=2)[0] == 200)
check('added to her own', command('inventory.add', anna, id=annas, name='Torch')[0] == 200)
check('not to somebody else', command('inventory.add', anna, id=brunos, name='Spy')[0] == 400)
command('inventory.add', bruno, id=group, name='Rope <b>', amount=3)
check('the same thing adds up', things(group) == {'Rope <b>': 5}, things(group))
check('names are escaped', 'Rope &lt;b&gt;' in section('inventory', bruno) and 'Rope <b>' not in section('inventory', bruno))
rope = thing(group, 'Rope <b>')
command('inventory.amount', anna, id=group, thing=rope, delta=-9)
check('never below zero', things(group) == {'Rope <b>': 0}, things(group))
check('no empty names', command('inventory.add', anna, id=group, name='  ')[0] == 400)
command('inventory.add', bruno, id=brunos, name='Stolen ring')
check('the others read it', 'Stolen ring' in section('inventory', anna))
check('only the owner hides it', command('inventory.visible', anna, id=brunos)[0] == 400)
check('hidden by the owner', command('inventory.visible', bruno, id=brunos)[0] == 200)
check('a secret', 'Stolen ring' not in page(anna) + page(screen) and 'Stolen ring' in section('inventory', bruno))
check('not for the Game Master', 'Stolen ring' in section('inventory'))
check('nobody guesses it', 'no longer' in command('inventory.add', anna, id=brunos, name='x')[1])
command('inventory.new', name='Treasure of the mine', hidden='on', owner=0)
loot = bags()[-1]['id']
check('a hidden list of the group', 'Treasure of the mine' not in page(anna) and 'Treasure of the mine' in page())
check('which players cannot touch', command('inventory.delete', anna, id=loot)[0] == 400)
check('players create their own only', command('inventory.new', anna, name='Diary', owner=S['players'][1]['id'])[0] == 200)
check('and it is theirs', bags()[-1]['owner'] == S['players'][0]['id'], bags()[-1])
check('the group list stays', command('inventory.delete', anna, id=group)[0] == 400)
check('renamed', command('inventory.rename', anna, id=annas, value='Bag')[0] == 200 and 'Bag' in section('inventory', bruno))
check('removed', command('inventory.remove', anna, id=annas, thing=thing(annas, 'Torch'))[0] == 200 and not things(annas))
check('deleted', command('inventory.delete', anna, id=annas)[0] == 200 and annas not in [x['id'] for x in bags()])
check('not from the shared screen', command('inventory.add', screen, id=group, name='x')[0] >= 400)
command('player.remove', id=S['players'][1]['id'])
left = next(x for x in bags() if x['id'] == brunos)
check('the list of who leaves', left['owner'] == 0 and not left['visible'] and 'Stolen ring' not in page(anna), left)

finish('table')
