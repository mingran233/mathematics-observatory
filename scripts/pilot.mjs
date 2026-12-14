import { endDate } from "../src/core.ts";
import { collections } from "../src/pilot.ts";
import { createHash } from "node:crypto";
const check = (ok, id) => {
  if (!ok) throw Error("试点引用或字段错误 " + id);
};
function index(rows, key) {
  const out = new Map();
  for (const row of rows) {
    const id = key(row);
    check(id && !out.has(id), "重复或空 ID " + id);
    out.set(id, row);
  }
  return out;
}
const group = (rows, key) => Object.groupBy(rows, (x) => x[key]);
const date = (s) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);
export function pilotIndex(db, catalog, cohort, bundles) {
  const fields = {
    progress:
      "problemId eventId evidenceId targetId source publicDate version locator kinds relation method verdict action summary scope remaining math mathDate equivalence chain priorId sourceId tex",
    records:
      "evidenceId metric domain definition side value expression precision",
    reviews:
      "reviewId sourceId version targetId selection decision reason reviewedAt candidateId linked statement sub canonical alias",
    independent:
      "targetId statement reason source locator decision candidateId sub reviewedAt linked canonical alias",
    members: "problemId collection reason source role reviewedAt",
    exceptions: "sourceId publicDate source locator summary",
  };
  const items = (k) =>
    bundles
      .flatMap((x) => x[k] || [])
      .map((row) =>
        Object.fromEntries(
          fields[k]
            .split(" ")
            .filter((f) => Object.hasOwn(row, f))
            .map((f) => [f, row[f]]),
        ),
      );
  const progress = items("progress"),
    records = items("records"),
    reviews = items("reviews"),
    independent = items("independent"),
    members = items("members"),
    exceptions = items("exceptions");
  const ps = index(db.problems, (p) => p.id),
    ms = index(catalog.manuscripts, (m) => m.id),
    ev = index(progress, (e) => e.evidenceId);
  for (const key of ["launch", "linked", "sample", "problems", "targets"])
    index(cohort[key], (x) => x);
  check(
    cohortDigest(cohort) ===
      "f003bb1cb30e37fabb9c1ff3cf600aef35e41a738fc3553fed7e714e116777db",
    "基线变动，请新建批次",
  );
  check(
    cohort.unit === "manuscript" &&
      cohort.launch.length === 722 &&
      cohort.linked.length === 121 &&
      cohort.sample.length === 30 &&
      cohort.problems.length === 12 &&
      cohort.targets.length === 10,
    "冻结样本",
  );
  for (const id of cohort.launch) check(ms.get(id)?.initial, id);
  for (const id of cohort.linked) check(cohort.launch.includes(id), id);
  for (const id of cohort.problems)
    check(ps.has(id) && progress.some((e) => e.problemId === id), id);
  for (const e of progress) {
    const p = ps.get(e.problemId),
      event = p?.events.find((x) => x.id === e.eventId),
      id = e.evidenceId;
    check(
      event &&
        e.targetId &&
        e.locator &&
        e.version &&
        e.summary &&
        e.scope &&
        e.kinds?.length &&
        e.method &&
        e.relation &&
        /^https:\/\//.test(e.source),
      id,
    );
    check(
      ["特例", "原命题", "已证等价", "辅助", "弱化", "待判定"].includes(
        e.relation,
      ) &&
        ["作者手稿", "形式化核验", "独立数学核验", "同行评审"].includes(
          e.method,
        ),
      id,
    );
    check(
      Array.isArray(e.kinds) &&
        e.kinds.every((k) =>
          [
            "特例",
            "部分结论",
            "界限改进",
            "等价转化",
            "完整证明主张",
            "反例主张",
            "新方法",
            "核验",
          ].includes(k),
        ),
      id,
    );
    check(
      typeof e.publicDate === "string" &&
        /^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.publicDate),
      id,
    );
    check(
      date(endDate(e.publicDate)) &&
        endDate(e.publicDate) <= db.cutoff.slice(0, 10) &&
        (!e.mathDate ||
          (date(endDate(e.mathDate)) &&
            endDate(e.mathDate) <= endDate(e.publicDate))),
      id,
    );
    check(
      ["发布", "修订", "替代", "撤回"].includes(e.action) &&
        ["通过", "失败", "部分通过", "待定"].includes(e.verdict),
      id,
    );
    if (e.relation === "已证等价") check(e.equivalence, id);
    if (["特例", "弱化", "辅助", "待判定"].includes(e.relation))
      check(e.remaining, id);
    if (e.sourceId) {
      const m = ms.get(e.sourceId),
        v = m?.history.find((x) => x.date === e.version);
      check(m?.problemIds.includes(p.id) && v && v.date === e.publicDate, id);
      if (e.tex) {
        const ref = catalog.targets[e.tex]?.refs.find(
          (r) => r.paper === m.id && r.date === v.date,
        );
        check(v.targets?.includes(e.tex) && ref, id);
        e.texUrl = ref.url;
      }
    } else
      check(
        e.publicDate === event.date &&
          (e.source === event.source || e.source === event.source + "v1"),
        id,
      );
    check((e.action === "发布") === !e.priorId, id);
    const seen = new Set([id]);
    for (let curr = e; curr.priorId;) {
      const old = ev.get(curr.priorId);
      check(
        old &&
          !seen.has(old.evidenceId) &&
          old.problemId === e.problemId &&
          old.targetId === e.targetId &&
          (old.chain || old.sourceId || old.eventId) ===
            (e.chain || e.sourceId || e.eventId) &&
          endDate(old.publicDate) <= endDate(curr.publicDate),
        id,
      );
      seen.add(old.evidenceId);
      curr = old;
    }
  }
  index(records, (r) =>
    [r.evidenceId, r.metric, r.definition, r.domain, r.side].join("/"),
  );
  for (const r of records)
    check(
      ev.has(r.evidenceId) &&
        r.metric &&
        r.definition &&
        r.domain &&
        r.expression &&
        Number.isFinite(r.value) &&
        ["upper", "lower"].includes(r.side),
      r.evidenceId,
    );
  index(members, (x) => x.problemId + "/" + x.collection);
  for (const x of members) {
    const p = ps.get(x.problemId),
      event = p?.events.find((e) => e.source === x.source);
    check(
      event ||
        p?.sources.some((s) => s.url === x.source) ||
        db.collections.millennium.some(
          (t) => t.ids.includes(x.problemId) && t.url === x.source,
        ),
      x.problemId,
    );
    if (event) x.publicDate = endDate(event.date);
  }
  for (const x of members)
    check(
      ps.has(x.problemId) &&
        collections.includes(x.collection) &&
        date(x.reviewedAt) &&
        x.reason &&
        /^https:\/\//.test(x.source) &&
        (x.collection !== "AI 成果" || x.role),
      x.problemId,
    );
  index(reviews, (r) => r.reviewId);
  index(reviews, (r) => [r.sourceId, r.version, r.targetId].join("/"));
  for (const id of cohort.sample) {
    check(cohort.launch.includes(id) && !cohort.linked.includes(id), id);
    const v = ms.get(id).history[0];
    for (const t of v.targets)
      check(
        reviews.some(
          (x) => x.sourceId === id && x.version === v.date && x.targetId === t,
        ),
        id + " " + t,
      );
  }
  for (const x of reviews) {
    const v = ms.get(x.sourceId)?.history.find((v) => v.date === x.version);
    const ref = catalog.targets[x.targetId]?.refs.find(
      (r) => r.paper === x.sourceId && r.date === x.version,
    );
    check(
      v?.targets?.includes(x.targetId) &&
        ref &&
        x.selection &&
        x.reviewedAt >= v.date &&
        cohort.sample.includes(x.sourceId),
      x.reviewId,
    );
    x.source = ref.url;
  }
  const targets = index(independent, (x) => x.targetId);
  for (const id of cohort.targets) check(targets.has(id), id);
  for (const x of independent)
    check(
      cohort.targets.includes(x.targetId) &&
        x.statement &&
        x.locator &&
        /^https:\/\//.test(x.source),
      x.targetId,
    );
  const decisions = [...reviews, ...independent];
  index(
    decisions.filter((x) => x.decision === "候选新题"),
    (x) => x.candidateId,
  );
  for (const x of decisions) {
    check(
      date(x.reviewedAt) &&
        x.reason &&
        ["关联已有问题", "候选新题", "仅目录", "待核验", "重复或合并"].includes(
          x.decision,
        ),
      x.targetId,
    );
    if (x.decision === "候选新题")
      check(
        !ps.has(x.candidateId) &&
          x.statement &&
          db.taxonomy.some((f) => f.subs.some((s) => s.name === x.sub)),
        x.targetId,
      );
    if (x.decision === "关联已有问题") check(ps.has(x.linked), x.targetId);
    if (x.decision === "重复或合并")
      check(
        x.alias && (targets.has(x.canonical) || catalog.targets[x.canonical]),
        x.targetId,
      );
  }
  for (const x of exceptions)
    check(
      ms.get(x.sourceId)?.history.some((v) => v.date === x.publicDate) &&
        x.locator &&
        x.summary &&
        x.source,
      x.sourceId,
    );
  const papers = catalog.manuscripts.map((m) => ({
    id: m.id,
    date: m.date,
    title: m.history[0].title,
    linked: !!m.problemIds.length,
    retired: m.history.find((v) =>
      ["已撤回", "后续论文已涵盖"].includes(v.kind),
    )?.date,
  }));
  const reviewThrough = [...decisions, ...members]
    .map((x) => x.reviewedAt)
    .sort()
    .at(-1);
  return {
    reviewThrough,
    cohort,
    progress,
    records,
    reviews,
    independent,
    members,
    exceptions,
    papers,
    byProblem: group(progress, "problemId"),
    byVersion: Object.groupBy(
      progress.filter((e) => e.sourceId),
      (x) => x.sourceId + "/" + x.version,
    ),
    bySet: Object.fromEntries(
      Object.entries(group(members, "collection")).map(([s, xs]) => [
        s,
        xs.map((x) => x.problemId),
      ]),
    ),
  };
}
export const cohortDigest = (c) =>
  createHash("sha256").update(JSON.stringify(c)).digest("hex");
