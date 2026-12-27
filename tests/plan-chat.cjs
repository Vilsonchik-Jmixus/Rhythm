'use strict'
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')
const accounts={items:[{id:'sample',name:'test',type:'openai',host:'api.openai.com'}],chat:'sample',voice:'sample'}
async function planTests(browser,width){
 const {page,errors,click,send,submit,snap,active}=await createApp(browser,{width,height:width===320?635:812,accounts})
 const run=f=>page.evaluate(f),chat=()=>run(()=>go('chat'))
 try{
  await click('later');await chat()
  const msg='Риф, спал шесть часов, сил мало. Хочу сегодня позаниматься английским. Есть 30 минут в семь вечера.'
  await page.fill('#draft',msg)
  assert.match(await page.innerText('#route'),/телефоне/)
  await click('send')
  assert.deepEqual(await run(()=>[planner?.step,planner?.energy,planner?.sleep,planner?.minutes,planner?.items[0]?.subject,planner?.items[0]?.time,planner?.items[0]?.mins]),[2,0,6,30,'eng','19:00',10])
  assert.equal((await active()).tasks.length,0)
  assert.equal(await run(()=>sleepOf(getDay(today()))??null),null)
  assert.equal(await page.locator('[name=recordSleep]').isChecked(),false)
  assert.equal(await run(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
  await snap('plan-chat-'+width+'-sleep')
  await click('later')
  assert.equal(await page.inputValue('#draft'),msg)
  await click('send')
  await page.locator('[name=recordSleep]').check()
  await click('wizardBack')
  await submit('planPrefs')
  assert.equal(await page.locator('[name=recordSleep]').isChecked(),true)
  await click('acceptDay')
  assert.deepEqual(await run(()=>[sleepOf(day()),draft,day().sleepTime,p.messages.length,p.tasks.length]),[6,'','09:10',0,1])
  await chat()
  await send('Риф, составь план на сегодня. Спал пять часов. На прогулку есть 10 минут в обед.')
  assert.deepEqual(await run(()=>[planner.items[0].kind,planner.items[0].route,planner.items[0].mins,planner.sleep]),['health','walk',10,5])
  assert.equal(await page.locator('[name=recordSleep]').count(),0)
  await click('acceptDay')
  assert.deepEqual(await run(()=>[sleepOf(day()),p.tasks.length]),[6,2])
  await chat()
  await send('Завтра хочу шахматы. После обеда свободен с 13:15 до 13:25. В семь вечера есть ещё 15 минут на форму входа. Напомни только про урок.')
  assert.deepEqual(await run(()=>[planner.day,planner.minutes,...planner.items.map(x=>[x.kind,x.time,x.mins,x.remind])]),
   ['2026-04-15',25,['duo','13:15',10,true],['project','19:00',15,false]])
  await snap('plan-chat-'+width+'-draft')
  await click('acceptDay')
  assert.deepEqual(await run(()=>[p.tasks.length,duolingoOpened,sent.length,draft]),[4,0,0,''])
  await chat()
  assert.equal(await run(()=>[
   'Что у меня в плане на сегодня?', 'Составь план питания на завтра', 'Спал шесть часов', 'Сколько минут нужно заниматься шахматами?',
   'Напомни шахматы завтра в 19:00', 'Хочу покурить', 'Хочу сегодня покурить', 'Заметка. Хочу сегодня шахматы',
   'Сегодня хочу шахматы и завтра тоже', 'Прошёл урок английского за 10 минут', 'У меня сегодня был английский',
   'Составь план на неделю', 'Хочу поработать через 3 дня', 'Не хочу сегодня учить английский', 'Хочу завтра на завтрак яйца'
  ].filter(x=>dayRequest(x)).join('|')),'')
  await run(()=>{p.noLocal=true})
  assert.equal(await run(()=>dayRequest('Сегодня хочу шахматы')),null)
  await send('/план Сегодня хочу шахматы в 20:00 на 10 минут')
  assert.equal(await run(()=>planner.items[0]?.subject),'chess')
  await click('later')
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390]){await planTests(b,width);console.log('PASS chat planner',width)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
