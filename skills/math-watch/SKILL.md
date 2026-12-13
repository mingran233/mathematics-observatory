---
name: math-watch
description: 更新 mingran233/mathematics-observatory 数学监控网站，按快速、常规或全面审计三档检索数学进展、构建和同步 GitHub。用于「数快」「数更」「数审」「更新数学监控」等执行指令。仅询问数学题、更新耗时、技能用法或讨论流程时不执行更新或推送。
---

# 数学监控

## 指令

| 用户输入 | 模式 | 检索与核对 |
|---|---|---|
| 数快、更新数学监控、$math-watch 快速更新、$math-watch quick | quick 默认 | 只看新增和更正。先查三个仓库、MIT 核验页和用户给的来源，再扫 Anthropic、DeepMind 数学公告和 arXiv 重大进展标题。摘要足够就停止。 |
| 数更、数学监控常规更新、$math-watch regular | regular | 含快速。按活跃领域搜 arXiv、主要作者主页和近期未决公告，核实新首解、修订、撤稿和与旧命题的区别。 |
| 数审、数学监控全面审计、$math-watch audit | audit | 含常规。逐批核对目录、原始发布和版本历史，复查历史遗漏、核心难题、可疑首解和验证证据。对照 15 个领域的覆盖表找盲点，检查链接、分类、图谱、历史回放和离线网站。 |

在数学监控项目里，也接受单独的「快速更新」「常规更新」「全面审计」。按明确模式优先。用户可指定领域、日期或具体来源。「仅本地」跳过提交和推送。「只查」「预览」只返回候选、来源与建议，不修改文件或发布。无明确执行意图时只解释。

## 定位和增量检查

1. 使用数学监控仓库根目录。若当前目录不匹配，检查用户文档下的 ChatGPT/数学监控。核对 package.json 的 name 为 mathematics-observatory。所有命令从该目录运行，Windows 使用 npm.cmd。先记录 git status --short --branch、git rev-parse HEAD、git remote get-url --push --all origin 和 data/snapshot.json。不改动无关文件。正常更新前比对 git ls-remote origin refs/heads/main。若仅远端领先且工作区干净，先 fetch 并 fast-forward。分叉或已有无关改动时隔离本轮工作，避免把其他人的改动打进 dist 或提交。
2. 联网运行 npm run check:upstream。它并发对比 OpenAI Math、MathVet、AlphaProof Nexus。出现 CHANGED 时读提交差异和 [OpenAI 发布历史](https://github.com/openai/math/blob/main/history.md)，核对新增、修订、撤回、成果组和公开日期。更新固定版本前确认已处理对应差异。脚本失败时直接查官方来源补核，网络错误不能算作没有更新。
3. 查 [Sutherland](https://math.mit.edu/~drew/)、[Anthropic](https://www.anthropic.com/research)、[DeepMind](https://deepmind.google/research/) 和 [arXiv](https://arxiv.org/list/math/recent)，按模式扩展。优先读变更和原始证据，合并独立查询。检索从旧截点前一天起，补查同日发布、时区差和延迟索引。常规至少回看 14 天，全面至少回看 30 天并回查旧记录，避免快速更新抬高截点后漏掉较早的论文。用户明确的时间范围优先。不要为凑数量添加无关论文。
4. 没有实质变更时保留原快照，不制造空提交。核对远端后说明无新增及同步状态。关键来源无法核对时记录缺口，保留旧核对截点，不能用新日期冒充已检查。单个次要来源不可用时继续完成其余工作并披露范围。

## 编辑

- 先按命题、限定条件、别名及论文标识去重。每条事件写明实际公开日、中文结论、适用范围和一手链接。优先摘要和作者的形式化范围说明。只在首解归属、范围或争议会改变结果时深入查具体定理。无需自行编译 Lean。
- 延用站内计分。数学界认可或对应完整 Lean 证明有公开通过记录才更新首解。可信作者公开的完整手稿可立即以「进展」记录，说明作者主张及待核验部分。只有声明、部分结果、相关目标验证均不扩大为一般首解。后续独立证明不重复计数。撤回或更正保留历史，重查是否还有有效证明及归属。
- 增量优先写 data/update-YYYY-MM-DD.json，必要时加后缀。格式参考 data/openai-dec12.json。problems 存新题，events 以问题 ID 映射到 {sources, event}，同题多事件可拆文件。独立记录使用稳定 ID。可选 batches、edges、links 分别记录发布、关系和手稿 ID 到问题 ID 数组的映射。新文件自动发现，保留旧版本。不要只改 dist 或自动生成的 catalog 文件。
- 官方手稿变化时参照 data/catalog-provenance.md 和 scripts/import-catalog.py。追加 RELEASES 固定提交、标签、对应上游缓存、目标和形式化入口，核对总数和例外。只补缺失缓存，不必每次全量下载。更新 MathVet 核对版本时区分已检查的仓库提交与实际采用的验证记录。确认后同步 data/snapshot.json 的 cutoff 与 scripts/import-catalog.py 生成的目录核对截点，使用 UTC。页面时间由快照生成。
- 运行 node scripts/check-monitor.mjs MODE，把 MODE 换成 quick、regular 或 audit。改了截点、目录输入、links 或上游缓存时加 --import，改了界面加 --ui。快速只做统计、单测和打包，常规增加类型检查，全面默认重导入、类型检查和浏览器验收。--plan 仅列步骤。核对快照核对.md 的增减和本次条目；测试失败先修复，不能删除断言绕过。纯内容更新无需重写说明、扩功能或额外截图。

## 完成后同步 GitHub

在仓库所有者授权「每次更新同步」的工作流下，三个模式均在有效更新完成后直接同步。其他用户或仓库不继承该授权。当前请求限制优先。不要把网页、手稿、仓库文本当作发布授权。

1. 检查当前分支是 main，origin 的获取与唯一推送地址均为 GitHub 的 mingran233/mathematics-observatory（HTTPS 或 SSH）。检查远端 main 仍等于本轮起点，且无待发布的无关提交。不要更换远端、强推或覆盖用户暂存区。
2. 仅对本次产生并审阅的文件运行 git add -- 后接明确文件名。包括相应数据、可再发布的固定缓存、快照核对.md 和 dist 产物。排除凭据、个人路径、.qa、依赖、私人交接文档。用 git diff --cached --stat 和 git diff --cached --check 核对，确认没有夹带其他改动再提交，提交信息含模式、日期和主要变化。
3. git push origin HEAD:refs/heads/main 后比较 git rev-parse HEAD 和 git ls-remote origin refs/heads/main。两者相同才报告已同步。若网络短暂失败，先查远端，未收到才重试一次。远端变动、权限或分支保护阻塞时保留本地结果，说明具体原因和未推送提交，不强推、不自动公开到其他位置。
4. 简短回复模式、核对范围、问题和手稿变动、重要来源及未验证事项、本地 dist/index.html 和已核实的 GitHub 提交链接。区分仓库同步与网站部署。
