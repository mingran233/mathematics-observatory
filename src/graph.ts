import ForceGraph3D from "3d-force-graph";
import * as THREE from "three";
import {fieldCenters,nodePosition} from "./layout";
import { at, endDate, norm, modes, match, eventModels } from "./core";
import { esc as h, a, href, link } from "./ui";
import { openColor, humanColor, nightSky, starTexture } from "./stars";
const personAliases: Record<string, string> = {
  陶哲轩: "Terence Tao",
  欧拉: "Euler",
  佩雷尔曼: "Perelman",
  黎曼: "Riemann",
  法尔廷斯: "Faltings",
  王虹: "Hong Wang",
  埃尔德什: "Erdős",
  阿尔珀格: "Alpöge",
  希尔伯特: "Hilbert",
  维尔斯: "Wiles",
};
function nameMatch(text: string, input: string) {
  return [input, personAliases[input]]
    .filter(Boolean)
    .some((q) => norm(text).includes(norm(q)));
}
function family(name: string) {
  if (/claude|fable|opus|anthropic/i.test(name)) return "Claude / Anthropic";
  if (/gemini|google|alpha|aletheia/i.test(name)) return "Google DeepMind";
  if (/openai|astra|gpt|sol\b/i.test(name)) return "GPT / OpenAI";
  return name;
}
const familyColors: Record<string,string> = {
  "GPT / OpenAI": "#79c7ff", "Claude / Anthropic": "#ff9874", "Google DeepMind": "#85e5a4",
};
const familyColor = (name: string) => familyColors[family(name)] || "#d4a3fa";
function mount(ctx: any) {
  const { d, db, ps, params } = ctx,
    container = document.querySelector<HTMLElement>("#graph-view")!,
    fallback = document.querySelector<HTMLElement>("#related-list")!,
    side = document.querySelector<HTMLElement>("#graph-side")!;
  const modelQ = family(params.get("model") || ""),
    fieldQ = params.get("field") || "",
    person = params.get("person") || "",
    batch = params.get("batch") || "",
    qid = params.get("node") || "";
  const families = [
    ...new Set<string>(
      ps.flatMap((p: any) => at(p, d).events.flatMap(eventModels).map(family)),
    ),
  ].sort();
  const chosenModel = (name: string) => !modelQ || family(name) === modelQ;
  const dates = (e: any) => !e.date || endDate(e.date) <= d;
  const qualify = (p: any) => {
    const ev = at(p, d).events;
    return (
      (!fieldQ || p.field===fieldQ) &&
      (!batch || ev.some((e) => e.batch === batch)) &&
      (!modelQ || ev.some((e) => eventModels(e).some(chosenModel))) &&
      (!person ||
        nameMatch(p.proposer || "", person) ||
        ev.some((e) =>
          nameMatch([e.people, e.detail].flat().join(" "), person),
        ))
    );
  };
  const pool = ps.filter(qualify);
  const form = document.querySelector("#graph-tools")!;
  const baseSelect = (xs: string[], val: string) =>
    xs
      .map(
        (x) =>
          "<option" + (x === val ? " selected" : "") + ">" + h(x) + "</option>",
      )
      .join("");
  form.innerHTML =
    '<label>主领域<select id="gfield"><option value="">全部领域</option>'+baseSelect(db.taxonomy.map((f:any)=>f.field),fieldQ)+'</select></label>'+
    '<label>模型家族<select id="gmodel"><option value="">全部家族</option>' +
    baseSelect(modelQ && !families.includes(modelQ) ? [...families,modelQ] : families, modelQ) +
    '</select></label><label>数学家<input id="gperson" list="mathnames" placeholder="姓名或别名" value="' +
    h(person) +
    '"><datalist id="mathnames">' +
    [
      ...new Set(
        ps.flatMap((p: any) =>
          [
            p.proposer,
            ...at(p, d).events.flatMap((e) => e.people || []),
          ].filter(Boolean),
        ),
      ),
    ]
      .map((n) => '<option value="' + h(n) + '">')
      .join("") +
    '</datalist></label><label>定位问题<input type="search" id="gquery" placeholder="中文、英文或简称"></label>' +
    (batch
      ? "<span>" +
        a(["graph"], "清除批次筛选", "outline", { batch: null }) +
        "</span>"
      : "");
  const change = (key: string, value: string) =>
    (location.hash = href(["graph"], { [key]: value, node: null }));
  form.querySelector<HTMLSelectElement>("#gfield")!.onchange = e=>change("field",(e.target as HTMLSelectElement).value);
  form.querySelector<HTMLSelectElement>("#gmodel")!.onchange = (e) =>
    change("model", (e.target as any).value);
  form.querySelector<HTMLInputElement>("#gperson")!.onchange = (e) =>
    change("person", (e.target as any).value.trim());
  const fields = db.taxonomy.map((f: any) => f.field);
  const centers = fieldCenters(fields.length);
  const nodes = pool.map((p: any) => {
    const center = centers[fields.indexOf(p.field)], s = at(p, d);
    return {
      id: p.id,
      name: p.zh,
      p,
      s,
      ...nodePosition(p.id,center),
      color:
        s.lead === "open"
          ? openColor
          : s.lead === "human"
            ? humanColor
            : familyColor(eventModels(s.first)[0] || ""),
    };
  });
  const nodeMap = new Map(nodes.map((n: any) => [n.id, n] as const)),
    edges = db.edges
      .filter((e: any) => dates(e) && nodeMap.has(e.from) && nodeMap.has(e.to))
      .map((e: any) => ({
        ...e,
        source: e.from,
        target: e.to,
        evidence: e.source,
      }));
  const legends = document.querySelector("#graph-legend")!;
  legends.innerHTML =
    '<span><i class="star-key" style="color:'+openColor+'">✦</i>开放</span><span><i class="star-key" style="color:'+humanColor+'">★</i>人类首解</span>' +
    families
      .map(
        (m) =>
          '<span><i class="star-key" style="color:' +
          familyColor(m) +
          '">✦</i>' +
          h(m) +
          "</span>",
      )
      .join("");
  let graph: any,
    selectedId = "",
    neighbors = new Set<string>(),
    disposed = false;
  const relation = (e: any) =>
    a(["problem", e.from], h((nodeMap.get(e.from) as any)?.name)) +
    " <b>" +
    h(e.type) +
    "</b> " +
    a(["problem", e.to], h((nodeMap.get(e.to) as any)?.name)) +
    " " +
    link(e.evidence, "关系依据");
  function choose(id: string, move: boolean) {
    const n: any = nodeMap.get(id);
    if (!n) return;
    selectedId = id;
    history.replaceState(null,"",href(["graph"],{node:id}));
    const rel = edges.filter((e: any) => e.from === id || e.to === id);
    neighbors = new Set([
      id,
      ...rel.map((e: any) => (e.from === id ? e.to : e.from)),
    ]);
    const ev = n.s.events.filter(
      (e: any) =>
        (!modelQ || eventModels(e).some(chosenModel)) &&
        (!person || nameMatch([e.people, e.detail].join(" "), person)),
    );
    side.innerHTML =
      '<span class="muted">' +
      h(n.p.field) +
      " / " +
      h(n.p.sub) +
      "</span><h2>" +
      h(n.name) +
      "</h2><p>" +
      h(modes[n.s.state]) +
      " · " +
      h(modes[n.s.lead]) +
      "</p><p>" +
      h(n.s.latest?.detail || n.p.statement) +
      "</p>" +
      a(["problem", id], "打开问题档案", "outline") +
      (person && nameMatch(n.p.proposer || "", person)
        ? "<p>提出者 · " + h(n.p.proposer) + "</p>"
        : "") +
      (modelQ || person
        ? ev
            .map(
              (e: any) =>
                "<p>" +
                h(e.date) +
                " · " +
                h(e === n.s.first ? "首次解决" : e.kind) +
                " · " +
                h([...eventModels(e), ...(e.people || [])].join("、")) +
                "<br>" +
                h(e.detail) +
                "</p>",
            )
            .join("")
        : "") +
      "<h3>有依据的连线</h3>" +
      rel.map((e: any) => "<p>" + relation(e) + "</p>").join("") +
      (rel.length ? "" : "<p>当前无关联记录。</p>");
    if (graph) {
      graph.nodeVisibility((node:any)=>neighbors.has(node.id))
        .linkVisibility((edge:any)=>edge.from===id||edge.to===id);
      for (const [key, object] of objects) {
        object.material.transparent = true;
        object.material.opacity = neighbors.has(key) ? 1 : 0.24;
        object.scale.setScalar(key === id ? 14 : 10);
      }
      updateLabels();
      graph.linkWidth((e: any) => (e.from === id || e.to === id ? 1.2 : 0.3));
      if (move)
        graph.cameraPosition(
          { x: n.fx + 42, y: n.fy + 35, z: n.fz + 76 },
          { x: n.fx, y: n.fy, z: n.fz },
          650,
        );
    }
  }
  function showList(q: string) {
    const found = pool.filter((p: any) => match(p, q));
    fallback.innerHTML =
      "<summary>问题与关联列表 · " +
      found.length +
      "</summary>" +
      found
        .map(
          (p: any) =>
            '<div class="graphitem"><button data-focus="' +
            h(p.id) +
            '">' +
            h(p.zh) +
            "</button>" +
            a(["problem", p.id], "档案", "textlink") +
            "</div>",
        )
        .join("") +
      (found.length ? "" : "<p>没有匹配的问题。</p>");
    if (q) fallback.setAttribute("open", "");
    fallback
      .querySelectorAll<HTMLButtonElement>("[data-focus]")
      .forEach((b) => (b.onclick = () => choose(b.dataset.focus!, true)));
  }
  const search = form.querySelector<HTMLInputElement>("#gquery")!;
  search.oninput = () => showList(search.value);
  search.onkeydown = (e) => {
    if (e.key === "Enter") {
      const p = pool.find((p: any) => match(p, search.value));
      if (p) choose(p.id, true);
    }
  };
  showList("");
  const owned: any[] = [],
    objects = new Map<string, any>();
  const textures = new Map<string, THREE.Texture>();
  function makeNode(n: any) {
    const families = [...new Set(eventModels(n.s.first).map(family))];
    const partner = families.length > 1 ? familyColor(families[1]) : undefined;
    const key = [n.color, n.s.lead, partner].join("/");
    let map = textures.get(key);
    if (!map) {
      map = starTexture(n.color, n.s.lead, partner);
      textures.set(key, map);
      owned.push(map);
    }
    const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false });
    const star = new THREE.Sprite(material);
    star.scale.setScalar(n.id === selectedId ? 14 : 10);
    owned.push(material);
    objects.set(n.id, star);
    return star;
  }
  let ro: ResizeObserver | undefined,
    updateLabels = () => {},
    clearLabels = () => {},
    aborted = false;
  try {
    if (!pool.length) {
      container.innerHTML = '<p class="empty">该日期和筛选条件下没有节点。</p>';
      aborted = true;
    }
    if (!aborted) {
      const graphArea = document.createElement("div");
      container.append(graphArea);
      graph = new (ForceGraph3D as any)(graphArea, { controlType: "orbit" })
        .width(container.clientWidth)
        .height(container.clientHeight)
        .backgroundColor("#101827")
        .showNavInfo(false)
        .enableNodeDrag(false)
        .cooldownTicks(0)
        .nodeLabel((n: any) => h(n.name) + " · " + modes[n.s.state])
        .nodeThreeObject(makeNode)
        .linkLabel((e: any) => h(e.type))
        .linkColor((e:any) => selectedId && e.from!==selectedId && e.to!==selectedId ? "#526880" : "#9eb6cf")
        .linkOpacity(0.65)
        .linkDirectionalArrowLength(2.8)
        .linkDirectionalArrowRelPos(0.85)
        .onNodeClick((n: any) => choose(n.id, true))
        .onLinkClick((e: any) => {
          side.innerHTML = "<h2>数学关系</h2><p>" + relation(e) + "</p>";
        })
        .graphData({ nodes, links: edges });
      const sky = nightSky();
      graph.scene().background = sky;
      owned.push(sky);
      graph.cameraPosition({ x: 0, y: 65, z: 440 }, { x: 0, y: 0, z: 0 });
      const layer = document.createElement("div");
      layer.className = "sky-labels";
      layer.setAttribute("aria-hidden","true");
      container.append(layer);
      const captions: { el: HTMLSpanElement; pos: THREE.Vector3; node?: string;
        landmark: boolean; width: number; height: number }[] = [];
      function caption(text:string, pos:THREE.Vector3, node?:string, landmark=false) {
        const el = document.createElement("span");
        el.className = node ? "sky-object" : "sky-field";
        el.textContent = text;
        layer.append(el);
        captions.push({el,pos,node,landmark,width:el.offsetWidth,height:el.offsetHeight});
      }
      fields.forEach((f:string,i:number) => {
        if (pool.some((p:any)=>p.field===f))
          caption(f,new THREE.Vector3(centers[i][0],centers[i][1]+39,centers[i][2]));
      });
      const landmarks = new Set(["rh","p-np","omega","mordell","hopf-s6","kakeya","navier-stokes","poincare"]);
      for (const n of nodes) caption(n.name,new THREE.Vector3(n.fx,n.fy,n.fz),n.id,landmarks.has(n.id));
      // Pack labels in screen coordinates after projection. All labels remain upright while orbiting.
      const projected = new THREE.Vector3();
      updateLabels = () => {
        const camera = graph.camera(), width = container.clientWidth, height = container.clientHeight;
        camera.updateMatrixWorld();
        const occupied:{x:number;y:number;w:number;h:number}[] = [];
        const candidates = captions.filter(c => {
          const distance = camera.position.distanceTo(c.pos);
          const show = selectedId ? (c.node && neighbors.has(c.node)) :
            (c.node ? distance < 115 || c.landmark : distance > 84);
          c.el.hidden = true;
          return show;
        }).sort((a,b) => {
          const rank=(c:typeof a)=>c.node===selectedId?0:!c.node?1:c.landmark?2:3;
          return rank(a)-rank(b) || camera.position.distanceToSquared(a.pos)-camera.position.distanceToSquared(b.pos);
        });
        for (const c of candidates) {
          projected.copy(c.pos).project(camera);
          if (Math.abs(projected.x)>1 || Math.abs(projected.y)>1 || Math.abs(projected.z)>1) continue;
          const px=(projected.x+1)*width/2, py=(1-projected.y)*height/2;
          const w=c.width,h=c.height;
          const places=c.node ? [[8,-h-1],[-w-8,-h-1],[8,5],[-w-8,5]] :
            [[-w/2,-h/2],[-w/2,-h-8],[-w/2,8],[6,-h/2]];
          for(const [dx,dy] of places) {
            const x=px+dx,y=py+dy;
            if(x<4||x+w>width-4||y<4||y+h>height-4) continue;
            if(occupied.some(r=>x<r.x+r.w+5 && x+w+5>r.x && y<r.y+r.h+3 && y+h+3>r.y)) continue;
            c.el.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";
            c.el.hidden=false;
            occupied.push({x,y,w,h});
            break;
          }
        }
      };
      graph.controls().addEventListener("change",updateLabels);
      clearLabels=()=>{graph.controls().removeEventListener("change",updateLabels);layer.remove();};
      updateLabels();
      ro = new ResizeObserver(() => {
        if (disposed) return;
        graph.width(container.clientWidth).height(container.clientHeight);
        updateLabels();
      });
      ro.observe(container);
    }
  } catch {
    if (graph) graph._destructor();
    graph = null;
    container.innerHTML =
      '<div class="empty"><strong>此设备无法显示 WebGL 三维图</strong><p>下方可搜索、选择问题并查看同一批数学关系。</p></div>';
    fallback.setAttribute("open", "");
  }
  if (qid && nodeMap.has(qid)) choose(qid, true);
  if(graph){
    const reset=document.createElement("button");
    reset.className="outline";
    reset.textContent="回到全图";
    reset.onclick=()=>{
      if(selectedId){location.hash=href(["graph"],{node:null});return}
      graph.cameraPosition({x:0,y:65,z:440},{x:0,y:0,z:0},450);
    };
    form.append(reset);
  }
  return () => {
    disposed = true;
    ro?.disconnect();
    clearLabels();
    if (graph) {
      graph._destructor();
    }
    owned.forEach((o) => o.dispose());
  };
}
(window as any).mountMathGraph = mount;
