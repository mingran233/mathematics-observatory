"""Build the local manuscript catalogue from immutable upstream releases. Python 3.9+."""
from __future__ import annotations

import argparse
from collections import Counter
import csv
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import html
import json
from pathlib import Path
import re
from urllib.parse import quote, unquote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data/upstream"
OUT = ROOT / "data/catalog.json"
OPENAI = "https://github.com/openai/math"
MATHVET = "bfe0260b9fd25fc053ad21f67cd7839ffcfeb682"
# Public release days from the launch announcement and official history.md.
RELEASES = [
    ("2026-10-06", "adc7f1241b42e322a6451854ab7e4b4c146bf78a"),
    ("2026-10-07", "fd4aeeb2ee4fc729c18d98444fed42fd0529eeeb"),
    ("2026-10-26", "7ef5c0cc5ca4b0e072b7a050fca09ab24bc6fa3a"),
    ("2026-10-29", "4eaee87548250b2682affda7d05d947c05554bae"),
    ("2026-11-23", "f5702854040e97fa7675c21ba37a9608f5f92dd3"),
    ("2026-11-24", "3344da59991ed94f9ba711217b29c1d760badfa6"),
    ("2026-12-04", "231fff3d84657fd4e36282e32c099d048bbe6b68"),
    ("2026-12-12", "0a7d702ba75db81ba09de7600adeefcd637588c1"),
    ("2026-12-14", "d8a83e95f2784780115951f4e26343f0de305676"),
]
FIELDS = {
    "Number theory": "数论", "Algebraic and complex geometry": "几何",
    "Real and complex analysis": "分析", "Convex and metric geometry": "几何",
    "Theoretical computer science": "理论计算机科学", "Dynamical systems and ergodic theory": "微分方程与动力系统",
    "Combinatorics": "组合数学", "Algebra": "代数", "Probability and statistical mechanics": "概率与统计",
    "Mathematical logic": "数理逻辑与基础", "Group theory": "代数", "Mathematical physics": "数学物理",
    "Operator algebras": "分析", "Topology": "拓扑", "Functional analysis": "分析",
    "Differential geometry": "几何", "Partial differential equations": "微分方程与动力系统",
}


def source_url(sha, path):
    return f"{OPENAI}/blob/{sha}/{quote(path, safe='/')}"


def clean(text):
    text = re.sub(r"<sup>(.*?)</sup>", r"^(\1)", text)
    text = re.sub(r"<sub>(.*?)</sub>", r"_(\1)", text)
    return html.unescape(re.sub(r"</?(?:em|i|b|strong)>", "", text).replace("$`", "$").replace("`$", "$")).strip()


def slug(path):
    name = path.split("/")[1]
    # Two independent papers share the same date-stripped directory name in each of these families.
    if name == "The-Quasi-Riemann-Hypothesis-October-5-2026":
        return "the-quasi-riemann-hypothesis-alternate"
    if name == "Finite-ordinary-minimal-model-programs-on-compact-Kahler-fourfolds-September-24-2026":
        return "finite-ordinary-minimal-model-programs-on-compact-kahler-fourfolds-september"
    return re.sub(r"-(?:[A-Z][a-z]+)-\d{1,2}-2026$", "", name).casefold()


def fetch(task):
    name, url = task
    raw = urlopen(url, timeout=90).read()
    (CACHE / f"{name}.gz").write_bytes(gzip.compress(raw, mtime=0))


