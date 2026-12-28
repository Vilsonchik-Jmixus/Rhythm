'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function verify(browser,width){
 const {page,errors,click,snap,active}=await createApp(browser,{width,height:width===320?568:798})
 const run=fn=>page.evaluate(fn)
 try{
  await click('later')
  await run(()=>{
   window.testExact=false;window.opened=0
   Ritm.preciseAccess=()=>testExact;Ritm.askForPrecision=()=>opened++
   Ritm.nextSignal=()=>wallStamp(today(),'11:15')
   p.tasks.push({kind:'other',title:'Прогулка',id:'local001',time:'11:15',day:today(),remind:true,state:'todo',mins:10})
   p.focus={id:'eng',date:today(),start:Date.now(),end:Date.now()+600000,duration:10}
   save()
  })
  await click('alerts')
  assert.match(await page.innerText('#deliveryLink'),/Сегодня в 11:15/)
  await click('deliveryPanel')
  assert.equal(await run(()=>opened),0)
  assert.equal(await run(()=>timerList.some(t=>t.precise)),false)
  await snap('precision-'+width+'-ask')
  assert.ok(await run(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1))
  await click('enablePrecision')
  assert.equal(await run(()=>opened),1)
  assert.match(await page.innerText('#deliveryDetails'),/Нет доступа/)
  assert.equal((await active()).preciseAlerts,true)
  await run(()=>{testExact=true;window.resumed()})
  assert.match(await page.innerText('#deliveryDetails'),/Точный режим/)
  await snap('precision-'+width+'-on')
  assert.deepEqual(await run(()=>timerList.map(x=>[x.type,x.precise,x.quietStart||''])),[[6,true,''],[15,true,'22:00']])
  assert.equal(await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),true).preciseAlerts??false),false)
  await run(()=>{testExact=false;window.resumed()})
  assert.match(await page.innerText('#deliveryDetails'),/Нет доступа/)
  await click('defaultPrecision')
  assert.equal((await active()).preciseAlerts,false)
  assert.equal(await run(()=>opened),1)
  assert.equal(await run(()=>timerList.some(t=>t.precise)),false)
  await run(()=>{testExact=true;window.resumed()})
  await click('enablePrecision')
  assert.equal(await run(()=>opened),1)
  await run(()=>{window.access=false;window.resumed()})
  assert.ok(await page.isVisible('#deliveryDetails [data-act="permit"]'))
  await click('permit')
  assert.equal(await run(()=>permitCalls),1)
  await click('alerts')
  assert.match(await page.innerText('#deliveryLink'),/Уведомления выключены/)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390]){await verify(b,width);console.log('PASS delivery preferences',width)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
