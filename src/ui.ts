export const esc = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const icons: Record<string, string> = {
  map: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M11 3v18m0-11h10"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  graph:
    '<path d="m5 17 7-12 7 12ZM5 17h14"/><circle cx="5" cy="17" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="17" r="2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',
  book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  left: '<path d="m14 5-7 7 7 7"/>',
  right: '<path d="m10 5 7 7-7 7"/>',
  expand: '<path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/>',
  pin: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
};
export const icon = (name: string) =>
  '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' +
  (icons[name] || "") +
  "</svg>";
export const link = (url: unknown, label: unknown) =>
  /^https?:\/\//.test(String(url))
    ? '<a class="source" target="_blank" rel="noopener noreferrer" href="' +
      esc(url) +
      '">' +
      esc(label) +
      " ↗</a>"
    : "";
export function readRoute() {
  const [path, query = ""] = location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  if (params.get("lead") === "joint") params.set("lead", "ai");
  return {
    parts: (path || "/").split("/").filter(Boolean).map(decodeURIComponent),
    params,
  };
}
export function href(
  path: string[],
  changes: Record<string, string | null> = {},
) {
  const { params } = readRoute();
  for (const [k, v] of Object.entries(changes)) {
    if (v) params.set(k, v);
    else params.delete(k);
  }
  return (
    "#/" +
    path.map(encodeURIComponent).join("/") +
    (params.size ? "?" + params : "")
  );
}
export const a = (
  p: string[],
  label: string,
  cl = "",
  changes: Record<string, string | null> = {},
) =>
  '<a href="' +
  esc(href(p, changes)) +
  '" class="' +
  cl +
  '">' +
  label +
  "</a>";
const loads = new Map<string, Promise<any>>();
export function loadScript(name: string) {
  if (!loads.has(name))
    loads.set(
      name,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "./assets/" + name + ".js";
        script.onload = resolve;
        script.onerror = () => {
          loads.delete(name);
          reject(Error("载入失败：" + name));
        };
        document.head.append(script);
      }),
    );
  return loads.get(name);
}
