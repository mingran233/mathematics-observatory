import {controls,eventCount,boundSeries} from "./research";
import {matches} from "./pilot";
import * as echarts from "echarts/core";
import { TreemapChart, LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import katex from "katex";
import {
  at,
  endDate,
  known,
  match,
  stats,
  percent,
  modes,
  norm,
  earnActivity,
  type Problem,
  type EventRow,
} from "./core";
import { esc as h, icon, a, href, readRoute, link, loadScript } from "./ui";
echarts.use([
  TreemapChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);
const db = (window as any).MATH_DATA,
  all: Problem[] = db.problems,
  last = db.cutoff.slice(0, 10),
  fields: string[] = db.taxonomy.map((t: any) => t.field);
const stamp = (t: number) => new Date(t).toISOString().slice(0, 16).replace("T", " ");
const utc = Date.parse(db.cutoff);
const localStamp = stamp(utc + 8 * 3600000);
db.cutoffLabel = stamp(utc) + " UTC（北京时间 " + localStamp + "）";
document.getElementById("snapshot-time")!.replaceChildren(
  "静态快照 · " + stamp(utc) + " UTC", document.createElement("br"), "北京时间 " + localStamp,
);
const main = document.querySelector("main")!,
  nav = document.querySelector("nav")!;
let parts: string[],
  params: URLSearchParams,
  d: string,
  ps: Problem[],
  field: string,
  sub: string,
  clean: (() => void)[] = [],
  counter = 0;
const find = (id: string) => all.find((p) => p.id === id);
const param = (k: string, def = "") => params.get(k) || def;
const selected = (a: any, b: any) => (a === b ? " selected" : "");
const opts = (xs: string[], v: string) =>
  xs.map((x) => "<option" + selected(x, v) + ">" + h(x) + "</option>").join("");
const pill = (s: string) =>
  '<span class="pill ' + h(s) + '">' + h(modes[s] || s) + "</span>";
const title = (t: string, aside = "", subtext = "") =>
  '<div class="pagehead"><div><h1>' +
  h(t) +
  "</h1>" +
  (subtext ? "<p>" + h(subtext) + "</p>" : "") +
  "</div>" +
  aside +
  "</div>";
const empty = (t: string) => '<p class="empty">' + h(t) + "</p>";
const navItems = [
  ["", "领域大盘", "map"],
  ["timeline", "突破时间线", "time"],
  ["graph", "三维关系图", "graph"],
  ["archive", "资料索引", "book"],
];
const landmarks = [
  ...new Set(
    all
      .flatMap((p) => [
        p.since,
        ...p.events.filter((e) => e.major !== false).map((e) => e.date),
      ])
      .filter(Boolean)
      .map((x) => endDate(x!))
      .filter((x) => x <= last)
      .concat(last),
  ),
].sort();
function mutate(changes: Record<string, string | null>, path = parts) {
  location.hash = href(path, changes);
}
function timelineBar() {
  const i = Math.max(
    0,
    landmarks.findLastIndex((v) => v <= d),
  );
  return (
    '<section class="timebar" aria-label="历史回放"><strong>' +
    icon("time") +
    '历史回放</strong><div class="rail"><small>' +
    h(landmarks[0]?.slice(0, 4) || "") +
    '</small><input aria-label="时间尺，按已知事件定位" type="range" min="0" max="' +
    (landmarks.length - 1) +
    '" value="' +
    i +
    '" style="--fill:' +
    (100 * i) / Math.max(landmarks.length - 1, 1) +
    '%"><small>2026</small></div><div class="timeinputs"><button data-step="-1" aria-label="上一次突破">' +
    icon("left") +
    '</button><input aria-label="快照日期（UTC）" type="date" max="' +
    last +
    '" value="' +
    d +
    '"><button data-step="1" aria-label="下一次突破">' +
    icon("right") +
    "</button></div>" +
    (d !== last ? a(parts, "回到截点", "smalllink", { d: null }) : "") +
    "</section>"
  );
}
function wireTime() {
  const events = [
    ...new Set(
      all.flatMap((p) =>
        p.events.filter((e) => e.major !== false).map((e) => endDate(e.date)),
      ),
    ),
  ].sort();
  const slider = main.querySelector<HTMLInputElement>(".rail input");
  if (slider) slider.onchange = () => mutate({ d: landmarks[+slider.value] });
  const date = main.querySelector<HTMLInputElement>(
    '[aria-label="快照日期（UTC）"]',
  );
  if (date)
    date.onchange = () => {
      if (date.value && date.validity.valid) mutate({ d: date.value });
    };
  main.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((b) => {
    const next =
      b.dataset.step === "1"
        ? events.find((x) => x > d)
        : events.findLast((x) => x < d);
    b.disabled = !next;
    b.onclick = () => {
      if (next) mutate({ d: next });
    };
  });
}
function metricRow(pool: Problem[]) {
  const t = stats(pool, d);
  return (
    '<div class="metrics">' +
    [
      ["all", "本站收录", "道独立问题"],
      ["ai", "AI 首解", "含人机合作"],
      ["human", "人类首解", "含反例"],
      ["open", "仍然开放", "含部分进展"],
    ]
      .map(([k, l, hint]) =>
        a(
          ["list"],
          '<span class="mtitle"><i class="dot ' +
            k +
            '"></i>' +
            l +
            "</span><b>" +
            t[k as keyof typeof t] +
            "</b><small>" +
            hint +
            "</small>",
          "metric",
          {
            lead: k === "all" ? null : k,
            rarity: null,
            q: null,
            field: field || null,
            sub: sub || null,
          },
        ),
      )
      .join("") +
    "</div>"
  );
}
function mapRows() {
  return (
    field
      ? db.taxonomy
          .find((x: any) => x.field === field)
          ?.subs.map((s: any) => s.name) || []
      : fields
  )
    .map((name: string) => {
      const items = ps.filter((p) =>
          field ? p.field === field && p.sub === name : p.field === name,
        ),
        st = stats(items, d);
      return { name, ...st, ratio: st.all ? st.ai / st.all : 0 };
    })
    .sort((x: any, y: any) =>
      param("sort") === "ratio"
        ? y.ratio - x.ratio || y.all - x.all
        : y.all - x.all || y.ratio - x.ratio,
    );
}
const fractionHref = (name: string) =>
  href(["list"], {
    field: field || name,
    sub: field ? name : null,
    lead: null,
    q: null,
    rarity: null,
  });
const descend = (name: string) =>
  field
    ? fractionHref(name)
    : href(["field", name], { field: null, sub: null });
function tableMap() {
  return (
    '<div class="tablewrap"><table><thead><tr><th>领域</th><th>本站收录</th><th>AI 首解</th><th>攻破率</th><th>人类</th><th>开放</th></tr></thead><tbody>' +
    mapRows()
      .map(
        (r: any) =>
          '<tr><th><a href="' +
          h(descend(r.name)) +
          '">' +
          h(r.name) +
          "</a></th><td>" +
          r.all +
          "</td><td>" +
          r.ai +
          '</td><td><a class="inklink" href="' +
          h(fractionHref(r.name)) +
          '">' +
          percent(r.ai, r.all) +
          "</a></td><td>" +
          r.human +
          "</td><td>" +
          r.open +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
const palette = [
  "#e8ded1",
  "#efcdb9",
  "#e7ae90",
  "#d99170",
  "#c77754",
  "#b05b3d",
  "#8c432e",
];
const paint = (v: number) =>
  palette[
    v === 0
      ? 0
      : v < 0.1
        ? 1
        : v < 0.2
          ? 2
          : v < 0.35
            ? 3
            : v < 0.5
              ? 4
              : v < 0.75
                ? 5
                : 6
  ];
function mapPanel() {
  const tab = param("view", "map"),
    isHome = !parts.length;
  const zeros = mapRows().filter((r: any) => !r.all);
  return (
    '<section class="panel map-panel"><div class="panelhead"><h2>' +
    h(field || "领域热图") +
    '</h2><div class="actions">' +
    (!isHome ? "" : a(["field"], icon("expand") + "完整大盘", "textlink")) +
    '</div></div><div class="maptools"><span>面积按收录数 · 颜色按 AI 攻破率</span><div class="seg">' +
    [
      ["map", "map", "热图"],
      ["table", "list", "表格"],
    ]
      .map(([v, ic, l]) =>
        a(parts, icon(ic) + l, tab === v ? "on" : "", { view: v }),
      )
      .join("") +
    "</div></div>" +
    (tab === "table"
      ? '<label class="sorter">排序 <select id="sort"><option value="count">收录数</option><option value="ratio"' +
        selected(param("sort"), "ratio") +
        ">AI 攻破率</option></select></label>" +
        tableMap()
      : '<div id="treemap" aria-label="领域热图"><div id="tiles"></div></div><div class="legend"><span>AI 攻破率</span><small>0%</small>' +
        palette.map((c) => '<i style="background:' + c + '"></i>').join("") +
        "<small>100%</small></div>") +
    (zeros.length
      ? '<details class="zerolist"><summary>尚无收录 · ' +
        zeros.length +
        " 个方向</summary>" +
        zeros
          .map(
            (r: any) =>
              '<a href="' + h(descend(r.name)) + '">' + h(r.name) + "</a>",
          )
          .join("") +
        "</details>"
      : "") +
    "</section>"
  );
}
function drawMap() {
  const elem = document.querySelector<HTMLElement>("#treemap");
  if (!elem) return;
  const rows = mapRows().filter((r: any) => r.all);
  if (!rows.length) {
    elem.innerHTML = empty("此日期尚无收录");
    return;
  }
  const canvas = document.createElement("div");
  canvas.className = "chart";
  elem.prepend(canvas);
  const chart = echarts.init(canvas, undefined, { renderer: "canvas" });
  const overlay = elem.querySelector<HTMLElement>("#tiles")!;
  function draw() {
    chart.resize();
    chart.setOption(
      {
        animation: false,
        series: [
          {
            type: "treemap",
            animation: false,
            roam: false,
            nodeClick: false,
            breadcrumb: { show: false },
            label: { show: false },
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            visibleMin: 0,
            squareRatio: 1.16,
            levels: [
              {
                itemStyle: {
                  gapWidth: 3,
                  borderWidth: 0,
                  borderColor: "#faf9f5",
                },
              },
            ],
            data: rows.map((r: any) => ({
              name: r.name,
              value: r.all,
              itemStyle: { color: paint(r.ratio) },
            })),
          },
        ],
      },
      true,
    );
    const root = (chart as any).getModel().getSeriesByIndex(0).getData()
      .tree.root;
    overlay.innerHTML = root.children
      .map((node: any) => {
        const g = node.getLayout(),
          r = rows.find((x: any) => x.name === node.name);
        if (!g || !r) return "";
        const small = g.width < 113 || g.height < 86,
          tiny = g.height < 62 || g.width < 76,
          dark = r.ratio >= 0.5;
        const compactNames: Record<string, string> = {
          数值分析与科学计算: "数值分析",
          最优化与运筹: "最优化",
          交叉与应用数学: "应用数学",
          理论计算机科学: "理论计算机",
          数理逻辑与基础: "数理逻辑",
          微分方程与动力系统: "方程与动力",
          信息与工程数学: "信息工程",
        };
        const label = tiny ? compactNames[r.name] || r.name : r.name;
        return (
          '<div class="tile ' +
          (small ? "small " : "") +
          (tiny ? "tiny " : "") +
          (dark ? "inverse" : "") +
          '" style="left:' +
          g.x +
          "px;top:" +
          g.y +
          "px;width:" +
          g.width +
          "px;height:" +
          g.height +
          'px"><a aria-label="' +
          h(r.name) +
          '" title="' +
          h(r.name) +
          "：" +
          percent(r.ai, r.all) +
          "，" +
          r.ai +
          " / " +
          r.all +
          '" href="' +
          h(descend(r.name)) +
          '">' +
          h(label) +
          '</a><a class="tilecount" aria-label="' +
          h(r.name) +
          '，查看分子分母" href="' +
          h(fractionHref(r.name)) +
          '"><b>' +
          percent(r.ai, r.all) +
          "</b><span>" +
          r.ai +
          (tiny ? "/" : " / ") +
          r.all +
          "</span></a></div>"
        );
      })
      .join("");
    const clipped = [...overlay.children].some((tile) =>
      [...tile.children].some(
        (label) =>
          label.getBoundingClientRect().bottom >
            tile.getBoundingClientRect().bottom + 1 ||
          label.getBoundingClientRect().top <
            tile.getBoundingClientRect().top - 1,
      ),
    );
    if (clipped && elem.clientHeight < (elem.clientWidth < 500 ? 780 : 560))
      elem.style.height = elem.clientHeight + 48 + "px";
  }
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe(elem);
  clean.push(() => {
    ro.disconnect();
    chart.dispose();
  });
}
type Row = { p: Problem; e: EventRow };
function eventRows(): Row[] {
  return ps
    .flatMap((p) => at(p, d).events.map((e) => ({ p, e })))
    .sort(
      (a, b) =>
        endDate(b.e.date).localeCompare(endDate(a.e.date)) ||
        a.p.id.localeCompare(b.p.id),
    );
}
function groups(rows: Row[]) {
  const ms = new Map<string, Row[]>();
  for (const r of rows) {
    const key = r.e.batch ? r.e.batch + "|" + r.e.date : r.e.id;
    const group = ms.get(key) || [];
    group.push(r);
    ms.set(key, group);
  }
  return [...ms.values()];
}
function batchInfo(id: string) {
  return db.batches.find((b: any) => b.id === id);
}
function entries(gr: Row[][], compact = false) {
  return gr.length
    ? '<div class="entries">' +
        gr
          .map((group) => {
            const { e, p } = group[0],
              batch = e.batch ? batchInfo(e.batch) : null;
            const ps = [...new Map(group.map((x) => [x.p.id, x.p])).values()];
            const when = e.date.replaceAll("-", ".");
            const label =
              group.length === 1 ? e.title : batch?.title || e.title;
            return (
              '<article class="entry"><div class="eventmeta"><time>' +
              h(when) +
              "</time><span>" +
              h(group.some(r => r.e.kind !== e.kind) ? "集中发布" : e.kind) +
              "</span></div>" +
              (e.batch
                ? "<details><summary>" +
                  h(label) +
                  "</summary><p>" +
                  h(
                    batch && (batch.revisionDate || batch.endDate) > d
                      ? e.detail
                      : batch?.summary || e.detail,
                  ) +
                  "</p>" +
                  [...new Set(ps.map((x) => x.field))]
                    .map(
                      (f) =>
                        "<strong>" +
                        h(f) +
                        '</strong><div class="chips">' +
                        ps
                          .filter((x) => x.field === f)
                          .map((x) => a(["problem", x.id], h(x.zh)))
                          .join("") +
                        "</div>",
                    )
                    .join("") +
                  a(["graph"], "在三维图中查看", "inklink", {
                    batch: e.batch,
                    node: null,
                  }) +
                  " · " +
                  a(["timeline"], "只看此批次", "inklink", { batch: e.batch }) +
                  (batch?.papers ? " · " + a(["archive","batches"], "查看手稿清单", "inklink") : "") +
                  "</details>"
                : a(["problem", p.id], h(label), "eventtitle")) +
              '<div class="entryfoot">' +
              (ps.length === 1 ? pill(at(p, d).state) : "") +
              h(
                ps.length > 1
                  ? ps
                      .slice(0, 2)
                      .map((p) => p.zh)
                      .join("、") +
                      "等 " +
                      ps.length +
                      " 题"
                  : p.zh,
              ) +
              "<i>·</i>" +
              h(
                ps.length > 1
                  ? [...new Set(ps.map((x) => x.field))].slice(0, 2).join("、")
                  : p.sub,
              ) +
              "</div>" +
              (!compact && !e.batch ? "<p>" + h(e.detail) + "</p>" : "") +
              "</article>"
            );
          })
          .join("") +
        "</div>"
    : empty("当前筛选范围内没有公开事件。");
}
function latest() {
  return (
    '<aside class="panel feed"><div class="panelhead"><h2>最新突破</h2>' +
    a(["timeline"], "完整时间线", "textlink") +
    "</div>" +
    entries(
      groups(
        eventRows().filter(
          (r) => r.e.major !== false && (!field || r.p.field === field),
        ),
      ).slice(0, 5),
      true,
    ) +
    "</aside>"
  );
}
function home() {
  const slice = field ? ps.filter((p) => p.field === field) : ps;
  return (
    title(
      field || "领域大盘",
      '<span class="snap" title="数据截点为 ' + h(db.cutoffLabel) + '">' +
        icon("cal") +
        "快照 <b>" +
        h(d.replaceAll("-", ".")) +
        "</b></span>",
    ) +
    (field
      ? '<div class="crumb">' + a([], "全部领域") + " / " + h(field) + "</div>"
      : "") +
    metricRow(slice) +
    timelineBar() +
    '<div class="board ' +
    (parts[0] === "field" ? "fullboard" : "") +
    '">' +
    mapPanel() +
    (parts[0] === "field" ? "" : latest()) +
    "</div>" +
    (parts[0] === "field"
      ? listBlock(slice)
      : '<div class="bottomnav">' +
        a(["list"], icon("list") + "全部问题 <b>" + ps.length + "</b>") +
        a(["archive", "millennium"], icon("book") + "千禧年七题") +
        a(["archive", "hilbert"], icon("book") + "希尔伯特 23 问") +
        a(["archive", "catalog"], icon("book") + "OpenAI 手稿目录") +
        "</div>")
  );
}
function listBlock(pool: Problem[]) {
  return eventCount(pool,{db,d,params})+(pool.length
    ? '<div class="problems">' +
        pool
          .map((p) => {
            const s = at(p, d);
            return a(
              ["problem", p.id],
              '<div><small class="rowmeta"><span class="tier tier-' + h(p.rarity) + '">' +
                h(db.rarity[p.rarity].name) + '级</span><span>' +
                h(p.field) +
                " / " +
                h(p.sub) +
                "</span></small><strong>" +
                h(p.zh) +
                '</strong><span lang="en">' +
                h(p.en) +
                '</span></div><div class="rowend">' +
                pill(s.state) +
                (s.first ? "<small>" + h(modes[s.lead]) + "</small>" : "") +
                "</div>",
              "problemrow",
            );
          })
          .join("") +
        "</div>"
    : empty("此日期和筛选条件下尚无收录。"));
}
function poolForList() {
  return ps.filter(
    (p) =>
      (!field || p.field === field) &&
      (!sub || p.sub === sub) &&
      (!param("lead") || at(p, d).lead === param("lead")) &&
      (!param("rarity") || p.rarity === param("rarity")) &&
      match(p, param("q")) && (!db.pilot || matches(p,db.pilot,d,params)),
  );
}
function listPage() {
  const pool = poolForList(),
    ct = ps.filter(
      (p) => (!field || p.field === field) && (!sub || p.sub === sub),
    ),
    st = stats(ct, d);
  return (
    title(sub || field || "全部问题") +
    timelineBar() +
    '<div class="crumb">' +
    a([], "领域大盘") +
    (field ? " / " + a(["field", field], h(field)) : "") +
    '</div><div class="panel pad"><div class="panelhead"><h2>问题清单 <em>' +
    pool.length +
    "</em></h2><span>AI 首解 " +
    st.ai +
    " / 本站收录 " +
    st.all +
    '</span></div><div class="filters"><label>主领域<select data-key="field"><option value="">全部领域</option>' +
    opts(fields, field) +
    '</select></label><label>首解归属<select data-key="lead"><option value="">全部归属</option>' +
    ["ai", "human", "open"]
      .map(
        (v) =>
          '<option value="' +
          v +
          '"' +
          selected(v, param("lead")) +
          ">" +
          modes[v] +
          "</option>",
      )
      .join("") +
    '</select></label><label>稀有度<select data-key="rarity"><option value="">全部等级</option>' +
    Object.entries(db.rarity).map(([id, tier]: [string, any]) =>
      '<option value="'+id+'"'+selected(id,param("rarity"))+'>'+h(tier.name)+'级</option>').join("") +
    '</select></label><label>搜索 <input id="list-q" type="search" value="' +
    h(param("q")) +
    '" placeholder="名称、别名或方向"></label></div>'+controls({params,parts,db})+'<div id="list-body">' +
    listBlock(pool) +
    "</div></div>"
  );
}
function timePage() {
  const from = param("from"),
    to = param("to") || d,
    major = param("major") !== "all";
  const rows = eventRows().filter(
    (r) =>
      (!field || r.p.field === field) &&
      (!param("batch") || r.e.batch === param("batch")) &&
      (!from || endDate(r.e.date) >= from) &&
      endDate(r.e.date) <= to,
  );
  const datesub = new Date(
    Date.parse((to < d ? to : d) + "T00:00:00Z") - 29 * 864e5,
  )
    .toISOString()
    .slice(0, 10);
  const active = earnActivity(
    rows.filter((r) => endDate(r.e.date) >= (from || datesub)),
  );
  const gs = groups(rows.filter((r) => !major || r.e.major !== false));
  return (
    title("突破时间线") +
    timelineBar() +
    '<div class="filters paper"><label>起始日期<input type="date" data-key="from" max="' +
    h(to) +
    '" value="' +
    h(from) +
    '"></label><label>结束日期<input type="date" data-key="to" max="' +
    d +
    '" value="' +
    h(to) +
    '"></label><label>主领域<select data-key="field"><option value="">全部领域</option>' +
    opts(fields, field) +
    '</select></label><label>发布批次<select data-key="batch"><option value="">全部来源</option>' +
    db.batches
      .filter((b: any) => endDate(b.date) <= d)
      .map(
        (b: any) =>
          '<option value="' +
          h(b.id) +
          '"' +
          selected(b.id, param("batch")) +
          ">" +
          h(b.title) +
          "</option>",
      )
      .join("") +
    '</select></label><label>事件范围<select data-key="major"><option value="major">重大突破</option><option value="all"' +
    selected(major, false) +
    '>全部事件</option></select></label></div><div class="board"><section class="panel pad"><div class="panelhead"><h2>公开记录</h2><span>' +
    gs.length +
    " 条</span></div>" +
    entries(gs) +
    '</section><aside class="panel pad active"><h2>活跃板块</h2><p class="muted">' +
    h(from || datesub) +
    " 至 " +
    h(to < d ? to : d) +
    "<br>按取得实质进展的独立问题数</p>" +
    active
      .map((x) =>
        a(
          ["timeline"],
          "<span>" + h(x.field) + "</span><b>" + x.n + "</b>",
          "activity",
          { field: x.field },
        ),
      )
      .join("") +
    (!active.length ? empty("此时段暂无符合口径的进展。") : "") +
    "</aside></div>"
  );
}

import { detail } from "./details";
import { archive, wireCatalog } from "./archive";
function graphPage() {
  return (
    title("三维关系图") +
    timelineBar() +
    '<div class="filters" id="graph-tools"></div><div id="graph-legend"></div><div class="graphlayout"><div><div id="graph-view"></div><small>拖动旋转 · 滚轮或双指缩放 · 右键或双指拖动平移 · 点击节点或关系查看依据</small><details id="related-list"></details></div><aside class="panel pad" id="graph-side"><h2>节点档案</h2><p>选择问题可查看首解归属、进展和有依据的数学关系。</p></aside></div>'
  );
}
function chartBounds(p: any) {
  const el = document.getElementById("bounds-chart");
  if (!el) return;
  const groups = boundSeries(p, { db, d });
  const b = db.pilot
    ? [...new Set(groups.flat().map(x => x.e.publicDate))]
        .sort((a,b) => endDate(a).localeCompare(endDate(b)))
        .map(date => ({date}))
    : p.bounds.filter((r: any) => endDate(r.date) <= d);
  if (!b.length) {
    el.innerHTML = empty("该日期尚无收录的界。");
    return;
  }
  const chart = echarts.init(el);
  chart.setOption({
    animation: false,
    grid: { left: 45, right: 15, top: 40, bottom: 38 },
    tooltip: { trigger: "axis" },
    legend: { data: ["上界", "下界"] },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: b.map((r: any) => r.date),
    },
    yAxis: { type: "value", scale: true },
    series: db.pilot ? groups.map(group => ({
      name: group[0].side === "upper" ? "上界" : "下界",
      itemStyle: {color: group[0].side === "upper" ? "#b45d3b" : "#485c66"},
      type: "line", step: "end", connectNulls: true,
      data: b.map((r:any) => group.find(x => x.e.publicDate === r.date)?.value ?? null)
    })) : [
      ["上界", "upper", "#b45d3b"],
      ["下界", "lower", "#485c66"],
    ].map(([name, k, color]) => ({
      name,
      type: "line",
      step: "end",
      symbolSize: 6,
      connectNulls: true,
      itemStyle: { color },
      data: b.map((r: any) => r[k] ?? null),
    })),
  });
  const ro = new ResizeObserver(() => chart.resize());
  ro.observe(el);
  clean.push(() => {
    ro.disconnect();
    chart.dispose();
  });
}
function render() {
  clean.forEach((f) => f());
  clean = [];
  const gen = ++counter,
    route = readRoute();
  parts = route.parts;
  params = route.params;
  d = param("d", last);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(d) ||
    !Number.isFinite(Date.parse(d)) ||
    d > last
  )
    d = last;
  ps = all.filter((p) => known(p, d, last));
  field = parts[0] === "field" ? parts[1] || "" : param("field");
  sub = param("sub");
  if (!["list", "field", "timeline", "graph","problem"].includes(parts[0])) field = "";
  const section = parts[0] || "",
    ctx = {
      db,
      all,
      ps,
      d,
      last,
      parts,
      params,
      entries,
      title,
      timelineBar,
      pill,
      empty,
    };
  nav.innerHTML = navItems
    .map(([path, label, ic]) =>
      a(
        path ? [path] : field ? ["field",field] : [],
        icon(ic) + label,
        path === section ||
          (!path && ["problem", "field", "list"].includes(section))
          ? "active"
          : "",
        { field: field || null, node: null },
      ),
    )
    .join("");
  const contents =
    section === "problem"
      ? detail(find(parts[1]), ctx)
      : section === "timeline"
        ? timePage()
        : section === "graph"
          ? graphPage()
          : section === "archive"
            ? archive(ctx)
            : section === "list"
              ? listPage()
              : home();
  main.innerHTML = contents;
  document.title =
    (main.querySelector("h1")?.textContent || "领域大盘") + " · 数学监控";
  wireTime();
  drawMap();
  if (section === "problem") chartBounds(find(parts[1]));
  const sort = main.querySelector<HTMLSelectElement>("#sort");
  if (sort) sort.onchange = () => mutate({ sort: sort.value });
  main.querySelectorAll<HTMLInputElement>("[data-key]").forEach(
    (el) =>
      (el.onchange = () => {
        if (!el.validity.valid) return;
        const key = el.dataset.key!;
        mutate(
          key === "field"
            ? { field: el.value, sub: null }
            : { [key]: el.value },
        );
      }),
  );
  const listQ = main.querySelector<HTMLInputElement>("#list-q");
  if (listQ)
    listQ.oninput = () => {
      history.replaceState(null, "", href(parts, { q: listQ.value }));
      params = readRoute().params;
      const pool = poolForList();
      main.querySelector("#list-body")!.innerHTML = listBlock(pool);
      main.querySelector(".panelhead em")!.textContent = String(pool.length);
    };
  if (section === "archive")
    wireCatalog(ctx).catch((err) => {
      if (gen === counter)
        document.querySelector("#catalog")!.textContent = err.message;
    });
  if (section === "graph")
    loadScript("graph")
      .then(() => {
        if (gen === counter) clean.push((window as any).mountMathGraph(ctx));
      })
      .catch(() => {
        if (gen === counter) {
          main.querySelector("#graph-view")!.innerHTML =
            empty("图形组件载入失败");
          main.querySelector("#related-list")!.innerHTML = listBlock(ps);
        }
      });
}
const dialog = document.querySelector<HTMLDialogElement>("#search-dialog")!,
  search = document.querySelector<HTMLInputElement>("#search-input")!;
function searchResults() {
  const found = ps.filter((p) => match(p, search.value));
  document.querySelector("#search-results")!.innerHTML =
    "<small>" +
    found.length +
    " 道问题匹配</small>" +
    listBlock(found.slice(0, 35)) +
    (found.length > 35
      ? a(["list"], "查看全部结果", "inklink", {
          q: search.value,
          rarity: null,
          field: null,
          sub: null,
          lead: null,
        })
      : "");
}
function openSearch() {
  dialog.showModal();
  search.value = "";
  searchResults();
  search.focus();
}
document.querySelector<HTMLButtonElement>("#search-open")!.onclick = openSearch;
search.oninput = searchResults;
dialog.onclick = (e) => {
  if ((e.target as HTMLElement).closest("a") || e.target === dialog)
    dialog.close();
};
dialog.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    dialog.close();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(
      (e.target as HTMLElement).tagName,
    ) &&
    !dialog.open
  ) {
    e.preventDefault();
    openSearch();
  }
});
let oldPath = location.hash.split("?")[0];
window.addEventListener("hashchange", () => {
  const path = location.hash.split("?")[0];
  render();
  if (path !== oldPath) window.scrollTo(0, 0);
  oldPath = path;
});
render();
