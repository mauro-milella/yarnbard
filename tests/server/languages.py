"""Checks both languages: every text has its translation, no page mixes them, and what is written to disk follows the language of the Game Master.
Usage: PORT=8140 python3 tests/server/languages.py FOLDER_OF_THE_WORLDS"""

import glob, html, http.cookiejar, json, os, re, sys, urllib.error, urllib.parse, urllib.request

P = os.environ.get('PORT', '8140')
T = os.environ.get('T', '/tmp/yarnbard-tests')
U = f'http://127.0.0.1:{P}'
M = sys.argv[1]
passed = failed = 0


def check(name, good, note=''):
    global passed, failed
    if good:
        passed += 1
    else:
        failed += 1
        print('FAIL', name, str(note)[:300])


class Person:
    """A browser with its own cookies. An empty language leaves the choice to the server."""

    def __init__(self, invite, language='en'):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.language = language
        self.world = ''
        self.get(invite)

    def ask(self, path, data=None):
        headers = {'X-World': urllib.parse.quote(self.world)} if self.world else {}
        if data is not None:
            headers['X-Yarnbard'] = '1'
            data = urllib.parse.urlencode(data).encode()
        request = urllib.request.Request(U + path, data, headers)
        if self.language:
            self.jar.set_cookie(
                http.cookiejar.Cookie(
                    0, 'language', self.language, None, False, '127.0.0.1', True, False, '/', True, False, None, False, None, None, {}
                )
            )
        try:
            x = self.opener.open(request, timeout=20)
            return x.status, x.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

    def get(self, path):
        return self.ask(path)[1]

    def post(self, **k):
        return self.ask('/action', {a.rstrip('_'): x for a, x in k.items()})  # `from` is a Python word

    def cookies(self):
        return {c.name: c.value for c in self.jar}


# ---------- every text has its translation
texts = json.load(open('locales/it/texts.json'))


def keys(s):
    return {
        k.replace('\\"', '"').replace('&#39;', "'").replace('&#10;', '\n').replace('&quot;', '"') for k in re.findall('⸢([^⸢⸣⸱]*)[⸣⸱]', s)
    }


used = set()
for f in glob.glob('src/*.blood'):
    if not f.endswith(('_tests.blood', 'language.blood')):
        s = '\n'.join(r for r in open(f).read().split('\n') if not r.lstrip().startswith('//'))
        used |= keys(s) | set(re.findall(r'c\.say\("([^"$]*)"\)', s))
used -= {'', '.', '$x', '$c', '$t'}
missing = [k for k in used if k not in texts and k[:1].upper() + k[1:] not in texts and k[:1].lower() + k[1:] not in texts]
source = ''.join(open(f).read() for f in glob.glob('src/*.blood')).replace('&#10;', '\\n')
unused = [k for k in texts if k not in source and k.replace('\n', '\\n').replace('"', '\\"') not in source]
check('every translation is still used', not unused, unused)
check('every text of the pages is translated', not missing, missing)
colors = re.findall(r'"(\w+)"', re.search(r'COLORS.*= \[(.*)\]', open('src/commands.blood').read())[1])
check('the colors are translated', len(colors) == 5 and all(x in texts for x in colors), colors)
wrong = [k for k, x in texts.items() if k.count('{}') != len(re.findall(r'\{\d?\}', x))]
check('the placeholders are the same', not wrong, wrong)
browser = json.loads(re.search(r'window\.ITALIAN = (\{.*\});', open('locales/it/browser.js').read(), re.S)[1])
wanted = {
    re.sub(r'\\(.)', r'\1', x[1])
    for f in ('app', 'tour')
    for x in re.findall(r"""\btr\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1""", open(f'static/{f}.js').read())
}
scripts = ''.join(open(f'static/{f}.js').read() for f in ('app', 'tour')).replace("\\'", "'")
unused = [k for k in browser if k.replace('\n', '\\n') not in scripts]
check('every translation of the browser is still used', not unused, unused)
check('every text of the browser is translated', len(wanted) > 180 and not wanted - set(browser), wanted - set(browser))


