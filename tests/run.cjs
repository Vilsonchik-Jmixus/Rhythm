'use strict'
// A new scenario file should run automatically with the rest of the app tests.
const path=require('node:path')
const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const files=fs.readdirSync(__dirname)
 .filter(s=>s.endsWith('.cjs')&&!['logic.cjs','run.cjs','webview.cjs'].includes(s))
 .sort()
const root=path.resolve(__dirname,'..')
const suites=['tests/logic.cjs','test.cjs',...files.map(name=>'tests/'+name)]
for(const file of suites){
 console.log('\n'+file)
 const result=spawnSync(process.execPath,[file],{cwd:root,stdio:'inherit',env:{...process.env,ONLY:''}})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status||1)
}
console.log('\nPassed '+suites.length+' suites')
