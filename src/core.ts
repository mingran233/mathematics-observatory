export type Source = { label: string; url: string };
export type EventRow = {
  id: string;
  date: string;
  achieved?: string;
  kind: string;
  title: string;
  detail: string;
  state?: "open" | "solved" | "refuted";
  lead?: "ai" | "human" | "joint";
  model?: string;
  models?: string[];
  people?: string[];
  major?: boolean;
  batch?: string;
  source?: string;
  roles?: unknown;
  substantive?: boolean;
};
export const eventModels = (e: EventRow | undefined): string[] =>
  e
    ? [
        ...new Set(
          [e.model, ...(e.models || [])].filter((x): x is string => !!x),
        ),
      ]
    : [];
export type Problem = {
  id: string;
  zh: string;
  en: string;
  field: string;
  sub: string;
  tags: string[];
  aliases: string[];
  since?: string;
  proposer?: string;
  summary: string;
  statement: string;
  formula?: string;
  sources: Source[];
  events: EventRow[];
  [key: string]: any;
};
export const endDate = (s: string) =>
  s.endsWith("年代")
    ? s.slice(0, 3) + "9-12-31"
    : s.length === 4
      ? s + "-12-31"
      : s.length === 7
        ? s +
          "-" +
          new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)).getUTCDate()
        : s.slice(0, 10);
export const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f\s‐‑–—.:()（）·_-]/g, "");
export function known(p: Problem, date: string, last: string) {
  return (
    date === last ||
    [p.since, p.existenceBy, ...p.events.map((e) => e.date)].some(
      (t) => t && endDate(t) <= date,
    )
  );
}
export function at(p: Problem, date: string) {
  const events = p.events
    .filter((e) => endDate(e.date) <= date)
    .sort((a, b) => endDate(a.date).localeCompare(endDate(b.date)));
  let first: EventRow | undefined;
  for (const e of events) {
    if (e.state === "open") first = undefined;
    else if (e.state && !first) first = e;
  }
  return {
    events,
    first,
    state: first?.state || "open",
    lead: first?.lead === "joint" ? "ai" as const : first?.lead || "open",
    latest: events.at(-1),
  };
}
export function stats(ps: Problem[], d: string) {
  const counts = { all: ps.length, ai: 0, human: 0, open: 0 };
  for (const p of ps) counts[at(p, d).lead]++;
  return counts;
}
export const percent = (n: number, d: number) =>
  d ? Number(((100 * n) / d).toFixed(1)) + "%" : "—";
export const modes: Record<string, string> = {
  open: "开放",
  solved: "已证明",
  refuted: "已证伪",
  ai: "AI 首解",
  human: "人类首解",
};
export function match(p: Problem, q: string) {
  const stack = norm(
    [
      p.zh,
      p.en,
      p.id,
      ...p.aliases,
      p.field,
      p.sub,
      ...p.tags,
      p.proposer,
    ].join(" "),
  );
  return q
    .trim()
    .split(/\s+/)
    .every((t) => stack.includes(norm(t)));
}
export function earnActivity(rows: { p: Problem; e: EventRow }[]) {
  const seen = new Map<string, Set<string>>();
  for (const { p, e } of rows) {
    if (
      e.substantive === false ||
      (/公告|提出|转载|勘误|撤回|声明|宣布/.test(e.kind) &&
        !e.state?.match(/refuted|solved/))
    )
      continue;
    if (!seen.has(p.field)) seen.set(p.field, new Set());
    seen.get(p.field)!.add(p.id);
  }
  return [...seen]
    .map(([field, s]) => ({ field, n: s.size }))
    .sort((a, b) => b.n - a.n || a.field.localeCompare(b.field, "zh"));
}