# ---------- the ready-made systems have the same structure in the two languages
def shape(system):
    s = json.load(open(system + '/system.json'))
    types = [
        (
            t['key'],
            t.get('role'),
            t.get('icon'),
            [(f['kind'], bool(f.get('secret')), len(f.get('choices', []))) for f in t['fields']],
            len(t.get('actions', [])),
        )
        for t in s['types']
    ]
    return types, len(s.get('functions', [])), len(s.get('tables', [])), len(glob.glob(system + '/world/*/*.md'))


for system in sorted(os.listdir('presets/en')):
    en, it = shape('presets/en/' + system), shape('presets/it/' + system)
    check(f'{system} is the same in both languages', en == it, [(a, b) for a, b in zip(en[0], it[0]) if a != b][:1] or (en[1:], it[1:]))

# ---------- the pages
ITALIAN = re.compile(
    r"(?<![\w'\"\[/])(verde|rosso|ocra|viola|o|il|la|lo|le|gli|di|del|della|dei|delle|che|una|uno|con|sono|è|questa|questo|scheda|schede|mondo|campo|campi|modello|puoi|nella|nel|alla|tiro|valore|voce|bersaglio|chi|più|così|perché|quando|scrivi|aggiungi|segreto|perde|scena)(?![\w'])",
    re.I,
)
ENGLISH = re.compile(
    r"(?<![\w'\"\[/])(green|red|purple|the|of|and|with|your|you|is|are|this|these|that|sheet|sheets|world|field|fields|template|roll|value|target|who|when|write|add|secret|loses|scene|from|they)(?![\w'])",
    re.I,
)
MIXED = {'en': ITALIAN, 'it': ENGLISH}
SRD = re.compile(
    r'This work includes material taken from the System Reference Document.*?/legalcode\.?|English|Italiano|Yarnbard|system\.json|\.trash|Creative Commons Attribution 4\.0 International License',
    re.S,
)


def visible(p):
    p = re.sub(r'<(script|style|code|pre)\b.*?</\1>', ' ', p, flags=re.S)
    attributes = ' '.join(re.findall(r"(?:title|aria-label|placeholder|data-ask|data-yes)='([^']*)'", p))
    return html.unescape(re.sub(r'<[^>]*>', ' ', p) + ' ' + attributes)


def page(who, path, p, language):
    check(f'{language} {who} {path} shows no marks', not re.search('[⸢⸣⸱]', p), re.search('.{40}[⸢⸣⸱].{40}', p, re.S))
    t = SRD.sub('', visible(p)).replace('-campaign world', '').replace('5e world', '').replace('blank world', '')
    m = MIXED[language].search(t)
    check(f'{language} {who} {path} is in one language', not m, m and (m[0], ' '.join(t[max(0, m.start() - 160) : m.end() + 60].split())))
    if 'formula-result broken' in p:
        check(f'{language} {who} {path} formulas', False, re.findall(r"formula-result broken'>([^<]*)", p))


q = urllib.parse.quote
invite = re.findall(r'(/enter\?t=\w+)', open(f'{T}/start-{P}.log').read())[0]
gm = Person(invite)


def invitations():
    return list(dict.fromkeys(html.unescape(x) for x in re.findall(r'/enter\?t=\w+(?:&(?:amp;)?l=\w+)?', gm.get('/world'))))


