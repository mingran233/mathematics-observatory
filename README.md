# 数学监控

哪些数学难题已经被 AI 或人类解决？哪些突破只在特定条件下成立？从 15 个领域的热图出发，可以追到每道题的精确命题、公开时间和证明来源。

![领域大盘：293 道独立问题的首解统计、领域热图和按日期排列的最新突破](docs/images/dashboard.png)

**问题星图** · 每颗星代表一道题。按领域聚团，按首解归属着色，点击连线可查看数学关系及其依据。

![深色星图中的数论、拓扑、分析等领域，以及有数学依据的跨领域连线](docs/images/star-map.png)

<details>
<summary>查看单题档案例图 · 哈德维格图子式猜想</summary>

![哈德维格图子式猜想档案，有开放印章、精确命题、色数界的最新进展和论文出处](docs/images/problem.png)

</details>

## 离线打开

研究进展和选题覆盖的[只读试点验收说明](docs/pilot.md)包含两条示范路径、抽样依据、复算命令和关闭方式。

直接用浏览器打开 **[dist/index.html](dist/index.html)**。整个 `dist` 目录可以复制到另一台电脑，也可以原样放到静态服务器。问题、公式、图表、三维代码和数学字体均在本地。浏览原始论文链接时才需要联网。

最新截点、问题数和手稿版本见[快照核对](快照核对.md)。查询全部问题、按主领域核算 AI 首解比例、展开一条批次记录或拖动历史时间尺，使用的都是同一份快照。

## 数学监控快捷指令

安装 [math-watch 技能](skills/math-watch/SKILL.md) 后，在 Codex 中输入「数快」「数更」「数审」分别运行快速更新、常规更新、全面审计。默认「更新数学监控」使用快速模式。加「仅本地」可跳过发布。首次使用可将 `skills/math-watch` 文件夹复制到 `~/.codex/skills/` 并重新打开会话。发布目标仅限项目所有者授权的原仓库。

`npm run monitor:check -- quick`、`regular`、`audit` 只运行相应的本地检查和构建。加 `--plan` 查看步骤，`--import` 重建缓存索引，`--ui` 测试界面。联网检索、内容编辑和推送由技能执行。

## 更新前先核对来源

