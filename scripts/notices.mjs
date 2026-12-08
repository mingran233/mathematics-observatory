import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
export function notices(meta) {
  const packages = new Set(["katex", "echarts", "three", "3d-force-graph"]);
  for (const file of Object.keys(meta.inputs)) {
    const m = file.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/);
    if (m) packages.add(m[1]);
  }
  const output = [
    "数学监控 · 第三方许可与数据出处",
    "本站原创软件与图标：MIT（见 dist/LICENSE）。本站原创中文概述与数据编排：CC BY 4.0。署名：数学监控项目贡献者。https://creativecommons.org/licenses/by/4.0/",
    "KaTeX 字体：Copyright (c) 2009-2010 Design Science, Inc. 与 2014-2018 Khan Academy。字体文件内保留各字族的署名与 Reserved Font Name，SIL Open Font License 1.1 全文附后。",
    "交互代码在 src/。ECharts 的 treemap 和折线图接入 main.ts，KaTeX 接入 details.ts，3d-force-graph 与 Three.js 接入 graph.ts。上游库按锁文件安装，未修改库源码。",
    "OpenAI 目录标题、作者摘要、成果组与版本元数据来自 openai/math（Apache-2.0）。scripts/import-catalog.py 规范化文件身份，保留原始记录和版本出处。data/catalog-targets.tsv 为本站选录的中文命题和说明。",
    "核验事实来自 mathvet/mathvet（Apache-2.0）。data/upstream/ 包含固定提交的压缩输入与许可证。各题的原文和工程各有其归属。",
    "AlphaProof Nexus 文件和定理编号来自 Google LLC 的公开结果仓库。程序为 Apache-2.0，其他材料为 CC BY 4.0；OEIS 内容由 OEIS Foundation 以 CC BY-SA 4.0 提供。本项目保存文件标识、定理名和出处。Google DeepMind: https://github.com/google-deepmind/alphaproof-nexus-results",
    "VibeMath 评估来源：https://github.com/cyanseek/VibeMath/blob/main/DATA_LICENSE.md 。其代码为 MIT，自编元数据为 CC BY 4.0，VibeMathed 数据另需署名。本站采用固定发布提交和一手数学来源构建快照。",
    "作者声明包只索引文件名、定理标识、文件摘要值及公开占位信息。经典资料保存中文概述和链接。MSC2020 代码由 MSC 编委会制定。网站羽毛笔图稿为本项目绘制。",
  ];
  for (const pkg of [...packages].sort()) {
    const dir = path.join("node_modules", pkg),
      packageJson = JSON.parse(
        fs.readFileSync(path.join(dir, "package.json"), "utf8"),
      );
    output.push(
      "\n" +
        pkg +
        " " +
        packageJson.version +
        " · " +
        JSON.stringify(packageJson.license),
    );
    const files = fs
      .readdirSync(dir)
      .filter(
        (n) =>
          /^(license|licence|notice|copying)(\..*)?$/i.test(n) &&
          fs.statSync(path.join(dir, n)).isFile(),
      );
    if (fs.existsSync(path.join(dir, "licenses")))
      files.push(
        ...fs
          .readdirSync(path.join(dir, "licenses"))
          .filter((n) => /\.txt$|license/i.test(n))
          .map((n) => path.join("licenses", n)),
      );
    for (const file of files)
      output.push(fs.readFileSync(path.join(dir, file), "utf8"));
  }
  for (const name of ["LICENSE", "mathvet-LICENSE"])
    output.push(
      name +
        "\n" +
        gunzipSync(fs.readFileSync("data/upstream/" + name + ".gz")).toString(),
    );
  if (fs.existsSync("data/upstream/KaTeX-fonts-OFL.txt"))
    output.push(fs.readFileSync("data/upstream/KaTeX-fonts-OFL.txt", "utf8"));
  fs.writeFileSync("dist/assets/NOTICE.txt", output.join("\n\n"));
}
