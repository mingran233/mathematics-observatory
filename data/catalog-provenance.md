# OpenAI 手稿目录的来源与读法

固定截点为 2026-12-19 16:04 UTC。每篇手稿保留它最先公开的日期。目录路径中的九月、十月日期可能是写作或修订日期，不会被用来提前回放。

## 版本与授权

- 首发和截点分别使用 OpenAI 仓库的两个不可变提交。中间保留公开修订节点，撤回记录指向首发版本和撤回说明。原作者为 OpenAI，生成者为其内部模型。原仓库的目录、标题、摘要、论文 TeX 和形式化材料由 Apache-2.0 覆盖。本站从目录中提取摘要、清理排版标记、关联版本并另写中文说明。[首发目录](https://github.com/openai/math/blob/adc7f1241b42e322a6451854ab7e4b4c146bf78a/CONTENTS.md) · [截点版本](https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/CONTENTS.md) · [许可证](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/LICENSE)
- MathVet 固定到提交 bfe0260b9fd25fc053ad21f67cd7839ffcfeb682。使用逐篇定理位置表和逐个 Comparator 检查表。其数据说明逐项列明作者摘要、论文 TeX 段落及其衍生标记的 Apache-2.0 授权。保留许可证和原数据的压缩副本。检查状态是特定目标上的核对，成果组的结论不能自动分配给组内每一条定理。[提取方法和授权](https://github.com/mathvet/mathvet/blob/bfe0260b9fd25fc053ad21f67cd7839ffcfeb682/dataset/README.md) · [逐篇定理](https://github.com/mathvet/mathvet/blob/bfe0260b9fd25fc053ad21f67cd7839ffcfeb682/dataset/paper_main_theorems.json) · [检查记录](https://github.com/mathvet/mathvet/blob/bfe0260b9fd25fc053ad21f67cd7839ffcfeb682/reviews/openai-math/challenge-status.json)
- 评估了 VibeMath 的来源适配器及静态发布方式。其适配器面向 VibeMathed 数据接口，无法重建 OpenAI 首发与撤回版本之间的逐稿关联。本工程直接导入一手来源。VibeMath 代码为 MIT，自编数据为 CC BY 4.0，VibeMathed 导入数据另需署名。本站没有复制该站的结构化数据。[适配器](https://github.com/cyanseek/VibeMath/tree/b97b11de6be385c3c7b10aeca8863bf244b96611/adapters) · [数据授权](https://github.com/cyanseek/VibeMath/blob/b97b11de6be385c3c7b10aeca8863bf244b96611/DATA_LICENSE.md)

## 定理与独立问题

1. 源目录的每一版手稿连接其 TeX 中可定位的定理。MathVet 优先选择作者标注的主定理，有些论文只有引言或正文首个定理可自动提取。网站标示这种差异。对 10 月 29 日定理表之外的后续版本和已撤回稿，导入器直接读取对应公开提交里的原始 TeX。每个引用带固定提交、文件和行号。陈述依赖的定义、记号及引用可沿行号回到原稿阅读。
2. 同一成果组内，忽略标号和排版空白后完全相同的定理文字共享记录；改变假设、结论或参数时保留各版本的文字。定理条目数不能充当独立数学问题数。不同写法、强弱版本以及替代证明的数学关系要看具体命题；正式收录的问题通过稳定问题 ID 汇总。
3. 独立问题页另经遴选。原始说明、辅助引理、未经核对的推论、撤回证明均可在手稿目录浏览。某个问题的证明来源、取得进展的版本和形式化范围在问题页记录。源段落与 MathVet 清单的文件及行号吻合时另附该段的对应检查。
4. 10 月 6 日发布页说明公开了多项 Lean 形式化。首发 Comparator README 给出运行命令，清单给出目标声明和实现路径。逐题录入采用已定位的公开通过记录。独立检查表的日期取自其公开提交，不能用私下构建时间倒填。页面按当时已公开的证据展示。[首发公告](https://openai.com/index/sharing-ai-progress-in-mathematics/) · [首发形式化清单](https://github.com/openai/math/blob/adc7f1241b42e322a6451854ab7e4b4c146bf78a/lean/formalization.yaml)

## 12 月 12 日发布核对

[官方日志](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/history.md#december-12-2026)与上一版比较，新增 12 篇，无旧稿撤回或改版。目录名中的 12 月 11 日不作为公开日期。三个组的 43 条 Comparator 链接指向目标陈述。[MathVet 12 月 13 日提交](https://github.com/mathvet/mathvet/commit/91241707b3a5c18a1923db1b61b5392d1ba607f7)只报告上游变化，本轮检查数为零，保留之前的逐项检查数据。

- [Schanuel](https://math.mit.edu/~drew/schanuel/) 的独立记录逐项标明复数版、四指数以及 e 和 π 的代数独立性检查通过。不能推广到 p 进版本或整个成果组。
- [abc](https://math.mit.edu/~drew/abc/) 的 ClassicalABC、EffectiveABC、SharpHigherABC 通过。数域条目以 [SharpHigherABC](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/lean/ComparatorChallenges/SharpHigherABC.lean#L50-L63) 取 n=2、底域 ℚ、扩域次数上界 d 得出。四项例外集有两个比对失败。指定三层幂塔常数的旧条目保留原状态。
- [扩展黎曼猜想](https://math.mit.edu/~drew/erh/) 的检查含所有数域。经典 RH 和狄利克雷版沿用已有的首解日期。检查结果针对形式化命题，论文含义仍需逐项核对。

## 12 月 14 日至 16 日补核

[第 385 组](https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/lean/docs/385.md)新增四篇手稿。[比尔猜想与费马大定理](https://math.mit.edu/~drew/beal/)的检查均通过。12 月 15 日 [四项 abc 例外集](https://math.mit.edu/~drew/abc/)已通过复核。MathVet 的新提交 46f665fc0 仅报告版本变动。

[Alpöge 团队](https://github.com/AndrewVSutherland/alpoge-anon-claude)于 12 日公开原始证明。本站采用 [16 日可读版完整核验记录](https://math.mit.edu/~drew/alpoge-anon-claude/)的日期为保守记账日。41 项声明关联到本站 23 道既有问题。其中 4 道另有通过核验的证明，同日记录不用于判断团队间的优先权。独立验证针对形式化陈述。

## 重建

运行 `python scripts/import-catalog.py` 从 `data/upstream/` 的固定输入离线重建目录。运行 `python scripts/import-catalog.py --fetch` 可从固定提交重取上游元数据。输出会校验每版的手稿数、成果组数、独立手稿编号以及逐版定理陈述的覆盖。
