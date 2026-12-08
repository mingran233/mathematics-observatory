import fs from "node:fs";
import { build } from "esbuild";
import { compile } from "./import.mjs";
import { notices } from "./notices.mjs";
const db = compile();
fs.copyFileSync("LICENSE", "dist/LICENSE");
fs.copyFileSync("src/index.html", "dist/index.html");
fs.copyFileSync("src/site.css", "dist/assets/site.css");
fs.copyFileSync("src/feather.svg", "dist/assets/feather.svg");
fs.mkdirSync("dist/assets/fonts", { recursive: true });
for (const f of fs.readdirSync("node_modules/katex/dist/fonts"))
  fs.copyFileSync(
    "node_modules/katex/dist/fonts/" + f,
    "dist/assets/fonts/" + f,
  );
fs.copyFileSync(
  "node_modules/katex/dist/katex.min.css",
  "dist/assets/katex.css",
);
const result = await build({
  entryPoints: ["src/main.ts", "src/graph.ts"],
  bundle: true,
  outdir: "dist/assets",
  format: "iife",
  target: "es2022",
  minify: true,
  metafile: true,
  legalComments: "eof",
});
notices(result.metafile);
console.log("静态网站 dist/index.html · " + db.problems.length + " 个独立问题");
