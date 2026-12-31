"""The choice of the world when the app starts. Run it with "before", restart the server, then run it with "after"."""

import sys

sys.path.insert(0, 'tests/server')
from common import *


def new(n):
    return request('POST', '/action', gm, dict(command='world.new', name=n, from_='preset:3-ready-campaign', full='yes'))


def open(p, w='B', t=gm):
    return request('GET', p, t, world=w)


if sys.argv[1] == 'before':
    x = open('/', '')
    check('without worlds the app offers to create one', x[0] == 303 and x[2].get('Location') == '/worlds', x[:2])
    h = open('/worlds', '')[1]
    check('no world to resume', 'Which world' not in h and 'world.new' in h)
    check('the tour is offered', 'data-tour' in h and 'data-tour' in open('/guide', '')[1])
    for n in 'ABC':
        check('new ' + n, new(n)[0] == 200)
    check('after creating it the game starts', open('/')[0] == 200)
else:
    g = state(os.environ['WORLDS'] + '/B')['players'][0]['token']
    x = open('/enter?t=' + gm)
    check('the link leads to the choice', x[0] == 303 and x[2].get('Location') == '/worlds', x[:2])
    x = open('/')
    check('the home page too', x[0] == 303 and x[2].get('Location') == '/worlds', x[:2])
    check('the player goes straight in', open('/', t=g)[0] == 200)
    check('and so does their link', request('GET', '/enter?t=' + g)[2].get('Location') == '/')
    h = open('/worlds')[1]
    p = [h.find('world.open&amp;world=' + n) if '&amp;world=' in h else h.find('world.open&world=' + n) for n in 'BAC']
    check('the last one used comes first', -1 not in p and p == sorted(p) and h.count('Continue from here') == 1, p)
    check('a world can also be created', 'world.new' in h and 'Which world do you want to open?' in h)
    check('no menu of a world', '+ Create' not in h)
    check('missing world', 'Continue from here' not in open('/worlds', 'Zeta')[1])
    check('guide without a world', open('/guide')[0] == 200)
    check('the page stays up to date', open('/view?p=/worlds')[0] == 200)
    check('choice', request('POST', '/action', gm, dict(command='world.open', world='C'), world='B')[0] == 200)
    x = open('/', 'C')
    check('then the game starts', x[0] == 200 and 'In the scene' in x[1], x[0])
    check(
        'the worlds page has no world menu',
        'My worlds' in open('/worlds', 'C')[1]
        and "class='top-bar'" in open('/worlds', 'C')[1]
        and '+ Create' not in open('/worlds', 'C')[1],
    )
if sys.argv[1] != 'before':
    import os, pathlib

    W = pathlib.Path(os.environ['WORLDS'])
    el = lambda w, p, t=gm, where='C': request('POST', '/action', t, dict(command='world.delete', world=w, word=p), world=where)
    for p in ('', 'A', 'elimin'):
        check('word ' + p, el('A', p)[0] == 400 and (W / 'A').is_dir())
    check('players cannot delete', el('A', 'delete', g)[0] == 400 and (W / 'A').is_dir())
    for w in ('../' + W.name, '.yarnbard', '', 'Zeta'):
        check('world ' + w, el(w, 'delete')[0] == 400 and (W / '.yarnbard').is_dir())
    check('delete another world', el('A', ' Delete ')[0] == 200 and not (W / 'A').exists())
    c = list((W / '.trash').iterdir())
    check('it is in the trash', len(c) == 1 and c[0].name.endswith(' A') and (c[0] / 'system.json').is_file(), c)
    check('the game goes on', open('/', 'C')[0] == 200 and 'world=A' not in open('/worlds', 'C')[1])
    check('player B is still inside', open('/', t=g)[0] == 200)
    check('delete the open one', el('C', 'delete')[0] == 200)
    x = open('/', 'C')
    check('back to the choice', x[0] == 303, x[:2])
    check('outside', open('/worlds', 'C')[1].count('data-delete=') == 1)
    check('delete the last one', el('B', 'delete', where='')[0] == 200)
    check('the player stays outside', 'You need an invitation' in open('/', t=g)[1])
    h = open('/worlds', '')[1]
    check('creation is still there', 'world.new' in h and 'data-delete=' not in h)
    check('created again with the same name', new('B')[0] == 200 and open('/')[0] == 200)

finish('startup')
