"""Creates the worlds D, D2 and D3 and writes the invitations where the browser checks read them.
Usage: PORT=8140 python3 tests/server/seed.py FOLDER"""

import sys

sys.path.insert(0, 'tests/server')
from common import *

for w in ('D', 'D2', 'D3'):
    request('POST', '/action', gm, dict(command='world.new', name=w, from_='preset:3-ready-campaign', full='yes'))
    start_fight(w, sys.argv[1] + '/' + w)
S = state(sys.argv[1] + '/D3')
a3 = S['players'][0]['token']
S = state(sys.argv[1] + '/D')
json.dump(
    dict(gm=gm, a=S['players'][0]['token'], a3=a3, b=S['players'][1]['token'], s=S['screen_token']), open(TMP + f'/tok-{PORT}.json', 'w')
)
