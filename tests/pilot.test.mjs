import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compile } from "../scripts/import.mjs";
import { cohortDigest, pilotIndex } from "../scripts/pilot.mjs";
import {
  directions,
  manuscripts,
  reviewStats,
  replay,
  stairs,
  matches,
  selectProgress,
} from "../src/pilot.ts";
import { at } from "../src/core.ts";
import { compare } from "../scripts/pilot-audit.mjs";
const db = compile({ write: false }),
  p = db.pilot,
  d = db.cutoff.slice(0, 10);
const read = (name) =>
  JSON.parse(fs.readFileSync("data/" + name + ".json", "utf8"));
const catalog = read("catalog");
const fixture = (id, day, extra = {}) => ({
  eventId: id,
  evidenceId: id,
  publicDate: "2026-01-0" + day,
  targetId: "t",
  kinds: ["特例"],
  action: "发布",
  verdict: "待定",
  ...extra,
});
test("冻结批次与分类不改变全站问题、热图与各截点首解", () => {
  assert.equal(
    cohortDigest(p.cohort),
    "f003bb1cb30e37fabb9c1ff3cf600aef35e41a738fc3553fed7e714e116777db",
  );
  assert.ok(compare(compile({ pilot: false, write: false }), db) >= 218);
  const launch = manuscripts(p, d, "固定首发");
  assert.equal(launch.rows.length, 722);
  assert.equal(p.cohort.linked.length, 121);
  assert.equal(manuscripts(p, "2026-10-05", "固定首发").rows.length, 0);
  assert.equal(
    manuscripts(p, d, "当日在册").rows.length,
    catalog.manuscripts.filter(
      (x) => !["已撤回", "后续论文已涵盖"].includes(x.status),
    ).length,
  );
  assert.equal(
    manuscripts(p, d, "历史全部").rows.length,
    catalog.manuscripts.length,
  );
  const dir = directions(db, db.problems, d);
  assert.equal(dir.rows.length, db.taxonomy.flatMap((f) => f.subs).length);
  assert.equal(
    dir.rows.flatMap((x) => x.ids).length + dir.unmapped.length,
    db.problems.length,
  );
});
test("一稿多题分别匹配，四项例外集不污染整数目标", () => {
  const id = "oai-b4926e8bc217fc36";
  const rows = p.byVersion[id + "/2026-12-12"];
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.filter((x) => x.locator === "ClassicalABC").map((x) => x.problemId),
    ["abc-integer"],
  );
  assert.equal(
    rows.find((x) => x.problemId === "abc-rational").relation,
    "待判定",
  );
  assert.equal(
    manuscripts(p, d, "历史全部").linked.filter((x) => x.id === id).length,
    1,
  );
  assert.equal(p.exceptions[0].locator, "MinimalFourTermException");
  assert.equal(replay(rows, "2026-12-11").history.length, 0);
});
test("替代与撤回按链处理，同日并列，独立证明保留", () => {
  const rows = [
    fixture("a", 1),
    fixture("b", 1),
    fixture("c", 2, { priorId: "a", action: "替代" }),
    fixture("d", 3, { priorId: "c", action: "撤回" }),
  ];
  assert.equal(replay(rows, "2026-01-01").summary.length, 2);
  assert.deepEqual(
    replay(rows, "2026-01-02").summary.map((x) => x.eventId),
    ["c"],
  );
  assert.deepEqual(
    replay(rows, d).active.map((x) => x.eventId),
    ["b"],
  );
  assert.equal(replay(p.byProblem.hodge, "2026-10-06").withdrawals.length, 0);
  assert.equal(replay(p.byProblem.hodge, "2026-10-07").summary.length, 0);
  assert.equal(
    replay(p.byProblem.bsd, "2026-10-07").summary[0].mathDate,
    "2026-10-06",
  );
});
test("核验变化不推进数学日期，分歧不覆盖，特例不结案", () => {
  const rows = [
    fixture("a", 1, { chain: "one" }),
    fixture("b", 2, {
      math: false,
      chain: "one",
      verdict: "通过",
      method: "形式化核验",
    }),
    fixture("c", 3, { math: false, chain: "one", verdict: "失败" }),
  ];
  const r = replay(rows, d);
  assert.equal(r.summary[0].eventId, "a");
  assert.equal(r.changes[0].eventId, "c");
  assert.equal(r.conflicts.length, 2);
  assert.equal(
    at({ events: rows.map((e) => ({ ...e, date: e.publicDate })) }, d).state,
    "open",
  );
  assert.equal(
    selectProgress(
      rows,
      d,
      new URLSearchParams({ activity: "存在核验分歧", method: "形式化核验" }),
    ).length,
    1,
  );
  assert.equal(
    replay(p.byProblem.rh, "2026-11-21").summary[0].publicDate,
    "2026-11-20",
  );
});
test("上下界按口径比较，精度并列，撤回重算", () => {
  const rows = [
    fixture("a", 1),
    fixture("b", 2),
    fixture("c", 3),
    fixture("d", 4, { action: "撤回", priorId: "b" }),
    fixture("e", 5),
  ];
  const bounds = ["a", "b", "c", "e"].map((evidenceId, i) => ({
    evidenceId,
    domain: i === 2 ? "B" : "A",
    side: "upper",
    value: [3, 2, 1, 3.01][i],
    precision: 0.01,
  }));
  assert.equal(stairs(rows, bounds, "2026-01-03")[0].at(-1).value, 2);
  const out = stairs(rows, bounds, d);
  assert.equal(out.length, 2);
  assert.deepEqual(
    out[0].map((x) => x.value),
    [3, 3.01],
  );
  assert.deepEqual(
    stairs(
      rows,
      bounds.map((x) => ({ ...x, side: "lower" })),
      "2026-01-03",
    )[0].map((x) => x.value),
    [3],
  );
});
test("三集合交并按问题去重，未分类仍保留", () => {
  const params = new URLSearchParams({ sets: "经典难题,现代前沿,AI 成果" });
  const result = () =>
    db.problems.filter((x) => matches(x, p, d, params)).map((x) => x.id);
  assert.equal(result().length, new Set(Object.values(p.bySet).flat()).size);
  params.set("allSets", "1");
  assert.ok(result().includes("navier-stokes"));
  assert.ok(db.problems.every((x) => matches(x, p, d, new URLSearchParams())));
});
test("多目标有一项未决即未审结，公开日与审阅日分开", () => {
  const copy = structuredClone(p),
    x = copy.reviews.find((x) =>
      copy.reviews.some((y) => x !== y && y.sourceId === x.sourceId),
    );
  x.decision = "仅目录";
  assert.ok(!reviewStats(copy, p.reviewThrough).done.includes(x.sourceId));
  assert.equal(reviewStats(p, "2026-12-13").reviews.length, 0);
  assert.equal(new Set(p.reviews.map((x) => x.sourceId)).size, 30);
  assert.equal(p.independent.length, 10);
});
test("拒绝孤立、重复、跨目标、自指、循环与错误版本", () => {
  for (const mutate of [
    (x) => (x.progress[0].eventId = "bad"),
    (x) => x.progress.push(x.progress[0]),
    (x) =>
      Object.assign(x.progress[0], {
        action: "撤回",
        priorId: x.progress[0].evidenceId,
      }),
    (x) =>
      (x.progress.find((e) => e.action === "撤回").priorId =
        x.progress[0].evidenceId),
    (x) => (x.progress.find((e) => e.sourceId).version = "2021-01-01"),
    (x) => (x.reviews[0].targetId = "bad"),
    (x) => delete x.members.find((e) => e.role).role,
    (x) => (x.independent.at(-1).candidateId = "rh"),
    (x) => {
      const first = x.progress[0];
      x.progress.push({
        ...first,
        evidenceId: "cycle",
        action: "修订",
        priorId: first.evidenceId,
      });
      Object.assign(first, { action: "修订", priorId: "cycle" });
    },
  ]) {
    const b = { ...read("pilot-progress"), ...read("pilot-reviews") };
    mutate(b);
    assert.throws(() => pilotIndex(db, catalog, p.cohort, [b]), /试点/);
  }
});
