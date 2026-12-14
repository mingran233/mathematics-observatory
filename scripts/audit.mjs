import fs from 'node:fs';
import {pilotAudit} from './pilot-audit.mjs';
import {compile} from './import.mjs';
import {stats,at} from '../src/core.ts';
const db=compile(),date=db.cutoff.slice(0,10),totals=stats(db.problems,date);
const catalog=JSON.parse(fs.readFileSync('data/catalog.json','utf8')),m=catalog.manuscripts,launch=m.filter(x=>x.initial);
const sections=db.taxonomy.map(f=>{const ps=db.problems.filter(p=>p.field===f.field);return [f.field,new Set(ps.map(p=>p.sub)).size,f.subs.length,...Object.values(stats(ps,date))]});
const gaps=db.coverage.filter(r=>!db.problems.some(p=>r.sub===p.sub&&r.field===p.field));
const active=m.filter(x=>!['已撤回','后续论文已涵盖'].includes(x.status));
const md=[
 '# 数学监控 · 快照核对','', '截点为 '+db.cutoff+'。本页由 npm run audit 根据实际记录重建。','',
 '## 独立问题与首解','',
 '本站收录 '+totals.all+' 个独立问题，含 '+db.problems.flatMap(p=>p.events).length+' 条单题事件。已证伪 '+db.problems.filter(p=>at(p,date).state==='refuted').length+' 题，反例计入相应的首解归属。','',
 '| 主领域 | 有题方向 | 导航方向 | 问题 | AI 首解 | 人类首解 | 开放 |','|---|---:|---:|---:|---:|---:|---:|',
 ...sections.map(r=>'| '+r.join(' | ')+' |'),'','## OpenAI 手稿核对','',
 '首发提交为 '+catalog.initialCommit+'，截点提交为 '+catalog.commit+'。每篇有永久手稿 ID、原题、作者的目标概述、版本出处和成果组。','',
 '| 公开日期 | 在册手稿 | 成果组 | 提交 |','|---|---:|---:|---|',...catalog.releases.map(r=>'| '+[r.date,r.count,r.families,r.commit.slice(0,12)].join(' | ')+' |'),'',
 '首发 '+launch.length+' 篇全部映射原始成果组与原稿目标；其中 '+launch.filter(x=>x.problemIds.length).length+' 篇另有与本站独立问题页的对应。历史合计 '+m.length+' 个手稿 ID，截点在册 '+active.length+' 篇。','',
 '手稿各版可追溯至 TeX 原文行。累计 '+Object.keys(catalog.targets).length+' 条规范化定理文本、'+Object.values(catalog.targets).reduce((n,t)=>n+t.refs.length,0)+' 处版本引用。辅助命题、陈述和正式验过的证明均分别标示。[数据来源与逐版提取方法](data/catalog-provenance.md)','',
 '资料索引可筛出尚未关联独立问题页的原稿。作者目标记录用于追溯同一手稿，不直接成为热图分母。MathVet 对照已匹配 '+m.flatMap(x=>x.checks||[]).length+' 个检查项。对照界面分别显示主命题、弱化结论、部分结论与辅助命题。','',
 '## 12 月 12 日发布核对','',
 ...db.batches.filter(b=>b.id==='openai-dec12').map(b=>b.summary),'',
 '| 成果组 | 手稿 | 关联问题 |','|---|---|---|',
 ...m.filter(p=>p.date==='2026-12-12').map(p=>'| '+p.family+' | ['+p.title+']('+p.url+') | '+(p.problemIds.map(id=>db.problems.find(q=>q.id===id).zh).join('、')||'仅手稿目录')+' |'),'',
 '## 稀有度','',
 '| 编辑分级 | 影响范围 | 问题数 |','|---|---|---:|',
 ...Object.entries(db.rarity).map(([k,v])=>'| '+[v.name,v.scope,db.problems.filter(p=>p.rarity===k).length].join(' | ')+' |'),'',
 '等级只作本站选题导览。颜色印章记录按公开日期回放的状态及首次解决归属。','',
 '## 细分方向覆盖','',
 '110 个细分方向均有来源记录，其中 '+(110-gaps.length)+' 个方向有主领域问题。各方向的具体论文及问题清单见[覆盖对照](data/coverage.json)。','',
 ...(gaps.length ? ['| 主领域 | 未收录方向 | 已定位资料 | 待核工作 |','|---|---|---|---|',...gaps.map(x=>'| '+[x.field,x.sub,'['+x.source+']('+x.url+')','从该资料核对具名目标、历史首解与截点前进展'].join(' | ')+' |'),''] : []),
 '## 关键回放样例','',
 '| 问题 | 日期 | 状态 / 归属 |','|---|---|---|',
 ...[['hopf-s6','2026-08-23'],['hopf-s6','2026-08-27'],['effective-mordell',date],['mordell',date],['primitive-set',date],['omega','2026-10-06'],['omega','2026-11-24']].map(([id,d])=>{let p=db.problems.find(x=>x.id===id),st=at(p,d);return '| '+[p.zh,d,({open:'开放',solved:'已证明',refuted:'已证伪'})[st.state]+' / '+({ai:'AI',human:'人类',open:'待解决'})[st.lead]].join(' | ')+' |'}),''
].join('\n');
fs.writeFileSync('快照核对.md',md+(db.pilot?pilotAudit(db):""));
console.log(totals,'有题方向',110-gaps.length,'首发映射',launch.length,'其中关联问题页',launch.filter(x=>x.problemIds.length).length);
