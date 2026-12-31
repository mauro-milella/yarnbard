"""Every action of the ready-made systems runs on every target, in both languages, and also on a hero built from the ready-made groups of fields.
Usage: PORT=8140 python3 tests/server/actions.py EMPTY_FOLDER"""

import html, os, re, sys
from common import *

M = sys.argv[1]
seen = {'succeeds': 0, 'fails': 0}


GROUPS = ['classic', 'combat', 'skills']
for language, base in (('it', 'presets/it'), ('en', 'presets/en')):
    for system in sorted(os.listdir(base)):
        if not re.match(r'\d-', system) or not os.path.isdir(f'{base}/{system}/world'):
            continue
        W = f'{language} {system[2:]}'

        def command(command, **k):
            return request(
                'POST',
                '/action',
                gm,
                [('command', command)] + [(a.rstrip('_'), b) for a, x in k.items() for b in (x if isinstance(x, list) else [x])],
                world=W,
                language=language,
            )[:2]

        a = command('world.new', name=W, from_='preset:' + system, full='yes')
        check('create ' + W, a[0] == 200, a)
        s = lambda: json.load(open(f'{M}/{W}/system.json'))
        if system.startswith('1'):
            continue
        # whoever can be in a scene gets in, starships included
        for t in s()['types']:
            if t.get('role'):
                for f in os.listdir(f'{M}/{W}/{t["plural"]}') if os.path.isdir(f'{M}/{W}/{t["plural"]}') else []:
                    command('scene.put', who=f[:-3])
        if system.startswith('2'):
            a = command('type.new', name='Group', plural='Groups', role='hero')
            k = s()['types'][-1]['key']
            for g in GROUPS:
                a = command('field.pack', type=k, which=g)
                check(f'{W} group {g}', a[0] == 200, a)
            a = command('sheet.new', type=k, name='Kael', visible='yes', random='yes')
            check(W + ' hero with i groups', a[0] == 200, a)
            command('scene.put', who='Kael')
        table = html.unescape(request('GET', '/', gm, world=W, language=language)[1])
        slots = [(x['id'], x['name']) for x in state(f'{M}/{W}')['scene']]
        check(W + ' in scene', len(slots) > 2, slots)
        trial = set(re.findall(r"data-(?:form|roll)='(command=roll\.action[^']*)'", table))
        check(W + ' actions', len(trial) > 2, len(trial))
        safe = []
        roll = {str(z['id']) for t in s()['types'] for z in t['actions'] if z.get('target_rolls')}
        for m in sorted(trial, key=lambda m: dict(Q.parse_qsl(m))['action'] not in roll):
            d = dict(Q.parse_qsl(m))
            d.pop('command')
            for i, who in reversed(slots):
                for _ in range(4):
                    a = command('roll.action', **d, target=str(i))
                    if a[0] != 200 and re.search(r'costo è|cost is', a[1]):
                        break
                    check(f'{W} {d.get("entry")} su {who}', a[0] == 200, a)
                    if a[0] != 200:
                        break
                    if d['action'] in roll:
                        safe += [
                            x for x in state(f'{M}/{W}')['roll_log'][-3:] if re.search('si difende da|makes a saving throw', x['text'])
                        ]
        if system.startswith('2'):
            check(W + ' the target rolls the saving throw', safe and all(x['who'] in [n for _, n in slots] for x in safe), safe[:2])
        for x in safe:
            n = int(re.search(r'\d+', x['gm_only'])[0])
            succeeded = re.search('ucce(ss|eds)|iuscito', x['text']) is not None
            seen['succeeds' if succeeded else 'fails'] += 1
            check('outcome of the saving throw', (int(x['total']) >= n) == succeeded and (x['tone'] == 'good') == succeeded, x)
check('some saving throws', any(seen.values()), seen)
finish('actions')