for language, suffix in (('en', ' world'), ('it', ' mondo')):
    gm.language = language
    gm.world = ''
    p = gm.get('/worlds')
    page('gm', '/worlds', p, language)
    check(f'{language} the page says its language', f"<html lang='{language}'" in p and ('/static/it.js' in p) == (language == 'it'))
    for system in sorted(os.listdir('presets/' + language)):
        w = system[2:] + suffix
        r = gm.post(command='world.new', name=w, from_='preset:' + system, full='yes')
        check(f'{language} create {system}', r[0] == 200, r)
        gm.world = w
        d = f'{M}/{w}'
        s = json.load(open(d + '/system.json'))
        paths = ['/', '/guide', '/options', '/world', '/builder', '/generator', '/create', '/listing', '/listing?t=', '/search?q=a']
        for t in s['types']:
            k = t['key']
            paths += [f'/listing?t={k}', f'/create?type={k}'] + [f'/builder?t={k}&s={x}' for x in ('', 'actions', 'look')]
            paths += [f'/builder?t={k}&d=field:{c["key"]}' for c in t['fields']] + [
                f'/builder?t={k}&s=actions&d=action:{a["id"]}' for a in t.get('actions', [])
            ]
        sheets = [os.path.relpath(f, d) for f in glob.glob(d + '/*/*.md')]
        paths += ['/sheet?f=' + q(f) for f in sheets]
        for u in paths:
            page('gm', f'{w} {u}', gm.get(u), language)
        if not sheets:
            continue
        links = invitations()
        check(
            f'{language} the invitations carry the language', links and all(('l=it' in x) == (language == 'it') for x in links), links[:2]
        )
        player = Person(links[0], language='')
        player.world = w
        for u in ['/', '/guide', '/options', '/generator', '/create', '/listing'] + ['/sheet?f=' + q(f) for f in sheets]:
            page('player', f'{w} {u}', player.get(u), language)
        # A few actions run and the log stays in one language. Every combination is in actions.py.
        # The scene starts empty, so everybody who has a role in it is brought in.
        roles = {t['key'] for t in s['types'] if t['role']}
        for f in sheets:
            kind = re.search(r'^type: "(.*)"', open(f'{d}/{f}').read(), re.M)
            if kind and kind[1] in roles:
                gm.post(command='scene.put', who=os.path.basename(f)[:-3])
        table = gm.get('/')
        forms = {html.unescape(m) for m in re.findall(r"data-form='(command=roll\.action[^']*)'", table)}
        targets = re.findall(r"name='target' value='(\d+)'", table)
        check(f'{w} has actions', forms or '1-' in system)
        for m in forms:
            r = gm.post(**dict(urllib.parse.parse_qsl(m)), target=targets[-1])
            check(f'{w} {m}', r[0] == 200 or re.search('cost|right now|cost[ao]|in questo momento', r[1].lower()), r)
        page('gm', w + ' / after the actions', gm.get('/'), language)
        for f in glob.glob(d + '/**/*.md', recursive=True) + [d + '/system.json']:
            check('no marks in ' + f, not re.search('[⸢⸣⸱]', open(f).read()))

