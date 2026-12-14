import { at, known, endDate, stats } from "../src/core.ts";
import {
  collections,
  directions,
  manuscripts,
  reviewStats,
  unique,
} from "../src/pilot.ts";
import { compile } from "./import.mjs";
import assert from "node:assert/strict";

export function compare(base, db) {
  const dates = unique([
    db.cutoff.slice(0, 10),
    ...base.problems
      .flatMap((p) => [p.since, p.existenceBy, ...p.events.map((e) => e.date)])
      .filter(Boolean)
      .map(endDate),
  ]);
  const last = db.cutoff.slice(0, 10);
  assert.deepEqual(
    db.problems,
    base.problems,
    "问题、事件、方向或首解输入变化",
  );
  assert.deepEqual(db.taxonomy, base.taxonomy);
  function capture(data, d) {
    const visible = data.problems.filter((p) => known(p, d, last));
    return [
      visible.map((p) => {
        const s = at(p, d);
        return [p.id, p.field, p.sub, s.state, s.lead, s.first?.id];
      }),
      stats(visible, d),
      ...data.taxonomy.map((f) =>
        stats(
          visible.filter((p) => p.field === f.field),
          d,
        ),
      ),
    ];
  }
  for (const d of dates)
    assert.deepEqual(capture(db, d), capture(base, d), "回放差异 " + d);
  return dates.length;
}
export function pilotAudit(db) {
  const p = db.pilot,
    c = p.cohort,
    d = db.cutoff.slice(0, 10);
  const count = compare(compile({ pilot: false, write: false }), db);
  const { covered, rows, unmapped } = directions(db, db.problems, d);
  const { reviews, done, classified, independent, linked } = reviewStats(
    p,
    p.reviewThrough,
  );
  const sets = collections.map((s) => p.bySet[s] || []);
  const combo = [1, 2, 3, 4, 5, 6, 7].map((mask) => {
    const wanted = collections.filter((_, i) => mask & (1 << i));
    return (
      "| " +
      wanted.join(" ∩ ") +
      " | " +
      db.problems.filter((x) => wanted.every((s) => p.bySet[s]?.includes(x.id)))
        .length +
      " |"
    );
  });
  const launch = manuscripts(p, d, "固定首发");
  const more = launch.linked.filter((x) => !c.linked.includes(x.id)),
    lost = c.linked.filter((id) => !launch.linked.some((x) => x.id === id));
  const titles = Object.fromEntries(p.papers.map((x) => [x.id, x.title]));
  return [
    "",
    "## 只读试点",
    "",
    "固定样本 [" +
      c.baselineCommit.slice(0, 8) +
      "](https://github.com/mingran233/mathematics-observatory/tree/" +
      c.baselineCommit +
      ")，公开日截至 " +
      d +
      "，本站审阅截至 " +
      p.reviewThrough +
      "。",
    "同输入开关试点对照 " +
      count +
      " 个变化截点，逐题状态、首解、方向和领域统计差异 0。无效引用 0（异常即中止）。",
    "试点新增正式题 0，补正式关联 0，补充证据 " +
      p.progress.length +
      " 条，涉及 " +
      unique(p.progress.map((x) => x.problemId)).length +
      " 题。独立候选 " +
      independent.filter((x) => x.candidateId).length +
      " 项不计入分母。",
    "方向 " +
      covered.length +
      "/" +
      rows.length +
      "，待映射 " +
      unmapped.length +
      " 题。当前分类去重 " +
      unique(sets.flat()).length +
      " 题，未分类 " +
      (db.problems.length - unique(sets.flat()).length) +
      " 题。",
    "",
    "| 集合（含重叠） | 独立问题 |",
    "|---|---:|",
    ...combo,
    "",
    ...["固定首发", "当日在册", "历史全部"].map((k) => {
      const a = manuscripts(p, d, k);
      return "- " + k + "关联 " + a.linked.length + "/" + a.rows.length;
    }),
    "- 首发基准 121/722，关联新增 " +
      more.length +
      "，减少 " +
      lost.length +
      "。未关联 " +
      launch.unlinked.length +
      " 篇，未抽中 " +
      launch.unlinked.filter((x) => !c.sample.includes(x.id)).length +
      " 篇原因未知。",
    "- 审结 " +
      done.length +
      "/" +
      c.sample.length +
      " 篇，" +
      reviews.length +
      " 个目标。分类有据 " +
      classified.length +
      "/" +
      c.problems.length +
      " 题，独立清单对应 " +
      linked.length +
      "/" +
      c.targets.length +
      " 项。",
    "",
    "### 送审手稿与逐目标理由",
    "",
    "| 首版原文 | 选样 | 处置 | 理由或复核条件 |",
    "|---|---|---|---|",
    ...reviews.map(
      (x) =>
        "| [" +
        titles[x.sourceId] +
        "](" +
        x.source +
        ") | " +
        x.selection +
        " | " +
        x.decision +
        " | " +
        x.reason +
        " |",
    ),
    "",
    "### 独立目标拆题表",
    "",
    "| 位置 | 命题 | 处置 | 映射或候选 |",
    "|---|---|---|---|",
    ...independent.map(
      (t) =>
        "| [" +
        t.locator +
        "](" +
        t.source +
        ") | " +
        t.statement +
        " | " +
        t.decision +
        " | " +
        (t.linked || t.candidateId) +
        " |",
    ),
    "",
  ].join("\n");
}
