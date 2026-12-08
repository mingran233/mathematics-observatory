import fs from "node:fs";
const source = fs.readFileSync("数学监控_Codex交接提示词.md", "utf8");
// MSC2020 sections or representative subclasses, in navigation order.
const codes = [
  "03E 03C 03F 03D 03B38 68V",
  "11M 11R 11D 11J 14G 11J81 11F 11Y",
  "20 16 12 13 17 22E 18 19 15 06",
  "14 14E 32 53 53D 52A 52C 51F 51E",
  "54 55 57K 57N 57K10 57R",
  "28 32 42 46 47 28A75 41 31",
  "34 35 37 37K 39 49 35R30",
  "05C 05D 11B 05D40 05A 05B 05D10",
  "60 60H 60B20 60K35 62 62H 62C",
  "68Q 68Q17 68W 68W20 68P 68Q45 94A60 68Q12 68Q32 68W15",
  "65F 65D 65M 65N30 68W30 65G",
  "90C25 90C27 90C15 49 90B 91A",
  "70 81 81T 82 83 76 74 78",
  "94A 94B 94A12 93 94A15",
  "92 92C 91G 91B 86 92E 68T",
];
export const taxonomy = [
  ...source.matchAll(/^\| ([^|]+?) \| (\d+) \| ([^|]+?) \|$/gm),
].map(([, field, count, names], i) => {
  const subs = names
    .split("、")
    .map((name, j) => ({
      name: name.replace("（合并入口）", ""),
      msc: codes[i].split(" ")[j],
    }));
  if (subs.length !== Number(count) || subs.some((s) => !s.msc))
    throw Error(field);
  return { field, subs };
});
if (taxonomy.flatMap((x) => x.subs).length !== 110)
  throw Error("导航数量不一致");