# ---------- what goes into the files follows the language of the Game Master
EXPECTED = {
    'en': (
        'ready-campaign world',
        {'strength', 'hit_points', 'armor_class', 'save_strength', 'stealth', 'coins', 'origin', 'agility', 'rarity'},
        {'Abilities', 'Skills', 'Story', 'Sheet'},
        ['First choice', 'Second choice'],
        ['Proficient', 'Expertise'],
        'stealth',
        'monster',
        'strength: ',
        'copy',
        "Dora's character",
    ),
    'it': (
        'ready-campaign mondo',
        {'forza', 'punti_ferita', 'classe_armatura', 'salvezza_forza', 'furtivita', 'monete', 'origine', 'agilita', 'rarita'},
        {'Caratteristiche', 'Abilità', 'Storia', 'Scheda'},
        ['Prima scelta', 'Seconda scelta'],
        ['Competente', 'Maestria'],
        'furtivita',
        'monster',
        'forza: ',
        'copia',
        'Dora',
    ),
}
for language, (w, fields, sections, choices, skilled, skill, monster, score, copy, born) in EXPECTED.items():
    gm.language = language
    gm.world = w
    r = gm.post(command='type.new', name='Zed', plural='Zeds', role='hero', from_='')
    check(f'{language} new template', r[0] == 200, r)
    for g in ('classic', 'combat', 'skills', 'abilities', 'life', 'backpack', 'story', 'traits', 'loot'):
        r = gm.post(command='field.pack', type='zed', which=g)
        check(f'{language} group {g}', r[0] == 200, r)
    r = gm.post(command='field.new', type='zed', kind='choice', name='Mood', section='')
    check(f'{language} field', r[0] == 200, r)
    r = gm.post(command='action.new', type='zed', name='Zap')
    check(f'{language} action', r[0] == 200, r)
    s = json.load(open(f'{M}/{w}/system.json'))
    t = next(x for x in s['types'] if x['key'] == 'zed')
    by_key = {c['key']: c for c in t['fields']}
    check(f'{language} names and keys of the groups', fields <= set(by_key), (fields - set(by_key), list(by_key)))
    check(f'{language} sections', {c['section'] for c in t['fields']} >= sections, {c['section'] for c in t['fields']})
    words = ' '.join(str(x) for c in t['fields'] for x in (c['name'], c['section'], *c.get('choices', [])))
    m = MIXED[language].search(words)
    check(f'{language} one language in the template', not m, m and m[0])
    check(f'{language} choices', by_key['mood']['choices'] == choices and by_key[skill]['choices'] == skilled, by_key['mood'])
    for c in by_key:
        page('gm', '/builder?t=zed&d=field:' + c, gm.get('/builder?t=zed&d=field:' + c), language)
    r = gm.post(command='sheet.new', type='zed', name='Zoe', text='Zzz', visible='on')
    check(f'{language} sheet with every group', r[0] == 200, r)
    p = gm.get('/sheet?f=Zeds/Zoe.md')
    page('gm', '/sheet Zoe', p, language)
    check(f'{language} the scores are rolled', score in open(f'{M}/{w}/Zeds/Zoe.md').read())
    r = gm.post(command='sheet.new', type=monster, name='', random='yes')
    check(f'{language} random monster', r[0] == 200, r)
    r = gm.post(command='sheet.copy', f='Zeds/Zoe.md')
    check(f'{language} copy', r[0] == 200 and any(copy in x for x in os.listdir(f'{M}/{w}/Zeds')), (r, os.listdir(f'{M}/{w}/Zeds')))
    r = gm.post(command='player.new', name='Dora')
    check(f'{language} player', r[0] == 200, r)
    check(
        f'{language} the new character has a name',
        any(born in x for _, _, y in os.walk(f'{M}/{w}') for x in y) or 'Dora' in gm.get('/world'),
    )

# ---------- secrets written in either language
for language, w, words, crest, title in (
    ('en', 'ready-campaign world', 'not to go looking for him', 'forgotten it', 'Secret for Anna'),
    ('it', 'ready-campaign mondo', 'ti chiedeva di non cercarlo', 'dimenticat', 'Segreto per Anna'),
):
    gm.language = language
    gm.world = w
    d = f'{M}/{w}'
    links = invitations()
    a, b = Person(links[0], ''), Person(links[1], '')
    a.world = b.world = w
    f = next(x for x in glob.glob(d + '/*/*.md') if re.search(r'\[!(secret|segreto)\|Anna\]', open(x).read()))
    u = '/sheet?f=' + q(os.path.relpath(f, d))
    check(
        f'{language} the secret reaches the right player',
        words in a.get(u) and title in a.get(u) and words not in b.get(u) and words in gm.get(u),
        (words in a.get(u), title in a.get(u), words in gm.get(u)),
    )
    f = next(x for x in glob.glob(d + '/*/*.md') if crest in open(x).read())
    u = '/sheet?f=' + q(os.path.relpath(f, d))
    check(f'{language} the secret of the Game Master stays theirs', crest not in a.get(u) and crest in gm.get(u), u)

