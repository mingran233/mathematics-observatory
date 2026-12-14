import {targets} from "./research";
import { esc as h, a, link, href, loadScript } from "./ui";
import { norm } from "./core";
import katex from "katex";
const verdict: Record<string, string> = {
  full: "成果组主目标覆盖完整",
  partial: "成果组主目标覆盖部分",
  "weaker-statement": "较弱命题",
  "supporting-only": "辅助命题",
};
const methods: Record<string, string> = {
  main_label: "作者标记的主要定理",
  main_env: "作者的主定理环境",
  intro_first: "引言定理，主次待核",
  first_theorem: "首个定理，主次待核",
  section_theorem: "正文的具名定理",
};
function renderedStatement(statement: string) {
  const segments = statement.match(/\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|\$(?:\\.|[^$])*?\$|[^\\$]+|[\\$]/g) || [];
  return segments.map((segment) => {
    const display = segment.startsWith("\\[") || segment.startsWith("$$");
    if (!display && !segment.startsWith("\\(") && !(segment.startsWith("$") && segment.length > 1)) return h(segment);
    const width = display || segment.startsWith("\\(") ? 2 : 1;
    try {
      return katex.renderToString(segment.slice(width, -width), {displayMode:display, throwOnError:true, trust:false});
    } catch {
      return "<code>" + h(segment) + "</code>";
    }
  }).join("");
}
function checkUrl(check: any, date: string, last: string) {
  return date === last ? check.url : check.firstLeanUrl || check.reviewedUrl;
}
function targetListings(m: any, c: any, d: string, last: string) {
  return "<h3>本版手稿的定理陈述</h3>" + m.targets.map((id: string) => {
    const target = c.targets[id];
    const ref = target.refs.filter((r: any) => r.paper === m.id && r.date <= d).at(-1);
    const checks = (m.checks || []).filter((v: any) => ref.checkIds.includes(v.id) && (d===last || v.reviewedOn && v.reviewedOn<=d));
    return '<details class="scope"><summary>' + h(ref.title || ref.label || "原文定理") + " · " + h(methods[ref.method] || ref.method) +
      '</summary><div lang="en" style="white-space:pre-wrap;overflow-wrap:anywhere;overflow-x:auto">' +
      renderedStatement(target.statement) + "</div><p>" + link(ref.url, "打开原稿第 " + ref.url.split("#L").at(-1) + " 行") + "　" +
      a(["archive", "catalog", "target", id], "定理记录", "inklink") + "</p>" +
      checks.map((v: any) => "<p>该段对应 " + link(checkUrl(v,d,last),v.id) + " · " + h(verdict[v.familyVerdict] || v.familyVerdict) + "</p>").join("") + "</details>";
  }).join("");
}
function version(m: any, d: string) {
  const history = m.history.filter((e: any) => e.date <= d);
  const last = history.at(-1),
    revision = history.filter((e: any) => e.title).at(-1) || history[0];
  const groupRevision = history.filter((e: any) => e.familyTitle).at(-1) || revision;
  return {
    ...m,
    title: revision.title || m.title,
    abstract: revision.abstract || m.abstract,
    family: last.family || revision.family || m.family,
    familyTitle: groupRevision.familyTitle,
    familyZh: groupRevision.familyZh,
    targets: revision.targets || m.targets,
    history,
    asOf: last.kind,
  };
}
function evidence(m: any, c: any, d: string, last: string, ps: any[]) {
  const covered = m.problemIds.filter((id: string) =>
    ps.some((p) => p.id === id),
  );
  const group = c.scopes[m.family],
    checks = m.checks || [];
  return (
    '<p class="muted">' +
    h(m.field) +
    " · " +
    a(["archive","catalog","family",m.family], "成果组 " + h(m.family), "inklink") +
    " · " +
    h(m.author) +
    "</p>" +
    (m.asOf==="已撤回" ? '<p><b>已撤回</b>　作者撤回了本稿的证明。以下保留撤回之前的定理陈述。</p>' : "") +
    (m.asOf==="后续论文已涵盖" ? '<p><b>后续论文已涵盖</b>　原稿保留在版本历史中。</p>' : "") +
    "<h3>" +
    h(m.familyZh || m.familyTitle) +
    '</h3><p class="muted">手稿作者的摘要</p><p lang="en">' +
    h(m.abstract) +
    "</p>" + targetListings(m,c,d,last) +
    "<h3>对应问题</h3>" +
    (covered.length
      ? '<div class="chips">' +
        covered
          .map((id: string) =>
            a(["problem", id], h(ps.find((p) => p.id === id).zh)),
          )
          .join("") +
        "</div>"
      : '<p class="muted">本稿的原文定理已列入目录。重大问题遴选、跨稿等价性与首解归属仍待逐题核定。</p>') +
    "<h3>公开版本</h3>" +
    m.history
      .map(
        (e: any) =>
          "<p><time>" + h(e.date) + "</time> " + link(e.url, e.kind) +
          (e.note ? "<br>" + h(e.note) + " " + link(e.notesUrl, "该稿版本说明") : "") + "</p>",
      )
      .join("") +
    (checks.some((v: any) => d===last || v.reviewedOn && v.reviewedOn<=d)
      ? "<h3>本稿对应的 Lean 检查</h3>" +
        checks.filter((v: any) => d===last || v.reviewedOn && v.reviewedOn<=d)
          .map(
            (v: any) =>
              "<p>" +
              link(checkUrl(v,d,last), v.title) +
              " · " +
              h(verdict[v.familyVerdict] || v.familyVerdict) +
              " · " +
              h(d===last ? v.machineCheck : "目标比对已通过") +
              (v.reviewedOn ? " · " + link(v.reviewedUrl, v.reviewedOn + " 公开检查记录") : "") +
              "<br><code>" +
              h(v.theorems.join("，")) +
              "</code></p>",
          )
          .join("")
      : "") +
    (d === last && group
      ? '<details class="scope"><summary>成果组的形式化范围及定理入口</summary>' +
        link(group.url, "上游范围说明") +
        group.targets
          .map((t: any) => "<div>" + link(t.url, t.title) + "</div>")
          .join("") +
        "</details>"
      : "")
  );
}
export async function wireCatalog(ctx: any) {
  const box = document.querySelector<HTMLElement>("#catalog");
  if (!box) return;
  await loadScript("catalog");
  if (!box.isConnected) return;
  const c = (window as any).MATH_CATALOG,
    { d, last, ps, parts, params } = ctx,
    all = c.manuscripts
      .filter((m: any) => m.date <= d)
      .map((m: any) => version(m, d));
  if (parts[2]) {
    if (parts[2] === "family") {
      const papers = all.filter((m: any) => m.family === parts[3]);
      box.innerHTML = a(["archive","catalog"],"返回手稿目录","inklink") + (papers.length ?
        '<article class="prose"><p class="muted">OpenAI 成果组 '+h(parts[3])+'</p><h2>' + h(papers[0].familyZh) +
        '</h2><p lang="en">'+h(papers[0].familyTitle)+'</p><p>本期公开手稿 '+papers.length+' 篇，所选版本共 '+
        new Set(papers.flatMap((p: any)=>p.targets)).size+' 段定理陈述。</p>'+
        papers.map((p: any)=>'<p>'+a(["archive","catalog",p.id],h(p.title),"inklink")+'<br><small>'+
          h(p.asOf)+' · '+p.targets.length+' 段定理陈述</small></p>').join('')+"</article>" :
        "<p>该日期尚无这个成果组的公开记录。</p>");
      return;
    }
    if (parts[2] === "target") {
      const target = c.targets[parts[3]];
      const references = target?.refs.filter((ref: any) => ref.date <= d) || [];
      box.innerHTML = a(["archive","catalog"],"返回手稿目录","inklink") + (references.length ?
        '<article class="prose"><h2>原稿定理</h2><p class="muted">' + h(target.id) +
        '</p><div lang="en" style="white-space:pre-wrap;overflow-wrap:anywhere;overflow-x:auto">' +
        renderedStatement(target.statement) + '</div><h3>手稿与版本</h3>' + references.map((ref: any) => {
          const paper=all.find((r: any)=>r.id===ref.paper);
          const original=paper.history.find((v: any)=>v.date===ref.date && v.targets?.includes(target.id));
          return '<p><time>'+h(ref.date)+'</time>　'+a(["archive","catalog",ref.paper],h(original?.title || paper.title),"inklink",{d:ref.date})+" · "+
            h(methods[ref.method])+" · "+link(ref.url,"定理原文")+"</p>";
        }).join("")+"</article>" : "<p>该日期尚无这条定理的公开版本。</p>");
      return;
    }
    const m = all.find((x: any) => x.id === parts[2]);
    box.innerHTML =
      a(["archive", "catalog"], "返回手稿目录", "inklink") +
      (m
        ? '<article class="prose"><h2>' +
          h(m.title) +
          "</h2>" +
          targets(m,ctx) + evidence(m, c, d, last, ps) +
          "</article>"
        : "<p>该日期未收录这篇手稿。</p>");
    return;
  }
  const initial = all.filter((m: any) => m.initial),
    release = c.releases.filter((r: any) => r.date <= d).at(-1);
  box.innerHTML =
    '<div class="catalogfacts"><div><b>' +
    initial.length +
    "</b>首发手稿</div><div><b>" +
    new Set(initial.map((m: any) => m.history[0].family)).size +
    "</b>首发成果组</div><div><b>" +
    (release?.count || 0) +
    "</b>当时在册</div><div><b>" +
    all.length +
    "</b>累计公开手稿</div></div>" +
    '<p>每篇手稿可查看带出处的具体定理。当前版本共索引 ' +
    new Set(all.flatMap((m: any) => m.targets)).size +
    ' 段定理陈述。相同成果组内的同文陈述共用记录，重大问题另按问题页计数。</p>' +
    '<div class="filters"><label>标题、定理、问题名或编号<input id="catalog-q" type="search" placeholder="如 Hodge、霍奇、001"></label><label>目录范围<select id="catalog-scope"><option value="">全部记录</option><option value="initial">仅首发</option><option value="later">后续新增</option><option value="withdrawn">已撤回</option><option value="revised">有修订</option><option value="replaced">被后续工作涵盖</option><option value="linked">关联本站问题</option><option value="unlinked">尚未关联问题页</option><option value="multiple">含多条定理陈述</option><option value="support">含辅助命题的 Lean 核对</option></select></label><label>主领域<select id="catalog-field"><option value="">全部领域</option>' +
    [...new Set(all.map((m: any) => m.field))]
      .sort()
      .map((f) => "<option>" + h(f) + "</option>")
      .join("") +
    '</select></label></div><p class="muted">首发提交 <code>' +
    h(c.initialCommit.slice(0, 12)) +
    "</code> · 当前回放版本 <code>" +
    h(release?.commit.slice(0, 12) || "尚未发布") +
    "</code> " +
    (release
      ? link(
          "https://github.com/openai/math/tree/" + release.commit,
          "原始目录",
        )
      : "") +
    '</p><div id="catalog-list"></div>';
  let n = 40;
  const input = box.querySelector<HTMLInputElement>("#catalog-q")!,
    scope = box.querySelector<HTMLSelectElement>("#catalog-scope")!,
    field = box.querySelector<HTMLSelectElement>("#catalog-field")!;
  input.value = params.get("cq") || "";
  scope.value = params.get("scope") || "";
  field.value = params.get("cf") || "";
  const searchIndex = new Map(
    all.map((m: any) => [
      m.id,
      norm(
        [
          m.id,
          m.title,
          m.family,
          m.familyTitle,
          m.familyZh,
          m.field,
          m.author,
          m.abstract,
          ...m.targets.map((id: string) => id + " " + c.targets[id].statement),
          ...m.problemIds.map(
            (id: string) => ps.find((p) => p.id === id)?.zh || id,
          ),
          ...(d === last
            ? (m.checks || []).flatMap((c: any) => [c.title, ...c.theorems])
            : []),
        ].join(" "),
      ),
    ]),
  );
  function update() {
    const query = norm(input.value),
      filtered = all.filter((m: any) => {
        const include: Record<string, boolean> = {
          initial: m.initial,
          later: !m.initial,
          withdrawn: m.asOf === "已撤回",
          replaced: m.asOf === "后续论文已涵盖",
          revised: m.history.some((e: any) => /修订|修复/.test(e.kind)),
          linked: !!m.problemIds.length,
          unlinked: !m.problemIds.length,
          multiple: m.targets.length > 1,
          support: d===last && (m.checks||[]).some((v: any)=>v.familyVerdict==="supporting-only"),
        };
        return (
          (!scope.value || include[scope.value]) &&
          (!field.value || m.field === field.value) &&
          String(searchIndex.get(m.id)).includes(query)
        );
      });
    box.querySelector("#catalog-list")!.innerHTML =
      "<p>" +
      filtered.length +
      " 篇匹配</p>" +
      filtered
        .slice(0, n)
        .map(
          (m: any) =>
            '<details class="manuscript" data-manuscript="' +
            h(m.id) +
            '"><summary><span><code>' +
            h(m.family) +
            "</code> " +
            h(m.title) + '<br><span class="muted">' + h(m.familyZh) +
            "</span></span><small>" +
            h(m.asOf) +
            "</small></summary><div></div></details>",
        )
        .join("") +
      (filtered.length > n
        ? '<button class="outline" id="more">继续显示 40 篇</button>'
        : "");
    box.querySelectorAll<HTMLDetailsElement>(".manuscript").forEach(
      (el) =>
        (el.ontoggle = () => {
          const body = el.querySelector("div")!;
          if (el.open && !body.childElementCount) {
            const m = all.find((m: any) => m.id === el.dataset.manuscript);
            body.innerHTML =
              a(["archive", "catalog", m.id], "手稿固定链接", "inklink") +
              evidence(m, c, d, last, ps);
          }
        }),
    );
    const more = box.querySelector<HTMLButtonElement>("#more");
    if (more)
      more.onclick = () => {
        n += 40;
        update();
      };
  }
  for (const el of [input, scope, field])
    el.addEventListener("input", () => {
      history.replaceState(
        null,
        "",
        href(parts, { cq: input.value, scope: scope.value, cf: field.value }),
      );
      n = 40;
      update();
    });
  update();
}