def fetch_review_dates():
    # A build timestamp can predate public release. Use the dated Git history
    # of the public register, checking the last published revision of each day.
    path = "reviews/openai-math/challenge-status.json"
    commits_url = f"https://api.github.com/repos/mathvet/mathvet/commits?sha={MATHVET}&path={path}&per_page=100"
    commits = json.load(urlopen(commits_url, timeout=90))
    assert len(commits) < 100, "Handle additional commit-history pagination before updating the pin"
    revisions = {}
    for commit in commits:
        day = commit["commit"]["committer"]["date"][:10]
        revisions.setdefault(day, commit["sha"])

    def passed_on(revision):
        day, sha = revision
        url = f"https://raw.githubusercontent.com/mathvet/mathvet/{sha}/{path}"
        checks = json.load(urlopen(url, timeout=90))["challenges"]
        return day, sha, [c for c in checks if "pass" in c.get("machine_check", "") and c["family_verdict"] == "full"]

    first = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for day, sha, checks in pool.map(passed_on, sorted(revisions.items())):
            for c in checks:
                key = c["challenge"]
                first.setdefault(key, {"day": day, "sha": sha, "leanSha256": c.get("lean_sha256"),
                                       "upstream": c.get("lean_url")})
    (CACHE / "mathvet-pass-dates.json.gz").write_bytes(gzip.compress(json.dumps(first).encode(), mtime=0))


def read(name):
    return gzip.decompress((CACHE / f"{name}.gz").read_bytes()).decode()


def sources():
    for _, sha in RELEASES:
        for file in ["CONTENTS.md", "overview.tex"]:
            yield f"{sha[:8]}-{file}", f"https://raw.githubusercontent.com/openai/math/{sha}/{file}"
    sha = RELEASES[-1][1]
    for file in ["LICENSE", "history.md"]:
        yield file, f"https://raw.githubusercontent.com/openai/math/{sha}/{file}"
    yield "mathvet-challenge-status.json", f"https://raw.githubusercontent.com/mathvet/mathvet/{MATHVET}/reviews/openai-math/challenge-status.json"
    yield "mathvet-LICENSE", f"https://raw.githubusercontent.com/mathvet/mathvet/{MATHVET}/LICENSE"
    for filename in ["README.md", "paper_main_theorems.json"]:
        yield "mathvet-" + filename, f"https://raw.githubusercontent.com/mathvet/mathvet/{MATHVET}/dataset/{filename}"


def extra_theorems():
    """Read the author TeX for releases outside the MathVet paper index."""
    indexed = json.loads(read("mathvet-paper_main_theorems.json"))["papers"]
    missing = {}
    for _, sha in RELEASES:
        papers, _ = parse(sha)
        for path in papers:
            directory = unquote(path.split("/")[1])
            if not indexed.get(directory, {}).get("blocks"):
                missing.setdefault(directory, sha)
    api = "https://api.github.com/repos/openai/math/git/trees/"

    def tree(ref):
        result = json.load(urlopen(api + ref, timeout=90))
        assert not result["truncated"], ref
        return {entry["path"]: entry["sha"] for entry in result["tree"]}

    # The final preprints tree includes old editions. Withdrawn papers need
    # their original directory contents, prior to replacement by the notice.
    sha_dirs = {}
    for sha in (RELEASES[0][1], RELEASES[-1][1]):
        sha_dirs[sha] = tree(tree(sha)["preprints"])

    retained = json.loads(read("supplemental-theorems.json")) if (CACHE / "supplemental-theorems.json.gz").exists() else {}
    def extract(item):
        directory, public_sha = item
        if retained.get(directory, {}).get("blocks") and retained[directory]["commit"] == public_sha:
            return directory, retained[directory]
        base_sha = RELEASES[0][1] if public_sha == RELEASES[0][1] else RELEASES[-1][1]
        paths = [name for name in tree(sha_dirs[base_sha][directory] + "?recursive=1") if name.endswith(".tex")]
        main_source = [p for p in paths if re.search(r"(?:intro(?:duction)?[^/]*|(?:^|/)(?:main|paper))\.tex$", p, re.I)]
        source_sections = {
            "Exotic-four-spheres-detected-by-Khovanov-homology-December-4-2026": ["build/X-head.tex"],
            "Gluing-sweep-operators-and-skein-width-in-dimension-four-December-4-2026":
                ["build/F-sweep.tex", "build/F-integrate.tex", "build/F-surgery.tex"],
        }
        if directory in source_sections:
            main_source = source_sections[directory]
        blocks = []
        for path in sorted(main_source or paths):
            raw = urlopen(f"https://raw.githubusercontent.com/openai/math/{public_sha}/preprints/{quote(directory)}/{quote(path)}", timeout=90).read().decode()
            for match in re.finditer(r"\\begin\{(theorem|thm|maintheorem|mainthm|corollary)\}(?:\[([^\n]*?)\])?(.*?)\\end\{\1\}", raw, re.S):
                env, title, body = match.groups()
                label = re.search(r"\\label\{([^{}]+)\}", body)
                start = raw.count("\n", 0, match.start()) + 1
                blocks.append({"tex": match[0], "env": env, "title": title, "label": label[1] if label else "",
                               "tex_file": path, "tex_line": start,
                               "reason": "intro_first" if "intro" in path.lower() else "first_theorem"})
        main = [b for b in blocks if "main" in (b["label"] + (b["title"] or "") + b["env"]).lower()]
        intro = [b for b in blocks if b["reason"] == "intro_first"]
        chosen = blocks if directory in source_sections else main or intro or blocks[:3]
        if main:
            for b in chosen:
                b["reason"] = "main_label"
        if directory in source_sections:
            for b in chosen:
                b["reason"] = "section_theorem"
        return directory, {"commit": public_sha, "blocks": chosen}

    with ThreadPoolExecutor(max_workers=4) as pool:
        result = dict(pool.map(extract, missing.items()))
    (CACHE / "supplemental-theorems.json.gz").write_bytes(gzip.compress(json.dumps(result, ensure_ascii=False).encode(), mtime=0))


