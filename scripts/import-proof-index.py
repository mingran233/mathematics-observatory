"""Index proof files and declared targets from the authors' pinned release. No Lean build required."""
import argparse
import gzip
import io
import json
from pathlib import Path
import re
from urllib.request import urlopen
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PIN = '0647711a71183c1ea492ad60860776617ce1ea88'
REPO = 'google-deepmind/alphaproof-nexus-results'
CACHE = ROOT / 'data/upstream/nexus-files.json.gz'


def fetch():
    url = f'https://codeload.github.com/{REPO}/zip/{PIN}'
    with urlopen(url, timeout=120) as response:
        archive = zipfile.ZipFile(io.BytesIO(response.read()))
    rows = []
    for name in sorted(archive.namelist()):
        path = name.split('/', 1)[-1]
        if not path.endswith('.lean') or not path.startswith(('APNOutputs/ErdosProblems/', 'APNOutputs/OEIS/')):
            continue
        filename = path.split('/')[-1]
        group = 'OEIS' if '/OEIS/' in path else 'Erdős'
        number = re.search(r'\d+', filename).group()
        ref = ('A' + number.zfill(6)) if group == 'OEIS' else ('#' + number)
        code = archive.read(name).decode('utf-8').replace('\r\n', '\n')
        declarations = list(re.finditer(r'(?m)^(?:noncomputable\s+)?theorem\s+([^\s(:{]+)', code))
        rows.append({'group': group, 'ref': ref, 'file': filename,
                     'url': f'https://github.com/{REPO}/blob/{PIN}/{path}',
                     'source': f'https://oeis.org/{ref}' if group == 'OEIS' else f'https://www.erdosproblems.com/{number}',
                     'finalDeclaration': declarations[-1].group(1) if declarations else None})
    CACHE.write_bytes(gzip.compress(json.dumps(rows, ensure_ascii=False).encode('utf8'), mtime=0))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--fetch', action='store_true')
    if parser.parse_args().fetch:
        fetch()
    rows = json.loads(gzip.decompress(CACHE.read_bytes()))
    (ROOT / 'data/nexus-files.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    for group in ('OEIS', 'Erdős'):
        print('OEIS' if group=='OEIS' else 'Erdos', sum(r['group'] == group for r in rows))
