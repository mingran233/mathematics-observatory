"""Online freshness gate. Does not alter pinned data."""
import json
import runpy
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'data/catalog.json').read_text(encoding='utf8'))
nexus = runpy.run_path(str(root / 'scripts/import-proof-index.py'))
pins = {
    'openai/math': catalog['commit'],
    nexus['REPO']: nexus['PIN'],
    # Latest review inspected. Dec 13 reports drift only, no new checks.
    'mathvet/mathvet': '91241707b3a5c18a1923db1b61b5392d1ba607f7',
}
def check(item):
    repo, expected = item
    try:
        with urlopen(f'https://api.github.com/repos/{repo}/commits?per_page=1', timeout=25) as response:
            head = json.load(response)[0]['sha']
        print(repo, head, 'OK' if expected == head else 'CHANGED')
        if expected != head:
            return f'https://github.com/{repo}/compare/{expected}...{head}'
    except (OSError, ValueError, KeyError, IndexError) as error:
        return f'{repo}: {error}'

with ThreadPoolExecutor(max_workers=3) as pool:
    failed = list(filter(None, pool.map(check, pins.items())))
if failed:
    raise SystemExit('Upstream review required before advancing cutoff:\n' + '\n'.join(failed))
