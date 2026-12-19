import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { compile } from "../scripts/import.mjs";
import {
  at,
  endDate,
  known,
  stats,
  match,
  earnActivity,
  eventModels,
} from "../src/core.ts";
const db = compile(),
  last = db.cutoff.slice(0, 10),
  get = (id) => db.problems.find((p) => p.id === id);
test("12 月 12 日官方批次、手稿、验证范围与历史状态一致", () => {
  const c = JSON.parse(fs.readFileSync("data/catalog.json", "utf8"));
  const scopes = JSON.parse(fs.readFileSync("data/catalog-scopes.json", "utf8"));
  const batch = db.batches.find(b => b.id === "openai-dec12");
  const papers = c.manuscripts.filter(m => m.date === batch.date);
  assert.deepEqual(papers.map(m => m.id).sort(), batch.papers.map(m => m.id).sort());
  assert.equal(papers.length, batch.manuscripts);
  for (const [group, count, links] of [["382",8,24],["383",3,14],["384",1,5]]) {
    assert.equal(papers.filter(m => m.family === group).length, count);
    assert.equal(scopes[group].targets.length, links);
  }
  for (const p of db.problems.filter(p => p.events.some(e => e.batch === batch.id)))
    assert.ok(papers.some(m => m.problemIds.includes(p.id)), p.id);
  for (const id of ["schanuel","abc-integer","abc-number-fields","dedekind-erh","four-exponentials"]) {
    assert.equal(at(get(id),"2026-12-11").state,"open");
    assert.equal(at(get(id),batch.date).first.date,batch.date);
  }
  for (const id of ["rh","dirichlet-grh"])
    assert.equal(at(get(id),batch.date).first.date,"2026-11-20");
  for (const id of ["abc-rational","padic-schanuel","mumford-tate-abelian","vojta"])
    assert.equal(at(get(id),batch.date).state,"open");
});
test("独立 ID、目录、专题和父子分类可对账", () => {
  const c = JSON.parse(fs.readFileSync("data/catalog.json", "utf8")),
    first = c.manuscripts.filter((m) => m.initial);
  assert.equal(first.length, 722);
  assert.equal(new Set(first.map((m) => m.history[0].family)).size, 372);
  const dec12 = c.releases.find(r => r.date === "2026-12-12");
  assert.equal(dec12.commit, "0a7d702ba75db81ba09de7600adeefcd637588c1");
  assert.equal(dec12.count, 748);
  assert.equal(c.manuscripts.filter(m => m.date <= dec12.date).length, 752);
  assert.equal(c.commit, c.releases.at(-1).commit);
  assert.equal(c.releases.at(-1).count,
    c.manuscripts.filter(m => !["已撤回", "后续论文已涵盖"].includes(m.status)).length);
  assert.equal(
    new Set(c.manuscripts.map((m) => m.id)).size,
    c.manuscripts.length,
  );
  assert.equal(db.taxonomy.length, 15);
  assert.equal(db.coverage.length, 110);
  assert.equal(
    new Set(db.coverage.map((c) => c.field + "/" + c.sub)).size,
    110,
  );
  assert.equal(db.collections.millennium.length, 7);
  assert.deepEqual(
    db.collections.hilbert.map((p) => p.number),
    Array.from({ length: 23 }, (_, i) => i + 1),
  );
  const sums = db.taxonomy.map(
    (f) => db.problems.filter((p) => p.field === f.field).length,
  );
  assert.ok(sums.every(Boolean));
  assert.equal(
    sums.reduce((a, b) => a + b),
    new Set(db.problems.map((p) => p.id)).size,
  );
  for (const p of db.problems) {
    assert.ok(p.sources.length, p.id);
    assert.ok(db.rarity[p.rarity]?.reason, p.id);
    for (const s of p.sources) assert.match(s.url, /^https?:\/\//);
  }
});
test("星图、题页和目录共享稳定的数据", () => {
  const catalog = JSON.parse(fs.readFileSync("data/catalog.json","utf8"));
  for (const m of catalog.manuscripts) {
    for (const revision of m.history.filter(r=>r.title)) {
      assert.ok(revision.targets.length, m.id);
      for (const key of revision.targets) {
        const target = catalog.targets[key];
        assert.ok(target.statement && target.refs.some(r=>r.paper===m.id && r.date===revision.date && /#L\d+/.test(r.url)),key);
      }
    }
  }
  assert.equal(new Set(db.problems.map(p=>p.rarity)).size,4);
  assert.equal(at(get("hadwiger-minor"),last).state,"open");
  assert.equal(at(get("collatz"),last).state,"open");
  for (const f of db.taxonomy) for(const s of f.subs)
    assert.ok(db.problems.some(p=>p.field===f.field && p.sub===s.name), f.field+"/"+s.name);
});
test("首解、公告和后续形式化按当日公开记录计算", () => {
  const p = get("hopf-s6");
  assert.equal(at(p, "2026-08-23").lead, "open");
  assert.equal(at(p, "2026-08-27").lead, "ai");
  assert.equal(at(p, "2026-08-27").first.lead, "joint");
  const f = get("fermat");
  assert.equal(at(f, "2000-01-01").lead, "human");
  assert.equal(at(f, last).lead, "human");
  assert.ok(at(f, last).events.some((e) => eventModels(e).length));
  assert.equal(at(get("effective-mordell"), "2026-12-11").lead, "open");
  assert.equal(at(get("effective-mordell"), "2026-12-16").first.lead, "joint");
  assert.equal(at(get("beal"), "2026-12-15").lead, "ai");
  assert.equal(at(get("mordell"), last).lead, "human");
  assert.equal(at(get("unit-distance"), last).state, "refuted");
  assert.equal(at(get("unit-distance-extremal"), last).state, "open");
  assert.equal(at(get("omega"), "2026-10-07").state, "open");
  assert.equal(at(get("omega"), "2026-11-24").state, "solved");
  const t = stats(db.problems, last);
  assert.equal(t.ai + t.human + t.open, t.all);
  assert.equal(endDate("2024-02"), "2024-02-29");
  assert.equal(endDate("1966"), "1966-12-31");
  const unknown = { events: [], since: null };
  assert.equal(known(unknown, "1960-01-01", last), false);
  assert.equal(known(unknown, last, last), true);
});
test("搜索、模型协作和活跃度去重", () => {
  for (const [q, id] of [
    ["挂谷", "kakeya"],
    ["Kakeya", "kakeya"],
    ["S6", "hopf-s6"],
    ["S⁶", "hopf-s6"],
    ["NS", "navier-stokes"],
    ["RH", "rh"],
    ["VP vs VNP", "vp-vnp"],
    ["矩阵乘法", "omega"],
    ["有效 Mordell", "effective-mordell"],
  ])
    assert.ok(match(get(id), q), q);
  const event = get("zeta-sixth-moment").events.at(-1);
  assert.ok(eventModels(event).includes("Fable 5.2"));
  const p = get("omega"),
    e = p.events.at(-1);
  assert.deepEqual(
    earnActivity([
      { p, e },
      { p, e },
    ]),
    [{ field: p.field, n: 1 }],
  );
  assert.deepEqual(
    earnActivity([
      {
        p: get("effective-mordell"),
        e: get("effective-mordell").events.find(e => e.batch === "alpoge-dec7"),
      },
    ]),
    [],
  );
});
test("重复导入字节一致", () => {
  const digest = () =>
    crypto
      .createHash("sha256")
      .update(fs.readFileSync("dist/assets/snapshot.js"))
      .digest("hex");
  const before = digest();
  compile();
  assert.equal(digest(), before);
});
