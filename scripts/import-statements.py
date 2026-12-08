"""Verify the author's archive and extract identifiers, hashes, and placeholder status."""
import argparse
import hashlib
import json
import re
import tarfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
args = parser.parse_args()
digest = hashlib.sha256(args.archive.read_bytes()).hexdigest()
if digest != '8320c39d8c43ba74d4ba5d3b2e3bb87a6340764d1c2e5d923d3f99f848636796':
    raise ValueError('The file differs from the snapshot archive')
files = []
with tarfile.open(args.archive) as tar:
    for item in tar.getmembers():
        if item.isfile() and item.name.endswith('.lean'):
            raw = tar.extractfile(item).read()
            stem = Path(item.name).stem
            files.append({'file':stem+'.lean','target':stem+'.statement',
                          'placeholder':bool(re.search(rb'theorem\s+statement\s*:\s*Statement\s*:=\s*sorry\b',raw)),
                          'sha256':hashlib.sha256(raw).hexdigest()})
assert len(files)==41 and all(f['placeholder'] for f in files)
(root/'data/december-statements.json').write_text(json.dumps({'sha256':digest,'source':'https://alpo.ge/statements_only.tar.gz','files':sorted(files,key=lambda f:f['file'])},indent=2)+'\n',encoding='utf8')
