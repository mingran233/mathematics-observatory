import fs from "node:fs";
import {pilotIndex} from "./pilot.mjs";
import path from "node:path";
import { createHash } from "node:crypto";
const read = (name) =>
  JSON.parse(
    fs.readFileSync(`data/${name}.json`, "utf8").replace(/^\uFEFF/, ""),
  );
export function compile({pilot=process.env.MATH_PILOT!=="off",write=true}={}) {
  const frozen=pilot?read('pilot-events'):[];
  const taxonomy = read("taxonomy");
  const rarity = read("rarity");
  const tiers = new Map();
  for (const [tier, list] of Object.entries(rarity.overrides)) {
    for (const id of list) {
      if (tiers.has(id)) throw Error("稀有度重复 " + id);
      tiers.set(id, tier);
    }
  }
  const config = read("snapshot"),
    last = config.cutoff.slice(0, 10),
    bundles = [
      "seed",
      "frontier",
      "classics",
      "catalog-problems",
      "supplement",
      "survey",
      "open-landmarks",
      "open-fields",
      "open-applied",
      "expansion-a",
      "expansion-b",
      "december-progress",
      "openai-dec12",
      ...fs.readdirSync("data").filter(f => /^update-\d{4}-\d{2}-\d{2}.*\.json$/.test(f))
        .sort().map(f => f.slice(0, -5)),
    ].map(read);
  // One problem can appear in several releases. Keep every dated event.
  const updates = new Map();
  for (const bundle of bundles)
    for (const [id, change] of Object.entries(bundle.events || {})) {
      if (!updates.has(id)) updates.set(id, []);
      updates.get(id).push(change);
    }
  const catalog = read("catalog"),
    pinUrl = (url, d) =>
      typeof url === "string" && url.includes("github.com/openai/math/")
        ? url.replace(
            "/main/",
            "/" +
              (catalog.releases.filter((r) => r.date <= d).at(-1)?.commit ||
                catalog.commit) +
              "/",
          )
        : url;
  if (catalog.cutoff !== config.cutoff)
    throw Error("全站与手稿核对截点不一致，请先核对上游版本及发布历史");
  const seen = new Set(),
    ids = new Set(),
    problems = [];
  for (const bundle of bundles)
    for (const p of bundle.problems) {
      p.sub = p.sub.replace("（合并入口）", "");
      if (ids.has(p.id)) throw Error("重复问题 " + p.id);
      ids.add(p.id);
      p.rarity = tiers.get(p.id) || "bronze";
      if (
        !taxonomy
          .find((f) => f.field === p.field)
          ?.subs.some((s) => s.name === p.sub)
      )
        throw Error(`分类错误 ${p.id} ${p.field}/${p.sub}`);
      p.aliases ??= [];
      p.tags ??= [];
      p.sources ??= [];
      p.events ??= [];
      for (const update of updates.get(p.id) || []) {
        p.sources.push(...update.sources);
        p.events.push(update.event);
      }
      if (p.id === "schanuel") p.aliases.push("Schanuel", "e+π", "e+pi", "沙努埃尔猜想");
      updates.delete(p.id);
      for (const source of p.sources) source.url = pinUrl(source.url, last);
      for (const bound of p.bounds || [])
        bound.source = pinUrl(bound.source, bound.date);
      for (const e of p.events) {
        e.source = pinUrl(e.source, e.date);
        if (
          !/^(\d{4}(-\d{2}(-\d{2})?)?|\d{3}0年代)$/.test(e.date) ||
          e.date > last
        )
          throw Error("公开日期错误 " + p.id + " " + e.date);
        if (
          e.state &&
          e.state !== "open" &&
          !["ai", "joint", "human"].includes(e.lead)
        )
          throw Error("归属缺失 " + p.id);
        const saved=frozen.find(x=>x.problemId===p.id&&x.source===e.source&&x.date===e.date);
        if(saved){
          if(p.events.filter(y=>y.date===e.date&&pinUrl(y.source,y.date)===e.source).length!==1)
            throw Error("请显式消歧事件 "+saved.eventId);
          e.id ??= saved.eventId;
        }
        e.id ??=
          p.id +
          "-" +
          createHash("sha256")
            .update([e.date, e.kind, e.title].join("|"))
            .digest("hex")
            .slice(0, 12);
        if (seen.has(e.id)) throw Error("重复事件 " + e.id);
        seen.add(e.id);
      }
      problems.push(p);
    }
  if (updates.size) throw Error("未匹配事件 " + [...updates.keys()]);
  for (const id of tiers.keys()) {
    if (!ids.has(id)) throw Error("稀有度引用了未知题目 " + id);
  }
  const collections = Object.assign(
      {},
      ...bundles.map((b) => b.collections || {}),
    ),
    edges = bundles.flatMap((b) => b.edges || []);
  const batches = bundles.flatMap((b) => b.batches || []);
  const byId = new Map(problems.map((p) => [p.id, p]));
  for (const m of catalog.manuscripts)
    for (const id of m.problemIds) {
      const p = byId.get(id);
      if (!p) throw Error("手稿引用未知问题 " + id);
      (p.manuscripts ??= []).push({ id: m.id, title: m.title, date: m.date });
    }
  for (const record of Object.values(collections).flat())
    for (const id of record.ids)
      if (!ids.has(id)) throw Error("专题问题缺失 " + id);
  for (const e of edges)
    if (!ids.has(e.from) || !ids.has(e.to))
      throw Error("关系端点缺失 " + JSON.stringify(e));
  for (const b of batches) b.url = pinUrl(b.url, b.date);
  for (const edge of edges)
    edge.source = pinUrl(edge.source, edge.date || last);
  const db = {
    ...config,
    rarity: rarity.criteria,
    taxonomy,
    problems,
    edges,
    collections,
    batches,
    coverage: read("coverage"),
    proofFiles: read("nexus-files"),
    statements: read("december-statements"),
  };
  for (const item of db.coverage)
    item.sub = item.sub.replace("（合并入口）", "");
  if(pilot) db.pilot=pilotIndex(db,catalog,read("pilot-cohort"),fs.readdirSync("data")
    .filter(name=>/^pilot-(progress|reviews|update-[\w-]+)\.json$/.test(name))
    .sort().map(name=>read(name.slice(0,-5))));
  if(!write)return db;
  fs.mkdirSync("dist/assets", { recursive: true });
  fs.writeFileSync(
    "dist/assets/snapshot.js",
    "window.MATH_DATA=" + JSON.stringify(db) + ";\n",
  );
  catalog.scopes = read("catalog-scopes");
  fs.writeFileSync(
    "dist/assets/catalog.js",
    "window.MATH_CATALOG=" + JSON.stringify(catalog) + ";\n",
  );
  return db;
}
if (path.basename(process.argv[1]||"")==="import.mjs")
  console.log("独立问题", compile().problems.length);
