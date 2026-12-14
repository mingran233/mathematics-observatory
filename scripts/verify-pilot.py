"""Optional online check of frozen first-edition TeX witnesses. No writes."""
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen


def read(name):
    return json.loads(Path("data", name + ".json").read_text(encoding="utf8"))


def normalize(text):
    return re.sub(r"\\label\{[^}]*\}|\s|(?<!\\)%[^\n]*", "", text)


def verify(row):
    target = catalog["targets"][row["targetId"]]
    ref = next(r for r in target["refs"]
               if r["paper"] == row["sourceId"] and r["date"] == row["version"])
    prefix = "https://github.com/openai/math/blob/" + catalog["initialCommit"] + "/"
    if not ref["url"].startswith(prefix):
        raise ValueError(row["reviewId"])
    path, line = ref["url"][len(prefix):].split("#L")
    url = "https://raw.githubusercontent.com/openai/math/" + catalog["initialCommit"] + "/" + path
    with urlopen(url, timeout=30) as response:
        lines = response.read().decode().splitlines()
    offset = int(line.split("-")[0])
    excerpt = "\n".join(lines[max(0, offset-5):offset+150])
    if normalize(target["statement"]) not in normalize(excerpt):
        raise ValueError(row["reviewId"] + " " + ref["url"])
    return row["reviewId"]


if __name__ == "__main__":
    catalog = read("catalog")
    sample = read("pilot-cohort")["sample"]
    reviews = read("pilot-reviews")["reviews"]
    for batch in [sample[:5], sample[5:]]:
        start = time.monotonic()
        with ThreadPoolExecutor(max_workers=5) as pool:
            ids = list(pool.map(verify, [r for r in reviews if r["sourceId"] in batch]))
        print(len(batch), "papers,", len(ids), "targets matched in",
              round(time.monotonic()-start, 2), "seconds")
