import { a, esc as h, link } from "./ui";
import { endDate, type Problem } from "./core";
import {
  collections,
  unique,
  selectProgress,
  replay,
  stairs,
  type Evidence,
} from "./pilot";
const join = (xs: string[]) => xs.join("");
export function controls(ctx: any) {
  const { params, parts, db } = ctx;
  if (!db.pilot) return "";
  const sets = params.get("sets")?.split(",").filter(Boolean) || [];
  const toggle = (s: string) =>
    a(parts, (sets.includes(s) ? "✓ " : "") + s, sets.includes(s) ? "on" : "", {
      sets: (sets.includes(s)
        ? sets.filter((x: string) => x !== s)
        : sets.concat(s)
      ).join(","),
    });
  const select = (key: string, label: string, values: string[]) =>
    `<label>${label}<select data-key="${key}"><option value="">全部</option>${join(unique(values).map((v) => `<option${params.get(key) === v ? " selected" : ""}>${h(v)}</option>`))}</select></label>`;
  const rows = db.pilot.progress;
  return `<section class="pilot"><div class="archive-tabs">${join(collections.map(toggle))}${a(parts, params.has("allSets") ? "✓ 同时满足" : "同时满足", params.has("allSets") ? "on" : "", { allSets: params.has("allSets") ? null : "1" })}</div><small>按当前分类回看 · 默认并集 · 近期指含当日的 90 天</small>
 <div class="filters">${select("activity", "进展筛选", ["近期有数学进展", "完整手稿待核验", "存在核验分歧"])}
 ${select(
   "kind",
   "成果",
   rows.flatMap((x: Evidence) => x.kinds),
 )}
 ${join(
   Object.entries({
     relation: "关系",
     method: "方式",
     verdict: "核验",
     action: "版本",
   }).map(([k, label]) =>
     select(
       k,
       label,
       rows.map((x: any) => x[k]),
     ),
   ),
 )}</div></section>`;
}
export function eventCount(pool: Problem[], ctx: any) {
  const { db, params, d } = ctx;
  if (!db.pilot) return "";
  const events = pool.flatMap((p) =>
    selectProgress(db.pilot.byProblem[p.id] || [], d, params).map(
      (e) => e.eventId,
    ),
  );
  return `<p class="muted">匹配 ${pool.length} 题 · ${unique(events).length} 条已注释事件</p>`;
}
function reference(e: Evidence, showPaper = true) {
  return `<small>${h(e.publicDate)} · ${e.version === e.publicDate ? "公开版" : h(e.version.slice(0, 16))} · ${h(e.relation)} · ${h(e.method)} · ${(["辅助", "待判定"].includes(e.relation) ? "仅相关目标" : "") + h(e.verdict)} · ${h(e.action)}</small><p>${link(e.source, e.locator)} ${e.texUrl ? link(e.texUrl, "原稿定理") : ""} ${showPaper && e.sourceId ? a(["archive", "catalog", e.sourceId], "查看手稿与目标", "inklink") : ""}</p>`;
}
function row(e: Evidence, p: Problem) {
  return `<strong>${h(e.kinds.join(" · "))}</strong><p>${h(e.summary)}</p><p>适用范围　${h(e.scope)}</p>${e.remaining ? `<p>限制与余题　${h(e.remaining)}</p>` : ""}
 <details><summary>对照原命题</summary><div class="pilot-compare"><div><b>条件与差异</b><p>${h(e.scope)} ${h(e.remaining)}</p></div><div><b>原目标</b><p>${h(p.statement)}</p></div></div></details>${reference(e)}`;
}
export function research(p: Problem, ctx: any) {
  const { db, d, parts, params } = ctx,
    data = db.pilot;
  if (!data) return "";
  const r = replay(data.byProblem[p.id] || [], d);
  const tab = params.get("progress") || "全部";
  const tabs = ["全部", "数学进展", "核验", "修订与撤回"];
  const shown = r.history.filter((x) =>
    tab === tabs[1]
      ? x.math !== false && !x.mathDate
      : tab === tabs[2]
        ? x.method !== "作者手稿"
        : tab === tabs[3]
          ? x.action !== "发布"
          : true,
  );
  const members = data.members.filter(
    (x: any) => x.problemId === p.id && (!x.publicDate || x.publicDate <= d),
  );
  return `<section class="pilot" id="research"><h2>研究进展</h2>
 ${r.withdrawals.length ? '<p class="pilot-alert">存在撤回，须复核首解。下方仅列仍有效的结果。</p>' : ""}
 ${r.conflicts.length ? "<h3>核验分歧 · 待复核</h3>" + join(r.conflicts.map((e) => reference(e))) : ""}
 ${r.pending.length ? "<p>作者主张完整证明，待核验（限下列手稿范围）</p>" : ""}
 ${join(r.summary.map((x) => `<div class="finding"><time>${h(x.mathDate || x.publicDate)}</time>${row(x, p)}</div>`)) || (!r.history.length ? "<p>尚未整理该题进展</p>" : "<p>当前没有仍有效的已注释数学结论。</p>")}
 ${join(r.changes.filter((x) => !r.summary.includes(x)).map((x) => `<h3>最近证据变化</h3><p>${h(x.summary)}</p>${reference(x)}`))}
 ${
   r.history.length
     ? `<div class="archive-tabs">${join(tabs.map((t) => a(parts, t, t === tab ? "on" : "", { progress: t })))}</div>
 ${join(shown.map((e) => `<details><summary>${h(e.publicDate)} · ${h(e.action)} · ${h(e.locator)}</summary>${row(e, p)}${e.priorId ? "<p>旧结论　" + h(r.history.find((x) => x.evidenceId === e.priorId)?.summary) + "</p>" : ""}</details>`)) || "<p>该分类暂无注释。</p>"}`
     : ""
 }
 ${members.length ? "<details><summary>按当前分类回看 · " + members.map((x: any) => h(x.collection)).join(" / ") + "</summary>" + members.map((x: any) => "<p>" + h(x.reviewedAt) + " " + link(x.source, x.collection) + " " + h(x.role) + " " + h(x.reason) + "</p>").join("") + "</details>" : ""}</section>`;
}
export function targets(m: any, ctx: any) {
  const { db, d } = ctx,
    data = db.pilot;
  if (!data) return "";
  const rows: Evidence[] = m.history.flatMap(
    (v: any) => data.byVersion[m.id + "/" + v.date] || [],
  );
  const extra = data.exceptions.filter(
    (e: any) => e.sourceId === m.id && e.publicDate <= d,
  );
  const reviews = data.reviews.filter(
    (x: any) =>
      x.sourceId === m.id &&
      x.version <= d &&
      x.reviewedAt <= (ctx.params.get("reviewDate") || data.reviewThrough),
  );
  if (!rows.length && !reviews.length && !extra.length)
    return !m.problemIds.length ? "<p>关联情况待审 · 尚无试点处置</p>" : "";
  return `<section class="pilot"><h3>逐目标证据</h3>${m.problemIds
    .map((id: string) => {
      const p = ctx.ps.find((x: Problem) => x.id === id);
      if (!p) return "";
      const r = replay(
        rows.filter((e) => e.problemId === id),
        d,
      );
      return `<article>${a(["problem", id], h(p.zh), "inklink")}${join(r.active.map((e) => `<p>${h(e.scope)} · ${h(e.remaining)}</p>${reference(e, false)}`))}${r.active.some((x) => x.method !== "作者手稿" && !["待判定", "辅助", "特例", "弱化"].includes(x.relation)) ? "" : "<p>本站原目标未找到对应核验</p>"}${r.withdrawals.length ? "<p>已撤回</p>" : ""}</article>`;
    })
    .join("")}
 ${extra.map((x: any) => "<article>独立检查项 " + link(x.source, x.locator) + " " + h(x.summary) + "</article>").join("")}
 ${reviews.map((x: any) => "<article>本站审阅 " + h(x.reviewedAt) + " · " + h(x.decision) + " " + link(x.source, x.targetId) + "<p>" + h(x.reason) + "</p></article>").join("")}</section>`;
}
export function boundSeries(p: Problem, ctx: any) {
  const data = ctx.db.pilot;
  return data ? stairs(data.byProblem[p.id] || [], data.records, ctx.d) : [];
}
export function recordTable(p: Problem, ctx: any) {
  const groups = boundSeries(p, ctx);
  if (!groups.length) return "";
  return `<div tabindex="0" class="tablewrap" aria-label="有效纪录"><table><caption>按相同指标、假设和定义比较，等值保留</caption><tr><th>公开日</th><th>口径</th><th>纪录</th><th>来源</th></tr>${groups
    .flat()
    .map(
      (x) =>
        `<tr><td>${h(x.e.publicDate)}</td><td>${h(x.metric + " · " + x.domain + " " + x.definition)}</td><td>${h(x.expression)}</td><td>${link(x.e.source, x.e.locator)}</td></tr>`,
    )
    .join("")}</table></div>`;
}
