'use strict'
// The optional private minute must also work in an AI-first chat and alongside a running lesson.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function offline(browser){
 const {page,errors,click,send,submit}=await createApp(browser)
 const run=fn=>page.evaluate(fn)
 try{
  await click('later');await click('go:chat')
  await run(()=>{p.noLocal=false;p.trainer=true;date=shift(today(),-1);render()})
  await send('Сейчас тянет')
  await click('quietSupport');await click('pauseEnd');await click('hide')
  assert(await run(()=>date===shift(today(),-1)&&!p.messages.length))
  await send('Сейчас тянет')
  await click('recordSupport:drink')
  assert(await run(()=>date===today()&&!habitBy('drink')))
  await submit('urgeForm');await click('hide')
  assert(await run(()=>day().uses.length===1&&day().uses[0].n===0&&day().uses[0].kind==='drink'))
  assert(await run(()=>!(day(shift(today(),-1)).uses||[]).length))
  await run(()=>selectCalendarDay(shift(today(),-1)))
  await page.fill('#draft','Оставить')
  await run(()=>{selection='testpdf';window.picked(selection,'data:application/pdf;base64,JVBERi0=')})
  await click('chatTools');await click('pauseSupport');await click('recordSupport:smoke')
  assert(await run(()=>date===shift(today(),-1)&&draft==='Оставить'&&!!attachment&&!!$('supportChoice')))
  await click('quietSupport');await click('hide')
  assert(await run(()=>date===shift(today(),-1)&&draft==='Оставить'&&!!attachment&&!sent.length&&!p.messages.length))
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function exercise(browser,width,height){
 const animate=width===390
 const accounts={items:[{id:'one23',type:'openai',name:'Тест',host:'api.openai.com'}],chat:'one23',voice:'one23'}
 const {page,click,field,submit,snap,active,errors,send,dialogs}=await createApp(browser,{width,height,animate,accounts})
 const run=fn=>page.evaluate(fn)
 const checkSheet=async name=>{
  assert(await run(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1),name)
  if(animate)await page.waitForTimeout(300)
  await snap('support-'+name+'-'+width)
 }
 const background=async()=>{
  // Simulate the WebView visibility callbacks and the native onResume hook.
  await run(()=>{
   Object.defineProperty(document,'hidden',{value:true,configurable:true})
   document.dispatchEvent(new Event('visibilitychange'))
  })
  await run(()=>{
   delete document.hidden
   document.dispatchEvent(new Event('visibilitychange'))
   window.resumed()
  })
 }
 const checkNoTrace=async text=>{
  const surfaces=await run(()=>JSON.stringify({
   draft,transcript,attachment,pending,localOffer,history:p.messages,
   current:$('draft')?.value,defaultText:$('draft')?.defaultValue,forms:[...volatileForms],
   sheet:$('sheet').urgeDraft,context:$('sheet').contextData,cache:sessionStorage,storage:localStorage,
   view:document.body.textContent
  }))
  assert(!surfaces.toLowerCase().includes(text.toLowerCase()),text)
  assert.deepEqual(await run(()=>[draft,transcript,$('draft').value,$('sheet').urgeDraft]),['',false,'',undefined])
 }
 const choices=()=>page.locator('#supportChoice [data-act^="recordSupport:"]').evaluateAll(
  nodes=>nodes.map(el=>el.dataset.act.split(':')[1]))
 try{
  await click('later')
  await click('go:chat')
  await run(()=>{
   p.noLocal=true;p.trainer=false
   p.focus={id:'eng',date:today(),start:Date.now(),end:Date.now()+600000,duration:10}
   save();render()
  })
  const baseline=await active(),notifications=await run(()=>timerList)
  assert(notifications.some(t=>t.type===6))
  const cases=[
   ['Сейчас тянет',['smoke','vape','drink','alcohol']],
   ['хочу покурить',['smoke','vape']],
   ['Хочу закурить!',['smoke']],
   ['Тянет к вейпу',['vape']],
   ['Хочу выпить энергетик',['drink']],
   ['Тянет к алкоголю',['alcohol']],
   ['Риф, мне сейчас очень хочется покурить.',['smoke','vape']],
   ['У меня тяга к сигаретам',['smoke']]
  ]
  const ignored=['хочу выпить','хочу попить воды','не хочу покурить','сейчас не тянет к вейпу',
   'у меня нет тяги','уже не тянет','привычка не тянет','выпил энергетик','хотел покурить',
   'почему тянет к алкоголю?','хочу покурить?','хочу бросить курить','друг хочет покурить',
   'мне хочется покурить, но не сейчас','сейчас тянет спину','тянет на сладкое','хочу кофе',
   'тянет в сон','хочу покурить и сегодня выпил энергетик','выпить энергетик','напомни покурить']
  assert.deepEqual(await page.evaluate(lines=>lines.filter(s=>urgeSignal(s)||supportFromChat(s)),ignored),[])
  assert.equal(await run(()=>supportChatClick('send')),false)
  for(const [text,kinds] of cases){
   await send(text)
   assert.deepEqual(await choices(),kinds,text)
   assert.equal(await page.inputValue('#draft'),'')
   assert.equal(await run(()=>!!$('sheet').contextData),false)
   if(text===cases[0][0])await checkSheet('choose')
   if(text===cases[3][0])await checkSheet('known')
   await click('hide')
  }
  await page.fill('#draft','Хочу выпить энергетик')
  await click('chatTools')
  assert.equal(await page.locator('#sheet [data-act=directAI]').count(),0)
  await click('pauseSupport')
  assert.deepEqual(await choices(),['drink'])
  await click('quietSupport')
  await background()
  await checkNoTrace('Хочу выпить энергетик')
  assert.equal(await run(()=>getComputedStyle(document.querySelector('.urge-ring .current-reef')).animationName!=='none'),animate)
  await checkSheet('quiet')
  await run(()=>extraTime+=61000)
  await page.locator('#sheetTitle').filter({hasText:'Пауза завершена'}).waitFor()
  assert.equal(await page.locator('#pauseForm').count(),0)
  await click('quietSupport')
  await click('pauseEnd')
  await checkSheet('finished')
  await click('hide')
  await background()
  await checkNoTrace('Хочу выпить энергетик')
  assert.deepEqual(await active(),baseline)
  assert.deepEqual(await run(()=>timerList),notifications)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(await run(()=>[p.messages,p.habits,day().uses||[]]),[[],baseline.habits,[]])
  await page.reload();await click('go:chat')
  await checkNoTrace('Хочу выпить энергетик')
  assert.equal(await page.isVisible('#sheetTitle'),false)
  assert.deepEqual((await active()).focus,baseline.focus)

  // An unrelated attachment and its text stay in place, even when the minute is closed early.
  await run(()=>{
   p.still=true;p.hideReef=true
   draft='Личный черновик';attachment='data:application/pdf;base64,JVBERi0=';medical=true;render()
  })
  const original=await run(()=>[draft,attachment,medical])
  await click('chatTools');await click('pauseSupport')
  assert.equal(await page.locator('#supportChoice .reef').count(),0)
  await click('quietSupport')
  assert.equal(await page.locator('#urgeBreak .reef').count(),0)
  await checkSheet('no-reef')
  await run(()=>window.back())
  await run(()=>extraTime+=61000);await page.waitForTimeout(300)
  assert.deepEqual(await run(()=>[draft,attachment,medical]),original)
  assert.equal(await page.inputValue('#draft'),original[0])
  assert.equal(await page.isVisible('#sheetTitle'),false)
  await send('Тянет к вейпу')
  await click('recordSupport:vape');await click('hide')
  assert.deepEqual(await run(()=>[draft,attachment,medical]),['',original[1],true])
  assert.equal(await run(()=>habitBy('vape')),undefined)
  await run(()=>{p.still=false;p.hideReef=false;draft=attachment='';medical=false;render()})
  const discarded='Без сохранения <черновик паузы>'
  await send('Тянет к алкоголю')
  await click('recordSupport:alcohol')
  await field('memo',discarded)
  await click('pauseReef');await background()
  await click('pauseEnd');await click('hide')
  await background();await checkNoTrace(discarded)
  assert.equal(await run(()=>habitBy('alcohol')),undefined)
  const personal='После разговора <личное>'
  await send('Хочу покурить')
  await click('recordSupport:smoke')
  assert.equal(await page.locator('#sheet [data-act=support]').count(),0)
  await field('urge',7)
  await field('memo',personal)
  await click('pauseReef')
  await run(()=>extraTime+=61000)
  await page.locator('#pauseForm').waitFor()
  assert.equal(await run(()=>habitBy('smoke')),undefined)
  assert.deepEqual(await run(()=>day().uses||[]),[])
  await field('after',0);await submit('pauseForm')
  const logs=await run(()=>day().uses)
  assert.equal(logs.length,1)
  const [entry]=logs
  assert.deepEqual([entry.kind,entry.urge,entry.n,entry.note,entry.pause],['smoke',7,0,personal,{seconds:60,after:0}])
  assert.equal(await run(()=>habitBy('smoke').tag),'smoke')
  assert.deepEqual((await active()).focus,baseline.focus)
  assert.deepEqual(await run(()=>timerList),notifications)
  assert.deepEqual((await active()).messages,[])
  assert.deepEqual(await run(()=>sent),[])
  await click('hide')
  // Old versions sometimes saved the private exchange in ordinary chat history.
  await run(()=>{
   p.messages.push(
    {date,mine:true,text:'Обычное сообщение'},
    {date,mine:true,local:true,text:'Личные слова перед поддержкой'},
    {date,id:uid(),local:true,urgePrompt:true,text:'Старый ответ с советом'},
    {date,mine:true,local:true,text:'Хочу закурить'}
   )
   save();render()
  })
  await send('Придумай задачу по коду')
  await page.check('#ctx');await click('confirmSend')
  await page.locator('#thread .waiting').waitFor({state:'hidden'})
  const sent=await run(()=>window.sent)
  assert.equal(sent.length,1)
  const payload=JSON.stringify(sent[0].input).toLowerCase()
  assert(payload.includes('придумай задачу'))
  assert(payload.includes('обычное сообщение'))
  const privateValues=[original[0],personal,discarded,'Личные слова перед поддержкой','Старый ответ с советом',
   'Хочу закурить',...cases.map(([text])=>text)]
  for(const value of privateValues)assert(!payload.includes(value.toLowerCase()),value)
  assert.deepEqual(dialogs,[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  await offline(browser)
  console.log('PASS support-chat offline, past dates')
  for(const [w,h] of [[320,627],[390,792]]){
   await exercise(browser,w,h)
   console.log('PASS support-chat',w)
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
