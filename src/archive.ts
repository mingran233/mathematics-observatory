import {coverage} from "./coverage";
import { esc as h, a, link, loadScript } from "./ui";
import { norm, endDate, at, modes } from "./core";
const tabs = [
  ["catalog", "手稿目录"],
  ["millennium", "千禧年七题"],
  ["hilbert", "希尔伯特 23 问"],
  ["batches", "集中发布"],
  ["people", "人物索引"],
  ["coverage", "覆盖对照"],
  ["method", "收录说明"],
];
export function archive(ctx: any) {
  const { parts, d, db, title, timelineBar, empty, ps, last } = ctx,
    t = parts[1] || "catalog";
  let body = "";
  if (t === "catalog")
    body = '<div id="catalog">' + empty("正在读取本地手稿索引…") + "</div>";
  if (t === "millennium" || t === "hilbert")
    body =
      '<div class="collection">' +
      (db.collections[t] || [])
        .map(
          (it: any) =>
            '<article><b class="number">' +
            String(it.number).padStart(2, "0") +
            "</b><div><h3>" +
            h(it.title) +
            "</h3><p>" +
            h(d === last ? it.summary : "此日期可核对的关联命题见下方。") +
            '</p><div class="chips">' +
            (it.ids || [])
              .filter((id: string) => ps.some((p: any) => p.id === id))
              .map((id: string) =>
                a(
                  ["problem", id],
                  h(ps.find((p: any) => p.id === id).zh) +
                    " · " +
                    h(
                      modes[
                        at(
                          ps.find((p: any) => p.id === id),
                          d,
                        ).state
                      ],
                    ),
                ),
              )
              .join("") +
            "</div>" +
            link(it.url, "问题原表") +
            "</div></article>",
        )
        .join("") +
      "</div>";
  if (t === "batches")
    body = db.batches
      .filter((b: any) => endDate(b.date) <= d)
      .sort((a: any, b: any) => b.date.localeCompare(a.date))
      .map((b: any) => {
        const pool = ps.filter((p: any) =>
          p.events.some((e: any) => e.batch === b.id && endDate(e.date) <= d),
        );
        return (
          '<article class="batch"><time>' +
          h(b.date) +
          "</time><h3>" +
          h(b.title) +
          "</h3><p>" +
          h(
            (b.revisionDate || b.endDate) > d
              ? "已公开的问题与单篇进展见下方。"
              : b.summary,
          ) +
          '</p><div class="chips">' +
          pool.map((p: any) => a(["problem", p.id], h(p.zh))).join("") +
          "</div>" +
          link(b.url, "原始发布") +
          (b.papers ? '<details class="scope"><summary>逐篇查看 ' + b.papers.length + ' 篇手稿</summary>' +
            b.papers.map((m: any) => "<p>" + a(["archive","catalog",m.id], h(m.title), "inklink") + "</p>").join("") + "</details>" : "") +
          (b.id === "alpoge-dec7" ? '<details class="scope"><summary>核对 41 个 Lean 声明文件</summary><p>归档 SHA-256 <code>'+h(db.statements.sha256)+'</code></p>'+
            db.statements.files.map((f:any)=>'<div><code>'+h(f.target)+'</code> · '+(f.placeholder?'公开证明为 sorry 占位':'')+'</div>').join('')+'</details>' : '') +
          (b.id === "alphaproof-nexus"
            ? '<details class="scope"><summary>已发布的证明文件（按原题编号）</summary><p>本次固定提交含 9 个 Erdős 文件和 38 个 OEIS 文件。文件数与论文报告的通过目标数分别统计。</p>' +
              db.proofFiles
                .map(
                  (f: any) =>
                    "<div>" +
                    link(f.source, f.group + " " + f.ref) +
                    " · " +
                    link(f.url, f.file) +
                    "</div>",
                )
                .join("") +
              "</details>"
            : "") +
          " " +
          a(["graph"], "图中查看 " + pool.length + " 道问题", "inklink", {
            batch: b.id,
            node: null,
          }) +
          "</article>"
        );
      })
      .join("");
  if (t === "people") {
    const people = [
      ...new Set<string>(
        ps.flatMap((p: any) =>
          [
            ...(p.proposer || "").split("、"),
            ...at(p, d).events.flatMap((e) => e.people || []),
          ].filter(
            (name: any) =>
              name && !/未详|未定|未知|归属|问题|该|来源|文献|以内/.test(name),
          ),
        ),
      ),
    ].sort((a, b) => a.localeCompare(b, "zh"));
    body =
      '<div class="chips">' +
      people
        .map((name) =>
          a(["graph"], h(name), "", {
            person: name,
            model: null,
            batch: null,
            node: null,
          }),
        )
        .join("") +
      "</div>";
  }
  if (t === "coverage")
    body =
      (db.pilot ? '<section class="pilot">'+coverage(ctx)+'</section><h3>分类与资料出处</h3>' : '') +
      '<p class="muted">按主领域统计本站收录。展开板块可核对细分方向、MSC2020 分类、资料和缺口。</p>' +
      db.taxonomy
        .map(
          (f: any) =>
            '<details class="audit"><summary>' +
            h(f.field) +
            " <small>" +
            f.subs.length +
            " 个方向 · " +
            ps.filter((p: any) => p.field === f.field).length +
            " 道问题</small></summary>" +
            f.subs
              .map((s: any) => {
                const info = db.coverage.filter(
                    (i: any) => i.field === f.field && i.sub === s.name,
                  ),
                  n = ps.filter(
                    (p: any) => p.field === f.field && p.sub === s.name,
                  ).length;
                return (
                  "<div><strong>" +
                  a(["list"], h(s.name), "", {
                    field: f.field,
                    sub: s.name,
                    lead: null,
                  }) +
                  "</strong> <code>MSC " +
                  h(s.msc) +
                  "</code> · " +
                  n +
                  " 道<p>" +
                  info
                    .map(
                      (i: any) =>
                        h(i.scope) +
                        " " +
                        link(i.url, i.source) +
                        (i.gap ? " · " + h(i.gap) : ""),
                    )
                    .join("<br>") +
                  (info.length
                    ? ""
                    : "该方向的权威清单与代表性条目尚待核对。") +
                  "</p></div>"
                );
              })
              .join("") +
            "</details>",
        )
        .join("");
  if (t === "method")
    body =
      '<article class="prose"><h2>怎样计算 AI 攻破率</h2><p>分子为 AI 首次完整证明或首次给出反例的问题数，包含人机合作首解，分母为当日该主领域本站收录的全部独立命题。点击热图的分数可逐题核算。人类已有首解的命题，后来的 AI 新证明只增加事件。</p><h2>何时标为已解决</h2><p>目标命题获得数学界认可的证明，或有对应完整 Lean 证明通过的公开记录，即计为首解。问题状态用同色标签分别标为「已证明」与「已证伪」。特例、条件性结果与只有声明的公告按实际范围记录。</p><h2>怎样回放</h2><p>所有日期按 UTC 比较。仅有年份或月份的记录保留原精度，回放在该年或月结束后才纳入。提出日期未知时，经已知公开事件确认当时已存在的题目可进入历史分母。最新快照包含已收录的无年代记录。</p><h2>来源与软件</h2><p>截点为 ' + h(db.cutoffLabel) + '。手稿目录按固定的 Git 提交重建。各题列出可核对的论文、公告或验证工程。MSC 分类按浏览方向给出代表码。</p><p>图表采用 Apache ECharts，三维视图采用 3d-force-graph 与 Three.js，公式采用 KaTeX。许可和来源随离线包提供。</p><a class="source" href="./assets/NOTICE.txt">第三方许可说明</a></article>';
  if (t === "method") {
    body += '<article class="prose"><h2>问题稀有度</h2><p>本站编辑按命题的影响范围和一般性分四级。等级固定于本版，同一问题在不同日期保留原等级；证明印章随该日公开证据变化。</p><dl>' +
      Object.entries(db.rarity).map(([tier, info]: [string,any])=>
        '<dt><span class="tier tier-'+tier+'">'+h(info.name)+'级</span> '+h(info.scope)+'</dt><dd>'+h(info.reason)+'</dd>').join("")+
      '</dl><p>PROVEN 表示已证明，REFUTED 表示已证伪。两种印章按首解归属使用同一套颜色。AI 首解（含人机合作）用绿色，人类首解用红色。OPEN 表示当日仍开放。</p></article>';
  }
  return (
    title("资料索引") +
    '<div class="archive-tabs">' +
    tabs.map(([k, l]) => a(["archive", k], l, t === k ? "on" : "")).join("") +
    "</div>" +
    (t === "method" ? "" : timelineBar()) +
    '<section class="panel pad"><div class="panelhead"><h2>' +
    h(tabs.find((x) => x[0] === t)?.[1] || "") +
    "</h2></div>" +
    body +
    "</section>"
  );
}
export { wireCatalog } from "./catalog";
