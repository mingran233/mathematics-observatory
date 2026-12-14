import katex from "katex";
import {research,recordTable} from "./research";
import { at, endDate, modes, eventModels } from "./core";
import { esc as h, link, a } from "./ui";
export function detail(p: any, ctx: any) {
  const { d, last, db, ps, entries, title, timelineBar, pill, empty } = ctx;
  if (!p) return title("找不到该问题") + a([], "返回领域大盘");
  if (!ps.includes(p))
    return (
      title("该日期尚无此题的公开记录") +
      timelineBar() +
      a(["problem", p.id], "查看截点快照", "inklink", { d: null })
    );
  const snap = at(p, d),
    first = snap.first,
    ev = snap.events,
    people = (e: any) =>
      [...eventModels(e), ...(e.people || [])].filter(Boolean).join(" · ");
  const rel = db.edges.filter(
    (e: any) =>
      (e.from === p.id || e.to === p.id) &&
      ps.some((x: any) => x.id === (e.from === p.id ? e.to : e.from)) &&
      (!e.date || endDate(e.date) <= d),
  );
  const sourceList =
    d === last
      ? p.sources
      : ev
          .filter((e: any) => e.source)
          .map((e: any) => ({ label: e.title, url: e.source }));
  const src = [
    ...new Map(sourceList.map((s: any) => [s.url, s])).values(),
  ] as any[];
  const formula = p.formula
    ? katex.renderToString(p.formula, {
        throwOnError: false,
        displayMode: true,
        trust: false,
      })
    : "";
  const solved = snap.state !== "open";
  const tier = db.rarity[p.rarity];
  const attribution = { ai: "AI", human: "HUMAN", open: "" }[snap.lead];
  const seal = '<div class="proof-seal seal-' + snap.lead + '" aria-label="' +
    h(modes[snap.state] + (solved ? " · " + modes[snap.lead] : "")) +
    '"><strong lang="en">' + ({ solved: "PROVEN", refuted: "REFUTED", open: "OPEN" }[snap.state]) + "</strong>" +
    (attribution ? '<small lang="en">' + attribution + "</small>" : "") + "</div>";
  return (
    '<div class="crumb">' +
    a([], "领域大盘") +
    " / " +
    a(["field", p.field], h(p.field)) +
    " / " +
    a(["list"], h(p.sub), "", { field: p.field, sub: p.sub, lead: null }) +
    "</div>" +
    '<div class="detailtitle"><div class="detailhead"><div class="detailmeta">' +
    pill(snap.state) +
    '<span class="tier tier-' + p.rarity + '" title="' + h(tier.reason) + '">稀有度 · ' + h(tier.name) + '</span>' +
    ' <span class="muted">' +
    h(p.sub) +
    "</span></div><h1>" +
    h(p.zh) +
    '</h1><p lang="en">' +
    h(p.en) +
    "</p></div>" + seal + "</div>" +
    timelineBar() +
    '<div class="detailgrid"><article class="paper prose"><h2>问题与进展</h2><p>' +
    h(d === last ? p.summary : p.statement) +
    "</p>" +
    (snap.latest
      ? '<div class="finding"><time>' +
        h(snap.latest.date) +
        "</time><strong>" +
        h(snap.latest.title) +
        "</strong><p>" +
        h(snap.latest.detail) +
        "</p></div>"
      : empty("该日期尚无已收录的后续进展。")) +
    "<h2>精确命题</h2><p>" +
    h(p.statement) +
    "</p>" +
    (formula ? '<div class="formula">' + formula + "</div>" : "") +
    research(p,ctx) +
    (p.bounds
      ? '<h2>矩阵乘法指数的上下界</h2><div id="bounds-chart"></div><p class="muted">横轴为已公开的记录。历史上界与下界按相邻记录连接。</p>' +
        (db.pilot ? recordTable(p,ctx) : '<div class="tablewrap"><table><tr><th>公开时间</th><th>下界</th><th>上界</th><th>模型与来源</th></tr>' +
        p.bounds
          .filter((b: any) => endDate(b.date) <= d)
          .map(
            (b: any) =>
              "<tr><td>" +
              h(b.date) +
              "</td><td>" +
              h(b.lower ?? "—") +
              "</td><td>" +
              h(b.upper ?? "—") +
              "</td><td>" +
              link(b.source, b.label) +
              "</td></tr>",
          )
          .join("") +
        "</table></div>")
      : "") +
    "<h2>演进时间线</h2>" +
    (ev.length
      ? ev
          .slice()
          .reverse()
          .map(
            (e: any) =>
              '<article class="history"><time>' +
              h(e.date) +
              "</time><div><small>" +
              h(e.kind) +
              "</small><h3>" +
              h(e.title) +
              "</h3><p>" +
              h(e.detail) +
              "</p><small>" +
              h(people(e)) +
              "</small> " +
              link(e.source, "原始记录") +
              "</div></article>",
          )
          .join("")
      : empty("该日期尚无进展记录。")) +
    (p.manuscripts?.some((m: any) => m.date <= d)
      ? '<h2>关联手稿</h2><div class="sourcelist">' +
        p.manuscripts
          .filter((m: any) => m.date <= d)
          .map((m: any) =>
            a(["archive", "catalog", m.id], h(m.title), "inklink"),
          )
          .join("") +
        "</div>"
      : "") +
    '<h2>来源与验证</h2><div class="sourcelist">' +
    src.map((s) => link(s.url, s.label)).join("") +
    '</div></article><aside><div class="paper pad"><h2>问题档案</h2><dl>' +
    [
      ["提出者", p.proposer],
      ["提出时间", p.since],
      ["常用名称", p.aliases?.join("、")],
      ["主领域", p.field + " / " + p.sub],
      ["本站稀有度", tier.name + "级 · " + tier.scope + "。" + tier.reason],
      ["交叉标签", p.tags?.join("、")],
      ["首解归属", first ? modes[snap.lead] : ""],
      ["首解公开", first?.date],
      ["完成时间", first?.achieved || (p.solvedAt && first && p.solvedAt)],
      ["模型与参与者", first ? people(first) : ""],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => "<dt>" + h(k) + "</dt><dd>" + h(v) + "</dd>")
      .join("") +
    "</dl>" +
    a(["graph"], "在三维图中定位", "outline", {
      node: p.id,
      field: null,
      batch: null,
      model: null,
      person: null,
    }) +
    '</div><div class="paper pad"><h2>数学关系</h2>' +
    rel
      .map((e: any) => {
        const x = ps.find((x: any) => x.id === e.from),
          y = ps.find((x: any) => x.id === e.to);
        return (
          "<p>" +
          a(["problem", x.id], h(x.zh)) +
          " <b>" +
          h(e.type) +
          "</b> " +
          a(["problem", y.id], h(y.zh)) +
          " " +
          link(e.source, "依据") +
          "</p>"
        );
      })
      .join("") +
    (!rel.length ? empty("当前尚无收录的关系依据。") : "") +
    "</div></aside></div>"
  );
}
