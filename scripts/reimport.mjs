import {spawnSync} from 'node:child_process';
import {compile} from './import.mjs';
const python=process.env.PYTHON||'python';
const commands=[
 [python,['scripts/import-catalog.py']],
 [python,['scripts/import-scopes.py']],
 [python,['scripts/import-proof-index.py']],
 [process.execPath,['scripts/import-classics.mjs']],
];
for(const [command,args] of commands){
 const run=spawnSync(command,args,{stdio:'inherit',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
 if(run.error)throw run.error;
 if(run.status!==0)process.exit(run.status||1);
}
console.log('已按本地固定来源导入',compile().problems.length,'道独立问题');
