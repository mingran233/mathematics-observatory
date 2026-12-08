"""Cache the publisher's per-family Lean scope and Comparator index at the snapshot commit."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
from pathlib import Path
import re
from urllib.parse import urljoin
from urllib.request import urlopen
from time import sleep

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'data/upstream/openai-scopes.json.gz'
catalog = json.loads((ROOT / 'data/catalog.json').read_text(encoding='utf8'))


def read_scope(entry):
    family, url = entry
    raw_url = url.replace('https://github.com/', 'https://raw.githubusercontent.com/').replace('/blob/', '/')
    for attempt in range(3):
        try:
            with urlopen(raw_url, timeout=35) as response:
                source = response.read().decode('utf8')
            break
        except OSError:
            if attempt == 2:
                raise
            sleep(2 ** attempt)
    targets = []
    for line in source.splitlines():
        if not line.startswith('|'):
            continue
        parts = line.strip(' |').split(' | ')
        if len(parts) < 2:
            continue
        for label, relative in re.findall(r'\[([^\]]+)\]\(([^)]+\.lean(?:#[^)]+)?)\)', parts[-1]):
            targets.append({'title':parts[0],'url':urljoin(url,relative)})
    return family, {'url':url, 'targets':targets}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--fetch', action='store_true')
    if parser.parse_args().fetch:
        links = {m['family']:m['familyLeanUrl'] for m in catalog['manuscripts'] if m.get('familyLeanUrl')}
        with ThreadPoolExecutor(max_workers=6) as executor:
            result = dict(executor.map(read_scope, sorted(links.items())))
        CACHE.write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False).encode('utf8'),mtime=0))
    scopes = json.loads(gzip.decompress(CACHE.read_bytes()))
    (ROOT / 'data/catalog-scopes.json').write_text(json.dumps(scopes,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
    print('Indexed',len(scopes),'families,',sum(len(s['targets']) for s in scopes.values()),'Comparator links')
