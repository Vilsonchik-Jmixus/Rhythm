'use strict'
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function check(browser,width,animate){
 const {page,errors,click,field,submit,snap,active}=await createApp(browser,{width,height:width===320?632:792,animate})
 const run=f=>page.evaluate(f)
 try{
  await click('wizardNext');await click('subject:music')
  await field('minutes',10);await field('time','15:00');await submit('planPrefs')
  await click('acceptDay')
  const before=await active()
  await click('pet')
  assert.match(await page.innerText('#greeting'),/15:00/)
  assert.equal(await page.locator('.reef-glints').count(),animate?1:0)
  assert.equal(await page.locator('.home-pet .pose-joy').count(),1)
  await page.waitForTimeout(330)
  await snap('reaction-'+width)
  await click('pet')
  assert.match(await page.innerText('#greeting'),/изучить/)
  await run(()=>{p.still=true;reactionUntil=0;render()})
  await click('pet')
  assert.equal(await page.locator('.reef-glints').count(),0)
  assert.equal(await run(()=>getComputedStyle(document.querySelector('.current-reef')).animationName),'none')
  await run(()=>{p.still=false;extraTime+=14*3600000;render()})
  await click('pet')
  assert.match(await page.innerText('#greeting'),/Отдыхай/)
  assert.equal(await page.locator('.home-pet .pose-sleep').count(),1)
  await run(()=>{p.hideReef=true;render()})
  assert.equal(await page.locator('.current-reef').count(),0)
  assert.equal(await page.locator('#greeting').count(),1)
  assert.deepEqual((await active()).tasks,before.tasks)
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390]){await check(b,width,width!==320);console.log('PASS reef reaction',width)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