# ---------- formulas accept both languages
gm.language = 'en'
gm.world = 'ready-campaign world'
for i, (formula, value) in enumerate(
    (
        ('floor(7 / 2)', '3'),
        ('giu(7 / 2)', '3'),
        ('ceil(7 / 2)', '4'),
        ('if(1 = 1 and 2 = 2, 5, 1)', '5'),
        ('if(1 = 2 or 2 = 2, 5, 1)', '5'),
        ('se(1 = 2 o 2 = 2, 5, 1)', '5'),
        ('abs(0 - 4)', '4'),
        ('round(2.6)', '3'),
        ('7 / 2', '3.5'),
    )
):
    k = f'calc_{i}'
    gm.post(command='field.new', type='zed', kind='formula', name=f'Calc {i}', section='Zed')
    r = gm.post(command='field.field', type='zed', field=k, prop='formula', value=formula)
    p = gm.get(f'/builder?t=zed&d=field:{k}')
    m = re.search(r"class='formula-result[^']*'>(.*?)</p>", p, re.S)
    check('formula ' + formula, m and f'<b>{value}</b>' in m[1], (r, m and m[0]))

# ---------- choosing the language
check(
    'the options offer both languages',
    all(x in gm.get(u) for x in ("data-language='it'", "data-language='en'") for u in ('/options', '/worlds'))
    and "data-language='it'" in player.get('/options'),
)
gm.language = 'xx'
check('an unknown language counts as English', "<html lang='en'" in gm.get('/options'))
gm.language = 'en'
r = gm.post(command='sheet.new', type='note', name='⸢Delete⸣ {} ⸱x', text='⸢Delete⸣')
p = gm.get('/listing?t=note')
check('marks written by a person never become ours', not re.search('[⸢⸣⸱]', p) and '[Delete]' in p, r)
gm.language = 'it'
gm.world = 'ready-campaign mondo'
g = invitations()[0]
plain = g.split('&')[0]
check(
    'an Italian invitation chooses Italian',
    Person(g, '').cookies().get('language') == 'it' and 'language' not in Person(plain, '').cookies(),
)
check('the page can change the cookie of the language', 'HttpOnly' not in str([c._rest for c in Person(g, '').jar if c.name == 'language']))
z = Person(plain, 'en')
z.get(g)
check('whoever already chose is not changed', "<html lang='en'" in z.get('/'))
# A world keeps the names it was created with, but the menus follow the interface.
NAMES = {'en': ('Characters', 'Non-player characters', 'Notes'), 'it': ('Personaggi', 'Personaggi non giocanti', 'Appunti')}
for w, shown, hidden in (('ready-campaign world', 'it', 'en'), ('ready-campaign mondo', 'en', 'it')):
    gm.world, gm.language = w, shown
    page = gm.get('/')
    check(
        f'menus of {w} in {shown}',
        all(f'<span>{x}</span>' in page for x in NAMES[shown]) and not any(f'<span>{x}</span>' in page for x in NAMES[hidden]),
    )
    for x in (NAMES[shown][0], NAMES[hidden][0]):
        found = gm.get('/generate?' + urllib.parse.urlencode({'f': '{' + x + '}', 'n': 3}))
        check(f'{x} draws a sheet of {w}', '{' not in found.split('<body')[-1][:400] and len(found) > 5, found[:200])
gm.world, gm.language = 'ready-campaign mondo', 'it'
r = gm.post(command='world.delete', world='blank', confirm='x')
check('errors in Italian', not ENGLISH.search(r[1]), r)
r = gm.post(command='world.delete', world='blank mondo', word='elimina')
check('the Italian word to confirm', r[0] == 200, r)
gm.language = 'en'
r = gm.post(command='world.delete', world='blank world', word='delete')
check('the English word to confirm', r[0] == 200, r)
print(f'languages: {passed} passed, {failed} failed')
sys.exit(failed > 0)
