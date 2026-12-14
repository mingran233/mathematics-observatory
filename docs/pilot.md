# 研究进展与选题覆盖 · 只读试点验收

基于 [c2be071](https://github.com/mingran233/mathematics-observatory/tree/c2be071642f091ec32e9da12cb419858f24e8328)，公开截点 2026-12-13 16:52 UTC，本站审阅日 2026-12-14。打开本分支的 `dist/index.html` 即可离线查阅。下列锚点可接在该文件名后。对外论文链接仅在点击时访问。

## 先看两条路径

1. `#/problem/abc-integer` → 研究进展 → 查看手稿与目标 → 分别打开正整数显式界和数域题。对照 [383 的形式化范围](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/lean/docs/383.md) 与 [MIT 核验表](https://math.mit.edu/~drew/abc/)。ClassicalABC 直接匹配整数题。EffectiveABC 的乘子没有比对到指定三层幂塔。SharpHigherABC 通过，高维到数域的专门化依据见原事件。四项例外集的两项比对失败单列。回放 12 月 9 日只能看到当时的归约与更早的界。
2. `#/archive/coverage?view=手稿关联` → 固定首发 → 未关联 601 → Critical strip-crossing mass on the honeycomb lattice。对照[首版 TeX 第 54 行](https://github.com/openai/math/blob/adc7f1241b42e322a6451854ab7e4b4c146bf78a/preprints/Critical-strip-crossing-mass-on-the-honeycomb-lattice-September-26-2026/build/sections/01_introduction.tex#L54)。条带质量估计没有给出方格曲线分布收敛，故本轮仅目录。回问题清单仍为 301 题。另见 `#/archive/catalog/oai-888d2655525a7ec6`，Arithmetic tensor geometry 是 12 月 12 日新增稿，显示关联情况待审，不混入首发样本。

## 日期、计数与审阅范围

| 入口 | 分子与分母或比较方式 | 基线结果 |
|---|---|---|
| 问题清单 | 按问题 ID 去重，注释事件另计。近期为含当日的 90 个自然日。集合默认并集，可切交集，其余条件相交 | 经典 4、前沿 4、AI 5，去重 9，三者交集为有外力爆破题 |
| 问题覆盖 | 有主归属题的方向 / 导航方向。交叉标签单列 | 15 领域，110/110，待映射 0。只能说明有样本 |
| 手稿关联 | 至少关联一题的手稿 ID / 批次手稿 ID。按当前关联回看，历史收录日期未知 | 固定首发 121/722，当日在册 142/748，历史全部 146/752 |
| 审阅进度 | 全部目标有最终处置 / 冻结手稿。按本站审阅日计算 | 1/30，另 29 篇待核验。分类有据 9/12 |
| 独立清单 | 有对应题的目标 / 拆题表目标 | 5/10，另 5 项只作候选 |

[试点题及冻结成员](../data/pilot-cohort.json)与[逐目标选样理由、原文、拆题表](../快照核对.md)可逐行复核。30 篇取自基线 601 篇未关联首发稿。按基线目录顺序取与已关联稿同成果组的前 10 篇，人工择取 10 篇可能涉及只有一道主归属题的方向（只作选样线索），剩下 581 篇按手稿 ID 升序，在十个等长区间取中点下取整，序号从 0 起。有限格和 k-median 两篇分别拆两行，共 32 行。复核 5 篇首版原文用时 1.78 秒，其余 25 篇 8.47 秒，均为五路并发的文本匹配时间，不能估算专家审阅工时。缺少形式化范围、等价依据或独立性判断的线索保留待核验。未抽的 571 篇原因未知。

独立清单按 [Clay](https://www.claymath.org/millennium-problems/) 五个主目标和 [Enami、Matsumoto、Yashima v4 引言综述](https://arxiv.org/pdf/2506.10471v4) 五个目标分开抽样。后者含固定嵌入版本，原文已有反例，候选表示待决定是否收录。按 301 题的名称和陈述检索平面图、外平面、诱导森林、支配集与三角剖分，复查四色、Barnette、平面度量嵌入、富勒烯哈密顿性、Wegner 平方图着色，未找到五个候选的同题记录。尚需独立复核，不能外推缺口比例。

## 工程复算

Windows 在仓库根运行。联网命令单列，网站自身无需服务器。

```powershell
npm.cmd ci
npm.cmd run check:upstream
python scripts/verify-pilot.py
node scripts/check-monitor.mjs audit
node scripts/check-pilot.mjs
```

- 基线 6 项测试及原浏览器脚本通过。试点 14 项测试，含构造的独立证明撤回、特例形式化、冲突、异条件界与环路。真实回放例为 BSD 首稿 10 月 6 日、引用修订 7 日，Weil 类稿 6 日公开、7 日撤回，RH 11 月 21 日只更新核验。
- 快照审计比较开关试点的完整问题输入，以及 218 个公开变化截点的逐题状态、首解和各领域计数。全站 301 题、453 条事件、34 题已证伪，AI 121、人类 79、开放 101，差异 0。首解规则、日常快照源和自动化均未修改。
- 首发 32 个 TeX 目标逐个读取固定提交，去除标签、注释和空白后匹配。此检查不能证明数学正确性。试点没有重跑 Lean，也没有全量核验论文。
- Edge 离线 1440×1000 与 375×812 检查两路径、返回、日期、零分母、方向、键盘和表格。脚本输出 `.qa/{integer,abc,launch,directory,reviews,bounds,sets}-{1440,375}.png`，不随站点发布。
- 详情沿用原时间线，进展仅概括已注释证据。公开日先过滤，再按证据链替代，撤回触发人工复核。数值仅对同口径纪录排序，相同精度并列。传统文献保留原年末日期精度。经典与 AI 集合允许重叠。显式 abc、数域 abc、Dedekind ζ 三题未定集合，等待逐题补齐归类依据。

## 增量与回退

`pilot-events.json` 固定既有事件与题、原来源和日期的对应。重名同日数据须显式消歧。进展与审阅源见 `data/pilot-progress.json` 和 `data/pilot-reviews.json`，新文件用 `data/pilot-update-YYYY-MM-DD.json`。相同目标的修订、替代和撤回用 priorId 指向旧 evidenceId，独立证明使用不同 chain。同一事件可有多个证据。冻结清单受摘要校验，换批须另建清单并独立验收。试点只导出允许字段。正式关联及新题仍走原有流程。数快只收有出处的新记录，数更复查候选和版本，数审核对覆盖与争议。此次不改定时任务或技能。

若历史泄露、误归属、分母异常或离线失败，暂停发布。在最新数据上执行以下临时关闭，保留审阅源。恢复时清除变量后重新构建并验收。

```powershell
$env:MATH_PILOT = "off"
npm.cmd run audit
npm.cmd run build
Remove-Item Env:MATH_PILOT
```

未合并可直接关闭 PR。合并后如需永久回退，在新分支定向撤销功能提交，保留试点源记录以供审阅，并用最新主分支数据重新导入、审计、构建、运行原测试，避免覆盖后来的日常更新。
