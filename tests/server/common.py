"""What the server checks share: requests to the server and reading the saved data."""

import json, os, re, sqlite3, sys, urllib.parse as Q, urllib.request as U

PORT = os.environ.get('PORT', '8140')
TMP = os.environ.get('T', '/tmp/yarnbard-tests')
BASE = 'http://127.0.0.1:' + PORT


class NoRedirect(U.HTTPRedirectHandler):
    def redirect_request(s, *a):
        return None


opener = U.build_opener(NoRedirect)


def request(m, u, t='', d=None, h=True, world='', language=''):
    H = {'Cookie': f'yarnbard={t}; world={Q.quote(world)}'}
    if language:
        H['Cookie'] += '; language=' + language
    if m == 'POST' and h:
        H['X-Yarnbard'] = '1'
    if isinstance(d, dict):
        d = {k.rstrip('_'): x for k, x in d.items()}  # `from` is a Python word, so it is written `from_`
    if isinstance(d, (dict, list)):
        d = Q.urlencode(d).encode()
    q = U.Request(BASE + u, data=d if m == 'POST' else None, headers=H, method=m)
    try:
        x = opener.open(q, timeout=20)
        return x.status, x.read().decode('utf8', 'replace'), x.headers
    except U.HTTPError as e:
        return e.code, e.read().decode('utf8', 'replace'), e.headers


gm = re.search(r't=(\w+)', open(TMP + f'/start-{PORT}.log').read()).group(1)


def state(folder):
    c = sqlite3.connect(f'file:{folder}/.yarnbard/session.db?mode=ro', uri=True)
    x = json.loads(c.execute('select json from session').fetchone()[0])
    c.close()
    return x


results = {'passed': 0, 'failed': 0}


def check(name, good, note=''):
    results['passed' if good else 'failed'] += 1
    if not good:
        print('FAIL', name, str(note)[:300])


def finish(what):
    """Prints the total and ends the script, with an error if a check failed."""
    print(f'{what}: {results["passed"]} passed, {results["failed"]} failed')
    sys.exit(results['failed'] > 0)