运行 `npm run check:upstream` 联网比较 OpenAI Math、MathVet 和 AlphaProof Nexus 的最新提交。任何仓库有新提交或查询失败时，命令返回非零状态。逐项检查差异、发布日志、撤回和修订，再查 [Sutherland 的独立核验记录](https://math.mit.edu/~drew/) 和已收录作者的后续公告。确认命题范围和首次可核验证据后再同步全站与手稿核对截点。导入、构建和单元测试均使用本地数据，不能代替联网核对。

## 从源码运行

使用 Node.js 24 和 Python 3.9 或以上版本。当前项目的浏览器验收使用 Microsoft Edge。

~~~sh
npm ci
npm run import
npm run typecheck
npm test
npm run build
npm run preview
~~~

浏览器访问 `http://127.0.0.1:4173`。Windows PowerShell 如限制 npm 脚本，可使用 `npm.cmd`。`npm ci` 用锁文件取得依赖，后续导入和构建可断网运行。直接使用已经打包的 `dist` 无须安装依赖。

~~~sh
npm run audit
npm run test:browser
~~~

审计命令生成 [快照核对](快照核对.md)，含各领域的分子、分母、未覆盖细分方向及手稿版本对账。浏览器脚本直接访问生产文件，检查搜索、日期、热图与分数、公式、目录、模型筛选、移动宽度和 WebGL 回退，同时检查页面有无外部网络请求。截图保存在 `.qa`。可用 `BROWSER_CHANNEL` 选择本机已安装、Playwright 支持的其他 Chromium 通道。

## 使用入口

- 首页的领域名进入子领域。百分比及其分数打开样本清单。数字概览可按首解归属筛选。
- 时间线可选开始日期、结束日期、领域和发布批次。“全部事件”还包含后续验证和修订。右栏活跃度默认按近 30 天的不同问题计数。
- 搜索支持名称、简称和中英文混输。问题、手稿和日期可通过地址栏链接直接回访。图谱中的模型、家族、人物和节点筛选也保存在链接里。
- “资料索引”含千禧年七题、希尔伯特 23 问、手稿目录、集中发布、人物及分领域覆盖表。手稿可以按撤回、修订、是否关联独立问题筛选。

## 计数与证据

详情右上角的英文印章按所选日期显示。灰色 OPEN 表示开放。PROVEN 表示已证明，REFUTED 表示已证伪；两种结果的状态标签同色。印章用绿色表示 AI 首解，红色表示人类首解。人机合作首解计入 AI 类，详情记录具体分工。

每道题都有本站编辑稀有度。金、银、铜、铁分别表示跨领域地标、领域核心问题、专题核心问题和限定目标。等级基于问题的影响范围与命题的一般性，可在问题清单筛选。分级表在 `data/rarity.json`，全站数量随快照审计重建。

三维关系图用朝向屏幕的平面星形表示问题，远处的细小底星只作背景。灰星表示开放，浅金五角星表示人类首解，四芒星按 GPT / OpenAI、Claude / Anthropic、Google DeepMind 三个家族着色；跨家族成果的圆环使用另一家族的颜色。转动相机会改变投影位置，文字和星形始终正对读者。

数学命题、手稿、成果组、发布批次各用独立标识。按主领域统计矩形面积，交叉标签用于检索。AI 首个完整证明和首个反例都计入 AI 首解，其中包括人机合作首解。人类首解后的 AI 新证、形式化、重复发表只增加事件。尚无可用证明的作者公告保留为开放状态。完整 Lean 证明采用已公开的对应验证记录。

精确到年的历史记录在该年结束时进入按日回放，精确到月的记录按月末处理。首解日期以该状态的公开证据为界。若另有研究完成日期，详情另行标注。纸面首发、机器验证与后来修订可以位于不同日期。数学家的年份与外界能看到它的日期分别记录。

当前统计是本站选录样本。722 篇首发手稿逐篇保有原始成果组、原题、作者目标概述与版本出处。一篇手稿可以支持多个问题，系列论文也可以指向同一问题。未完成独立选题及首解溯源的手稿保留在资料索引，可从原文和已有的定理检查入口继续查阅。

## 数据与复现

| 内容 | 项目位置 |
|---|---|
| 固定截点、MSC 导航与 110 项方向调查 | `data/snapshot.json`、`data/taxonomy.json`、`data/coverage.json` |
| 经典、现代命题与有来源的关系 | `data/classics.json`、`data/frontier.json`、`data/seed.json`、`data/supplement.json`、`data/survey.json` |
| 首发与后续手稿、修订、撤回、替代 | `data/catalog.json`、`scripts/import-catalog.py` |
| 逐版定理原文、源码行号、检查匹配与去重依据 | [手稿来源与读法](data/catalog-provenance.md) |
| 新增的学科问题与开放名题 | `data/expansion-a.json`、`data/expansion-b.json`、`data/open-*.json` |
| 精选 Comparator 命题与首次公开通过记录 | `data/catalog-targets.tsv`、`data/catalog-problems.json`、`data/upstream/mathvet-pass-dates.json.gz` |
| 成果组的 Lean 入口 | `data/catalog-scopes.json`、`scripts/import-scopes.py` |
| Nexus 的公开证明文件、Alpöge 声明包清单 | `data/nexus-files.json`、`data/december-statements.json` |
| 公开版本的缓存输入和原许可证 | `data/upstream/` |
| 日期语义、归属、计数和活跃度 | `src/core.ts` |
| 网页、二维图表、三维图及公式 | `src/main.ts`、`src/graph.ts`、`src/details.ts` |

首发提交为 `adc7f1241b42e322a6451854ab7e4b4c146bf78a`，截止提交为 `0a7d702ba75db81ba09de7600adeefcd637588c1`。默认导入读取固定缓存。需要重新下载同一批输入时可运行下列命令。

~~~sh
python scripts/import-catalog.py --fetch
python scripts/import-scopes.py --fetch
python scripts/import-proof-index.py --fetch
~~~

12 月 7 日的原始声明包使用 SHA-256 固定。取得作者的 `statements_only.tar.gz` 后，可运行 `python scripts/import-statements.py <文件路径>` 核对全部 41 个目标。项目只再发布文件名、定理标识、摘要值和占位核对结果。

## 软件和资料许可

本项目原创源码、构建脚本、测试与羽毛笔图标按 [MIT 许可证](LICENSE) 发布。本站原创的中文题解概述、选题说明与数据编排采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)，署名可写「数学监控项目贡献者」，请链接本仓库并标明修改。

上游论文原文、定理摘录、字体和打包的第三方库各自沿用原许可证。OpenAI 与 MathVet 的上游资料及修改说明见[手稿目录来源](data/catalog-provenance.md)。KaTeX 字体保留原作者署名与保留字体名，适用 [SIL OFL 1.1](data/upstream/KaTeX-fonts-OFL.txt)。

| 实际采用的组件 | 版本 | 许可 | 接入位置 |
|---|---|---|---|
| Apache ECharts | 5.6.0 | Apache-2.0 | 领域 treemap、矩阵乘法指数阶梯图 |
| 3d-force-graph | 1.79.0 | MIT | 三维相机、拾取、交互 |
| Three.js | 0.180.0 | MIT | 节点形状、文字、模型配色 |
| KaTeX | 0.16.22 | MIT | 命题公式及离线字体 |
| esbuild | 0.25.12 | MIT | TypeScript 静态构建 |

上游代码保持原版，项目的接入逻辑位于 `src` 与 `scripts`。开源组件、许可证全文及数据归属随网站打包。[第三方许可](dist/assets/NOTICE.txt)

VibeMath 的代码为 MIT，其自编数据为 CC BY 4.0，VibeMathed 导入内容另有署名要求。经评估，本项目直接使用 OpenAI 的提交历史、MathVet 检查表与作者的数学来源，以便按公开日期重放。OpenAI 目录的英文说明沿用作者表述。其他学术资料采用中文概述和原文链接。[VibeMath 数据说明](https://github.com/cyanseek/VibeMath/blob/main/DATA_LICENSE.md) · [OpenAI 原始目录](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/CONTENTS.md) · [MathVet](https://github.com/mathvet/mathvet)
