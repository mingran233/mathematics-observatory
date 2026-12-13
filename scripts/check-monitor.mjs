// Local validation only. Editorial review and publishing are handled by math-watch.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const [mode, ...flags] = process.argv.slice(2);
if (!["quick", "regular", "audit"].includes(mode) ||
    flags.some(f => !["--import", "--ui", "--plan"].includes(f))) {
  console.error("Usage: node scripts/check-monitor.mjs quick|regular|audit [--import] [--ui] [--plan]");
  process.exit(2);
}
const browser = mode === "audit" || flags.includes("--ui");
const steps = [];
if (mode === "audit" || flags.includes("--import")) steps.push(["scripts/reimport.mjs"]);
steps.push(["scripts/audit.mjs"], ["--test", ...readdirSync("tests")
  .filter(f => f.endsWith(".test.mjs")).map(f => "tests/" + f)]);
if (browser || mode === "regular") steps.push(["node_modules/typescript/bin/tsc", "--noEmit"]);
steps.push(["scripts/build.mjs"]);
if (browser) steps.push(["scripts/check-browser.mjs"]);
for (const args of steps) {
  console.log("node", ...args);
  if (flags.includes("--plan")) continue;
  const result = spawnSync(process.execPath, args, {stdio:"inherit"});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
