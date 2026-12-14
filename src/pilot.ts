import { at, endDate, type Problem } from "./core.ts";

export type Evidence = {
  problemId: string;
  eventId: string;
  evidenceId: string;
  targetId: string;
  source: string;
  sourceId?: string;
  tex?: string;
  texUrl?: string;
  publicDate: string;
  version: string;
  locator: string;
  kinds: string[];
  relation: string;
  method: string;
  verdict: string;
  action: string;
  summary: string;
  scope: string;
  remaining: string;
  math?: boolean;
  mathDate?: string;
  priorId?: string;
  chain?: string;
};
export type Bound = {
  evidenceId: string;
  metric: string;
  domain: string;
  definition: string;
  side: "upper" | "lower";
  value: number;
  expression: string;
  precision?: number;
};
export const collections = ["经典难题", "现代前沿", "AI 成果"];
export const unique = <T>(xs: T[]) => [...new Set(xs)];
const day = (e: Evidence) => endDate(e.publicDate);
const mathDay = (e: Evidence) => endDate(e.mathDate || e.publicDate);
function latest(rows: Evidence[], key = day) {
  const date = rows.map(key).sort().at(-1);
  return rows.filter((x) => key(x) === date);
}
export function replay(input: Evidence[], d: string) {
  const history = input
    .filter((x) => day(x) <= d)
    .sort((a, b) => day(b).localeCompare(day(a)));
  const retired = new Set(history.map((x) => x.priorId).filter(Boolean));
  const active = history.filter(
    (x) => !retired.has(x.evidenceId) && x.action !== "撤回",
  );
  const math = active.filter((x) => x.math !== false);
  const same = (a: Evidence, b: Evidence) =>
    a.targetId === b.targetId &&
    (a.chain || a.eventId) === (b.chain || b.eventId);
  const conflicts = active.filter(
    (x) =>
      ["通过", "失败"].includes(x.verdict) &&
      active.some(
        (y) =>
          same(x, y) && y.verdict === (x.verdict === "通过" ? "失败" : "通过"),
      ),
  );
  const pending = math.filter(
    (x) =>
      x.kinds.includes("完整证明主张") &&
      x.verdict === "待定" &&
      !active.some((y) => same(x, y) && y.verdict === "通过"),
  );
  return {
    history,
    active,
    math,
    summary: latest(math, mathDay),
    changes: latest(history),
    conflicts,
    pending,
    withdrawals: history.filter((x) => x.action === "撤回"),
  };
}
export function selectProgress(
  rows: Evidence[],
  d: string,
  params: URLSearchParams,
) {
  const r = replay(rows, d),
    mode = params.get("activity");
  const pool =
    mode === "存在核验分歧"
      ? r.conflicts
      : mode === "完整手稿待核验"
        ? r.pending
        : mode === "近期有数学进展"
          ? r.math.filter(
              (x) => Date.parse(d) - Date.parse(mathDay(x)) < 90 * 86400000,
            )
          : r.history;
  return pool.filter(
    (x) =>
      ["relation", "method", "verdict", "action"].every(
        (k) => !params.get(k) || x[k as keyof Evidence] === params.get(k),
      ) &&
      (!params.get("kind") || x.kinds.includes(params.get("kind")!)),
  );
}
export function matches(
  p: Problem,
  pilot: any,
  d: string,
  params: URLSearchParams,
) {
  const wanted = params.get("sets")?.split(",").filter(Boolean) || [];
  const has = (s: string) => pilot.bySet[s]?.includes?.(p.id);
  if (
    wanted.length &&
    !(params.get("allSets") ? wanted.every(has) : wanted.some(has))
  )
    return false;
  return (
    !["activity", "relation", "method", "verdict", "action", "kind"].some((k) =>
      params.get(k),
    ) || selectProgress(pilot.byProblem[p.id] || [], d, params).length > 0
  );
}
// Each stair is the best surviving record, within one mathematical definition.
export function stairs(rows: Evidence[], bounds: Bound[], d: string) {
  const byId = new Map(replay(rows, d).active.map((e) => [e.evidenceId, e]));
  const groups = new Map<string, Array<Bound & { e: Evidence }>>();
  for (const b of bounds) {
    const e = byId.get(b.evidenceId);
    if (!e) continue;
    const k = JSON.stringify([b.metric, b.domain, b.definition, b.side]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push({ ...b, e });
  }
  return [...groups.values()].map((group) => {
    group.sort((a, b) => day(a.e).localeCompare(day(b.e)));
    return group.filter(
      (b, i) =>
        !group
          .slice(0, i)
          .some(
            (a) =>
              (a.value - b.value) * (b.side === "upper" ? -1 : 1) >
              (a.precision || 0) + (b.precision || 0),
          ),
    );
  });
}
export function directions(db: any, ps: Problem[], d: string) {
  const mapped = new Set<string>();
  const rows = db.taxonomy.flatMap((f: any) =>
    f.subs.map(({ name }: any) => {
      const members = ps.filter((p) => p.field === f.field && p.sub === name);
      const ids = members.map((p) => p.id);
      ids.forEach((id) => mapped.add(id));
      const sets = collections.map((s) =>
        ids.filter((id) => db.pilot.bySet[s]?.includes(id)),
      );
      const checked = db.pilot.members
        .filter((x: any) => ids.includes(x.problemId))
        .map((x: any) => x.reviewedAt)
        .sort()
        .at(-1);
      return {
        field: f.field,
        name,
        ids,
        sets,
        checked,
        open: members.filter((p) => at(p, d).state === "open").map((p) => p.id),
        cross: ps
          .filter((p) => !ids.includes(p.id) && p.tags?.includes(name))
          .map((p) => p.id),
      };
    }),
  );
  return {
    rows,
    covered: rows.filter((x: any) => x.ids.length),
    unmapped: ps.filter((p) => !mapped.has(p.id)).map((p) => p.id),
  };
}
export function manuscripts(pilot: any, d: string, batch: string) {
  const rows = pilot.papers.filter(
    (x: any) =>
      x.date <= d &&
      (batch === "历史全部" ||
        (batch === "当日在册"
          ? !x.retired || x.retired > d
          : pilot.cohort.launch.includes(x.id))),
  );
  return {
    rows,
    linked: rows.filter((x: any) => x.linked),
    unlinked: rows.filter((x: any) => !x.linked),
  };
}
export function reviewStats(pilot: any, date: string) {
  const { cohort: c } = pilot;
  const reviews = pilot.reviews.filter((x: any) => x.reviewedAt <= date);
  const done = c.sample.filter((id: string) => {
    const all = pilot.reviews.filter((x: any) => x.sourceId === id);
    return (
      all.length &&
      all.every((x: any) => x.reviewedAt <= date && x.decision !== "待核验")
    );
  });
  const independent = pilot.independent.filter(
    (x: any) => x.reviewedAt <= date,
  );
  const classified = unique(
    pilot.members
      .filter(
        (x: any) => x.reviewedAt <= date && c.problems.includes(x.problemId),
      )
      .map((x: any) => x.problemId),
  );
  return {
    reviews,
    done,
    independent,
    classified,
    linked: independent.filter((x: any) => x.linked),
  };
}
