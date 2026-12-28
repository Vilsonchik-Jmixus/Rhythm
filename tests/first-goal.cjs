'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function chooseFirstGoal(browser,width,height){
 const {page,errors,click,field,submit,snap,active}=await createApp(browser,{width,height,skipTour:false})
 const run=fn=>page.evaluate(fn)
 try{
  assert.deepEqual(await run(()=>planner.areas),[])
  const lower=await run(()=>[...document.querySelectorAll('[data-act=wizardNext],[data-act=ownWords]')].map(b=>Math.ceil(b.getBoundingClientRect().bottom)))
  await snap('welcome-'+width)
  assert.ok(lower.length===2&&lower.every(v=>v<=height),width+' x '+height+' buttons end at '+lower)
  await field('reefName','Лёша')
  await click('area:project')
  assert.deepEqual(await run(()=>[planner.name,planner.priority,planner.areas]),['Лёша','project',['project']])
  await click('wizardNext')
  assert.equal(await page.locator('.topics-grid').count(),0)
  await field('project','Доработать профиль')
  await submit('planPrefs')
  assert.deepEqual(await run(()=>planner.items.map(x=>[x.kind,x.title,x.remind])),[['project','Доработать профиль',true]])
  await click('acceptDay')
  assert.deepEqual((await active()).routine.areas,['project'])
  assert.equal((await active()).name,'Лёша')
  await page.waitForSelector('#tour')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const dims of [[320,568],[360,720],[375,780],[390,792],[412,860]]){await chooseFirstGoal(b,...dims);console.log('PASS first goal',...dims)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