def fetch_version_notes():
    original, _ = parse(RELEASES[0][1])
    revised, _ = parse(RELEASES[1][1])
    old = {slug(path): path for path in original}
    new = {slug(path): path for path in revised}
    changes = [(key, new.get(key, path), key not in new) for key, path in old.items() if new.get(key) != path]
    sha = RELEASES[1][1]
    def metadata(change):
        key, path, withdrawn = change
        readme = path.rsplit("/", 1)[0] + "/README.md"
        url = f"https://raw.githubusercontent.com/openai/math/{sha}/{quote(readme)}"
        text = urlopen(url, timeout=90).read().decode()
        sections = re.split(r"\n## (?:Version note|Withdrawal notice)\s*\n", text, maxsplit=1, flags=re.I)
        if withdrawn:
            note = text.split("## Archived manuscript")[0]
            note = re.sub(r"^# [^\n]+\n+", "", note.strip())
        else:
            note = sections[-1].split("\n## ")[0].strip()
            if len(sections) != 2:
                raise ValueError(f"No revision note in {readme}")
        return key, {"note": note, "url": source_url(sha, readme)}
    with ThreadPoolExecutor(max_workers=6) as pool:
        notes = dict(pool.map(metadata, changes))
    (CACHE / "version-notes.json.gz").write_bytes(gzip.compress(json.dumps(notes).encode(), mtime=0))


def parse(sha):
    overview = read(f"{sha[:8]}-overview.tex")
    fields = {}
    for line in overview.splitlines():
        section = re.match(r"\\cataloguesection\{([^{}]+)\}", line)
        if section:
            field = section[1]
        family = re.match(r"\\resultentry\{(\d+)\}", line)
        if family:
            fields[family[1]] = field
    contents = read(f"{sha[:8]}-CONTENTS.md")
    manuscripts, families = {}, {}
    for cell in re.findall(r"<td>(.*?)</td>", contents, re.S):
        text = cell.strip()
        heading = re.search(r"\*\*(\d{3})\. (.+?)\*\*", text)
        if heading:
            family, name = heading.groups()
            lean = re.search(r"\[Lean\]\(([^)]+)\)", text)
            families[family] = {
                "title": clean(name.rstrip(".")),
                "field": FIELDS[fields[family]],
                "upstreamField": fields[family],
                "lean": lean[1] if lean else None,
            }
            continue
        if not text.startswith("&emsp;"):
            continue
        link = re.match(r"&emsp;\[([^\n]*)\]\((preprints/[^\n]+\.pdf)\)[^\n]*\n+(.*)", text, re.S)
        if not link:
            raise ValueError(text[:160])
        title, path, abstract = link.groups()
        if path in manuscripts:
            raise ValueError(f"Duplicate PDF link {path}")
        manuscripts[path] = (family, clean(title), clean(abstract))
    counts = re.search(r"(\d+) manuscripts covering (\d+) result families", contents)
    assert (len(manuscripts), len(families)) == tuple(map(int, counts.groups())), (len(manuscripts), len(families))
    return manuscripts, families


