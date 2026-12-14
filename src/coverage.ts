import { a, esc as h, link } from "./ui";
import {
  collections,
  directions,
  manuscripts,
  reviewStats,
  replay,
} from "./pilot";
export const ratio = (n: number, m: number) =>
  m ? n + " / " + m + " · " + ((100 * n) / m).toFixed(1) + "%" : "不适用";
export function coverage(ctx: any) {
  const { db, ps, d, params, parts } = ctx,
    data = db.pilot;
  if (!data) return "";
  const c = data.cohort,
    views = ["问题覆盖", "手稿关联", "审阅进度"],
    view = params.get("view") || views[0];
  const tabs = (values: string[], key: string, current: string) =>
    '<div class="archive-tabs">' +
    values
      .map((v) => a(parts, v, v === current ? "on" : "", { [key]: v }))
      .join("") +
    "</div>";
  const drill = (label: string, items: string[]) =>
    `<details><summary>${h(label)}</summary>${items.length ? "<ol>" + items.map((x) => "<li>" + x + "</li>").join("") + "</ol>" : "<p>暂无样本</p>"}</details>`;
  const problem = (id: string) =>
    a(
      ["problem", id],
      h(ctx.all.find((p: any) => p.id === id)?.zh || id),
      "inklink",
    );
  const paper = (x: any) =>
    a(["archive", "catalog", x.id], h(x.title), "inklink");
  const papers = new Map<string, any>(data.papers.map((x: any) => [x.id, x]));
  const ids = (label: string, xs: string[]) =>
    drill(label + " " + xs.length, xs.map(problem));
  let html =
    tabs(views, "view", view) +
    `<p>公开日截至 ${h(d)} · 按当前分类与关联回看，历史收录时间未知。试点候选不计入全站。</p>`;
  if (view === views[1]) {
    const batches = ["固定首发", "当日在册", "历史全部"],
      batch = params.get("cohort") || batches[0];
    const { rows, linked, unlinked } = manuscripts(data, d, batch);
    const selected = reviewStats(
      data,
      params.get("reviewDate") || data.reviewThrough,
    ).reviews;
    const sample = (x: any) => selected.some((r: any) => r.sourceId === x.id);
    const entry = (x: any) =>
      paper(x) +
      (sample(x)
        ? " · " +
          h(
            selected
              .filter((r: any) => r.sourceId === x.id)
              .some((r: any) => r.decision === "待核验")
              ? "待核验"
              : selected.find((r: any) => r.sourceId === x.id).decision,
          )
        : " · 关联情况待审");
    return (
      html +
      tabs(batches, "cohort", batch) +
      `<h3>关联率　${ratio(linked.length, rows.length)}</h3><p>至少关联一道题的手稿 ID ÷ 本批公开手稿 ID。首发基线 121 / 722，撤回稿保留在历史中。标题取首版。</p>` +
      drill(
        "未关联 " + unlinked.length,
        unlinked
          .slice()
          .sort(
            (x: any, y: any) =>
              Number(sample(y)) - Number(sample(x)) ||
              Number(
                selected.some(
                  (r: any) => r.sourceId === y.id && r.decision === "仅目录",
                ),
              ) -
                Number(
                  selected.some(
                    (r: any) => r.sourceId === x.id && r.decision === "仅目录",
                  ),
                ),
          )
          .map(entry),
      ) +
      drill("已关联 " + linked.length, linked.map(paper)) +
      drill("本批全部 " + rows.length, rows.map(paper))
    );
  }
  if (view === views[2]) {
    const current = data.reviewThrough;
    const requested = params.get("reviewDate");
    const date =
      requested && requested <= current && /^\d{4}-\d\d-\d\d$/.test(requested)
        ? requested
        : current;
    const { reviews, done, independent, classified, linked } = reviewStats(
      data,
      date,
    );
    const conflicts = Object.entries(data.byProblem).flatMap(([id, x]: any) => {
      const r = replay(x, d);
      return r.withdrawals.length || r.conflicts.length ? [problem(id)] : [];
    });
    const review = (id: string) => {
      const items = reviews.filter((x: any) => x.sourceId === id);
      return (
        paper(papers.get(id)) +
        (items.length
          ? items
              .map(
                (x: any) =>
                  `<p>${h(x.selection)} · ${h(x.reviewedAt)} · ${h(x.decision)} · ${link(x.source, x.targetId)}<br>${h(x.reason)}</p>`,
              )
              .join("")
          : " · 关联情况待审")
      );
    };
    const target = (t: any) =>
      `${link(t.source, t.locator)} · ${h(t.decision)} · ${h(t.reviewedAt)}<p>${h(t.statement)}</p>${h(t.reason)} ${t.linked ? problem(t.linked) : h(t.candidateId + " · " + t.sub)}`;
    return (
      html +
      `<label>本站审阅日（独立于公开日） <input type="date" data-key="reviewDate" max="${h(current)}" value="${h(date)}"></label>
 <h3>优先复核</h3>` +
      drill(
        "争议或撤回",
        conflicts.concat(
          data.exceptions
            .filter((x: any) => x.publicDate <= d)
            .map(
              (x: any) => paper(papers.get(x.sourceId)) + " · " + h(x.locator),
            ),
        ),
      ) +
      drill(
        "低样本方向（主归属 ≤ 1）",
        directions(db, ps, d)
          .rows.filter((x: any) => x.ids.length <= 1)
          .map((x: any) => h(x.name) + " " + x.ids.map(problem).join("")),
      ) +
      `<h3>清单覆盖　${ratio(linked.length, c.targets.length)}</h3><p>对应独立题的目标 ÷ 冻结拆题目标。Clay 及平面图综述各五项。</p>` +
      drill("已对应 " + linked.length, linked.map(target)) +
      drill(
        "缺口与候选 " + (independent.length - linked.length),
        independent.filter((x: any) => !x.linked).map(target),
      ) +
      drill(
        "拆题表 " + c.targets.length,
        c.targets.map((id: string) => {
          const x = independent.find((t: any) => t.targetId === id);
          return x ? target(x) : h(id) + " · 未审";
        }),
      ) +
      `<h3>手稿审结　${ratio(done.length, c.sample.length)}</h3><p>全部目标已有最终处置的稿件 ÷ 冻结送审稿件。抽样不外推。</p>` +
      drill(
        "待核验 " + (c.sample.length - done.length),
        c.sample.filter((id: string) => !done.includes(id)).map(review),
      ) +
      drill("已审结 " + done.length, done.map(review)) +
      drill("本轮手稿 " + c.sample.length, c.sample.map(review)) +
      `<h3>分类完成　${ratio(classified.length, c.problems.length)}</h3>` +
      ids("已给出入选依据", classified as string[]) +
      ids("本轮送审问题", c.problems)
    );
  }
  const { rows, covered, unmapped } = directions(db, ps, d);
  const direction = (x: any) =>
    `<details><summary>${h(x.name)} · ${x.ids.length} 题 · 开放 ${x.open.length}</summary><div class="pilot-inset">最近分类核对 ${h(x.checked || "未知")}${ids("主归属", x.ids)}${ids("开放", x.open)}${collections.map((s, i) => ids(s, x.sets[i])).join("")}${ids("交叉标签", x.cross)}</div></details>`;
  return (
    html +
    `<h3>方向覆盖　${ratio(covered.length, rows.length)}</h3><p>有主归属题的方向 ÷ 导航方向。有样本不代表充分覆盖。</p>` +
    drill(
      "有样本 " + covered.length,
      covered.map((x: any) => h(x.field + " / " + x.name)),
    ) +
    ids("待映射", unmapped) +
    db.taxonomy
      .map(
        (f: any) =>
          `<details><summary>${h(f.field)} · ${f.subs.length} 个方向</summary><div class="pilot-inset">${rows
            .filter((x: any) => x.field === f.field)
            .map(direction)
            .join("")}</div></details>`,
      )
      .join("")
  );
}