def connect_featured(records):
    """Link by title and scope. A supporting paper can point to a broader problem."""
    by_title = {
        "Uniform excess charge for Coulomb molecules and the outer radius of neutral atoms": ["atomic-dianion"],
        "An exponential bound for sunflowers": ["sunflower"],
        "The logarithmic exponent of finite Fourier transforms": ["dft-exponent"],
        "The logarithmic exponent of integer multiplication on tapes": ["integer-product-tapes"],
        "The rational Hodge conjecture for CM abelian varieties": ["hodge-cm", "hodge"],
        "The Exponential Time Hypothesis is False": ["eth"],
        "Euclidean geometry in the asymptotic spectrum of tensors": ["omega"],
        "The Kakeya maximal conjecture in three dimensions": ["kakeya-maximal"],
        "Every four-dimensional Kakeya set has full Hausdorff dimension": ["kakeya"],
        "Local smoothing for the Euclidean wave equation": ["kakeya", "kakeya-maximal"],
        "A power saving for planar unit distances": ["unit-distance-extremal"],
        "VP and VNP are different": ["vp-vnp"],
        "Paths, trees and grids separate Valiant’s hierarchy": ["vp-vnp"],
        "Circuit lower bounds for Hamiltonian cycle and the permanent": ["vp-vnp"],
        "The matrix multiplication exponent is nine fourths": ["omega"],
        "Strongly polynomial linear programming": ["strongly-polynomial-lp"],
        "Superpolynomial graph diameter of simple polytopes": ["polynomial-hirsch"],
        "Exotic four-spheres detected by Khovanov homology": ["smooth-poincare-4"],
        "Polynomial monopole degrees and infinitely many exotic four-spheres": ["smooth-poincare-4"],
        "The exact Yamabe invariant of an exotic four-sphere": ["smooth-poincare-4"],
        "The connected-sum monoid of smooth homotopy four-spheres": ["smooth-poincare-4"],
        "The Euclidean plane is not five-colorable": ["hadwiger-nelson"],
        "Threshold parallel repetition for finite-dimensional entangled games": ["quantum-repetition"],
        "Goldfeld's analytic density conjecture and the 2-converse for elliptic curves": ["bsd"],
    }
    for r in records.values():
        r["problemIds"] += by_title.get(r["title"], [])
        related = {"002":"bsd", "032":"hodge", "071":"koebe-circle", "072":"brennan", "113":"matching-fpras",
                   "129":"sakoda-sipser", "174":"strong-thin-tree", "205":"saxl", "250":"boone-higman",
                   "274":"qac-parity", "325":"complete-crouzeix"}
        if r["family"] in related:
            r["problemIds"].append(related[r["family"]])
        if "Quasi-Riemann Hypothesis" in r["title"]:
            r["problemIds"].append("quasi-rh")
        if r["family"] == "107":
            r["problemIds"].append("omega")
        if r["family"] == "130":
            r["problemIds"].append("dft-exponent")
        if r["family"] == "016":
            r["problemIds"].append("zilber-pink")


def make_problems(records, challenges):
    from_check = {c["challenge"]: c for c in challenges}
    passed = json.loads(read("mathvet-pass-dates.json"))
    problems = []
    model = "OpenAI 内部模型"
    with (ROOT / "data/catalog-targets.tsv").open(encoding="utf-8", newline="") as file:
        targets = list(csv.DictReader(file, delimiter="\t"))
    for p in targets:
        key = p.pop("challenge")
        c = from_check[key]
        first = passed[key]
        assert c["machine_check"] in ("comparator-pass", "comparator-sandboxed-pass") and c["family_verdict"] == "full", key
        evidence = f"https://github.com/mathvet/mathvet/blob/{first['sha']}/reviews/openai-math/challenge-status.json"
        r = records[slug("preprints/" + c["paper_dir"] + "/paper.pdf")]
        r["problemIds"].append(p["id"])
        p["en"] = c["result_label"].split(" / ")[0]
        p["aliases"] = [r["title"], r["familyTitle"]]
        p["tags"] = []
        p["since"] = p["since"] or None
        p["sources"] = [
            {"label": "OpenAI 首次公开手稿", "url": r["history"][0]["url"]},
            {"label": "Lean 形式化范围（按成果组说明）", "url": r["familyLeanUrl"]},
            {"label": "Lean 目标声明 · " + key, "url": c["lean_url"]},
            {"label": "MathVet 独立比对记录 · " + key, "url": evidence},
        ]
        verdict = p.pop("state")
        p["events"] = [
            {"date": r["date"], "kind": "手稿公开", "title": "首发手稿公开论证与形式化材料",
             "detail": "OpenAI 将此稿归于未公开型号的内部模型。手稿原题为《" + r["title"] + "》。",
             "batch": "openai-722", "model": model, "source": r["history"][0]["url"], "major": True},
            {"date": first["day"], "kind": "Lean 验证", "title": "目标定理通过独立 Lean 比对",
             "detail": p["statement"] + " MathVet 对应的比较目标是 " + key + "，公开表记录检查通过，形式化范围与主命题吻合。",
             "state": verdict, "lead": "ai", "model": model, "major": True, "source": evidence},
        ]
        problems.append(p)
    out = {"problems": problems, "edges": [
        {"from": "rh", "to": "quasi-rh", "type": "蕴含", "source": source_url(RELEASES[0][1], "lean/docs/003.md")},
    ]}
    (ROOT / "data/catalog-problems.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def index_paper_targets(records, challenges):
    """Keep source claims separate from our editorial catalogue of major questions."""
    paper_index = json.loads(read("mathvet-paper_main_theorems.json"))["papers"]
    extra = json.loads(read("supplemental-theorems.json"))
    checks_by_line = {}
    for c in challenges:
        hit = re.search(r"\(([^()]+\.tex):(\d+)\)", c.get("paper_theorem") or "")
        if hit:
            checks_by_line.setdefault((c["paper_dir"], hit[1], int(hit[2])), []).append(c["challenge"])
    registry = {}
    for r in records.values():
        versions = [entry for entry in r["history"] if entry.get("title")]
        for v in versions:
            directory = unquote(v["url"].split("/preprints/")[1].split("/")[0])
            blocks = extra.get(directory, {}).get("blocks") or paper_index.get(directory, {}).get("blocks")
            if not blocks:
                raise ValueError(f"Missing theorem statement for {directory}")
            refs = []
            commit = v["url"].split("/blob/")[1].split("/")[0]
            for b in blocks:
                tex = b["tex"].strip()
                assert not b.get("tex_truncated"), directory
                # Within a family, compare literal theorem bodies including hypotheses.
                # Removing labels and typesetting whitespace unifies unchanged revisions.
                body = re.sub(r"\\label\{[^{}]+\}", "", tex)
                body = re.sub(r"^\\begin\{[^{}]+\}(?:\[[^\]]*\])?|\\end\{[^{}]+\}$", "", body)
                normalized = re.sub(r"\s+", " ", body).strip()
                key = v["family"] + "/" + normalized
                target_id = "thm-" + hashlib.sha256(key.encode()).hexdigest()[:20]
                target = registry.setdefault(target_id, {
                    "id": target_id, "statement": body.strip(), "refs": [],
                })
                url = source_url(commit, f"preprints/{directory}/{b['tex_file']}") + "#L" + str(b["tex_line"])
                ref = {"paper": r["id"], "date": v["date"], "url": url, "method": b["reason"],
                       "env": b["env"], "label": b["label"] or "", "title": b["title"] or "",
                       "checkIds": checks_by_line.get((directory, b["tex_file"], b["tex_line"]), [])}
                target["refs"].append(ref)
                if target_id not in refs:
                    refs.append(target_id)
            v["targets"] = refs
        r["targets"] = versions[-1]["targets"]
        r["targetRef"] = {"id": r["targets"][0], "source": versions[-1]["url"], "title": versions[-1]["title"],
                          "checkIds": [c["id"] for c in r.get("checks", [])]}
    return registry


def build():
    records, paths, current_families = {}, {}, {}
    summaries = []
    labels_file = ROOT / "data/catalog-family-labels.tsv"
    labels = dict(line.split("\t", 1) for line in labels_file.read_text(encoding="utf-8").splitlines())
    historical_titles = {
        "Hodge and Kuga–Satake results for all projective K3 surfaces": "射影 K3 曲面的霍奇与 Kuga–Satake 问题",
        "Local smoothing in three dimensions": "三维波动方程的局部光滑化",
        "Separation of VP and VNP over every field": "所有域上的 VP 与 VNP 分离",
    }
    for day, sha in RELEASES:
        rows, families = parse(sha)
        summaries.append({"date": day, "commit": sha, "count": len(rows), "families": len(families)})
        current_families.update(families)
        active = set()
        for path, (family, title, abstract) in rows.items():
            key = slug(path)
            if key in active:
                raise ValueError(f"Duplicated manuscript identity {key}")
            active.add(key)
            link = source_url(sha, path)
            if key not in records:
                records[key] = {"id": "oai-" + hashlib.sha256(key.encode()).hexdigest()[:16],
                                "date": day, "initial": day == RELEASES[0][0], "history": [], "problemIds": [],
                                "author": "OpenAI 内部模型"}
            r = records[key]
            previous = r.get("family")
            group_title = families[family]["title"]
            group_zh = historical_titles.get(group_title, labels[family])
            if not r["history"] or paths[key] != path:
                kind = "修订" if r["history"] else "公开"
                r["history"].append({"date": day, "kind": kind, "url": link, "family": family,
                                     "title": title, "familyTitle": group_title, "familyZh": group_zh})
                if kind == "修订":
                    r["history"][-2]["abstract"] = r["abstract"]
                r["status"] = "已修订" if kind == "修订" else "已公开"
            elif previous != family or r.get("familyTitle") != group_title:
                r["history"].append({"date": day, "kind": "成果组调整", "url": link, "family": family,
                                     "familyTitle": group_title, "familyZh": group_zh})
            paths[key] = path
            r.update({"title": title, "family": family, "field": families[family]["field"],
                      "url": link, "abstract": abstract, "familyTitle": group_title, "familyZh": group_zh})
        for key in set(records) - active:
            r = records[key]
            if r["status"] in ("已撤回", "后续论文已涵盖"):
                continue
            kind = "后续论文已涵盖" if key == "vp-and-vnp-are-different" else "已撤回"
            r["history"].append({"date": day, "kind": kind, "url": source_url(sha, "history.md")})
            r["status"] = kind
    sha = RELEASES[-1][1]
    for key, r in records.items():
        family = current_families[r["family"]]
        if family["lean"] and r["status"] != "已撤回":
            r["familyLeanUrl"] = source_url(sha, family["lean"])
    vet = json.loads(read("mathvet-challenge-status.json"))
    challenges = vet["challenges"]
    pass_dates = json.loads(read("mathvet-pass-dates.json"))
    for ch in challenges:
        directory = ch.get("paper_dir")
        if not directory:
            continue
        key = slug("preprints/" + directory + "/paper.pdf")
        if key not in records:
            continue
        r = records[key]
        check = {
            "id": ch["challenge"], "title": ch["result_label"], "theorems": ch["theorem_names"], "url": ch["lean_url"],
            "familyVerdict": ch["family_verdict"], "machineCheck": ch["machine_check"],
        }
        if ch["challenge"] in pass_dates:
            passed = pass_dates[ch["challenge"]]
            check["reviewedOn"] = passed["day"]
            check["reviewedUrl"] = f"https://github.com/mathvet/mathvet/blob/{passed['sha']}/reviews/openai-math/challenge-status.json"
            check["firstLeanUrl"] = passed.get("upstream")
        r.setdefault("checks", []).append(check)
    history_changes = {
        "The rational Hodge conjecture for CM abelian varieties": [(2,"新增形式化"),(3,"修复 Comparator 命名空间")],
        "The maximum number of mutually unbiased bases in dimension six": [(2,"补发计算证书与检查器")],
    }
    notes = json.loads(read("version-notes.json"))
    for key, note in notes.items():
        record = records[key]
        entry = next(h for h in record["history"] if h["date"] == RELEASES[1][0])
        entry["notesUrl"] = note["url"]
        if entry["kind"] == "已撤回":
            entry["note"] = "原稿的稳定化迹消去论证有符号错误，另两稿依赖该步骤。作者撤回页标注 10 月 6 日；本条按版本日志公开更新日 10 月 7 日回放。"
        elif note["note"].startswith(("This version updates a citation", "This version updates citations")):
            entry["note"] = "只更新对同批其他手稿的版本引用。"
        else:
            entry["note"] = re.split(r"; see the \[previous version\]", note["note"])[0].strip()
    for r in records.values():
        for idx, change in history_changes.get(r["title"], []):
            day, commit = RELEASES[idx]
            r["history"].append({"date":day,"kind":change,"family":r["family"],"url":source_url(commit,"history.md")})
        r["history"].sort(key=lambda h:h["date"])
    connect_featured(records)
    make_problems(records, challenges)
    by_id = {record["id"]: record for record in records.values()}
    data = ROOT / "data"
    for file in [data / "openai-dec12.json", *sorted(data.glob("update-????-??-??*.json"))]:
        release = json.loads(file.read_text(encoding="utf8"))
        for manuscript, problems in release.get("links", {}).items():
            by_id[manuscript]["problemIds"].extend(problems)
    for r in records.values():
        r["problemIds"] = list(dict.fromkeys(r["problemIds"]))
    registry = index_paper_targets(records, challenges)
    initial = [r for r in records.values() if r["initial"]]
    assert len(initial) == 722
    assert len({r["history"][0]["family"] for r in initial}) == 372
    assert len(set(r["id"] for r in records.values())) == len(records)
    catalog = {"cutoff": "2026-12-19T16:04:00Z", "initialCommit": RELEASES[0][1], "commit": sha,
               "releases": summaries, "initialCount": len(initial), "initialFamilies": 372,
               "historyUrl": source_url(sha,"history.md"), "source": source_url(sha,"CONTENTS.md"),
               "mathvetUrl": f"https://github.com/mathvet/mathvet/tree/{MATHVET}/reviews/openai-math",
               "targets": registry, "manuscripts": list(records.values())}
    OUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(records), Counter(r["status"] for r in records.values()), summaries)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--fetch", action="store_true", help="download the pinned upstream metadata")
    if parser.parse_args().fetch:
        CACHE.mkdir(exist_ok=True, parents=True)
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(fetch, sources()))
        fetch_review_dates()
        extra_theorems()
        fetch_version_notes()
    build()
