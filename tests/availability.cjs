'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
const accounts={items:[{id:'sample',name:'test',type:'openai',host:'api.openai.com'}],chat:'sample',voice:'sample'}
const today='2026-04-14',tomorrow='2026-04-15'
async function check(browser,width){
 const {page,errors,click,field,submit,snap,active,send}=await createApp(browser,{width,height:width===320?568:798,accounts})
 const run=(fn,arg)=>page.evaluate(fn,arg),chat=()=>run(()=>go('chat'))
 const picture=async tag=>{
  const result=await run(()=>{
   const root=$('shade').hidden?document.documentElement:$('sheet')
   return [root.scrollWidth<=root.clientWidth+1,root.innerText.match(/undefined|NaN|null/)]
  })
  await snap('schedule-'+width+'-'+tag)
  assert.deepEqual(result,[true,null],tag)
 }
 const prepare=async text=>run(t=>{
  const w={...p.routine,day:today(),energy:1}
  const parsed=readPlanText(t,w)
  return [parsed.areas,reservedHours(parsed.day,parsed),makeDraft(parsed).tasks.map(x=>[x.kind,x.time,x.mins])]
 },text)
 try{
  await click('later')
  assert.deepEqual(await prepare('Я занят с 10:00 до 18:00. Хочу математику и проект вечером'),
   [['duo','project'],[[600,1080]],[['duo','19:00',10],['project','19:15',15]]])
  assert.deepEqual(await prepare('После работы в 18:00 хочу пройти урок английского'),[['duo'],[],[['duo','18:00',10]]])
  assert.deepEqual(await prepare('Сегодня хочу только проект, не напоминай про учёбу'),[['project'],[],[['project','13:15',25]]])
  assert.deepEqual(await prepare('С девяти утра до шести вечера я на работе. Хочу английский'),[['duo'],[[540,1080]],[['duo','18:00',10]]])
  assert.deepEqual(await prepare('На работе с 9 до 12 и с 13 до 18. Хочу музыку после работы'),[['duo'],[[540,720],[780,1080]],[['duo','18:00',10]]])
  assert.deepEqual(await prepare('Я занят с 13 до 15. Хочу шахматы с 13:15 до 13:30'),[['duo'],[[780,900]],[]])
  assert.deepEqual(await prepare('Весь день занят'),[['duo'],[[0,1440]],[]])
  assert.deepEqual(await prepare('Завтра с 14:00 до 14:10 не занят. Музыка'),[['duo'],[],[['duo','14:00',10]]])
  assert.deepEqual(await prepare('Работаю до семи вечера, потом хочу музыку'),[['duo'],[[0,1140]],[['duo','19:00',10]]])
  assert.deepEqual(await prepare('Сегодня я занят до 17:45'),[['duo'],[[0,1065]],[['duo','17:45',10]]])
  assert.deepEqual(await prepare('Я не занят с 16 до 18, хочу сыграть в шахматы'),[['duo'],[],[['duo','16:00',10]]])
  assert.deepEqual(await prepare('В 18:00 занят встречей, в 19:00 шахматы'),[['duo'],[[1080,1110]],[['duo','19:00',10]]])
  assert.deepEqual(await prepare('Сегодня нет времени до 15:00. После есть час на музыку'),[['duo'],[[0,900]],[['duo','15:00',10]]])
  assert.deepEqual(await prepare('Я на работе с 9 до 19. В 20 есть полчаса на математику'),[['duo'],[[540,1140]],[['duo','20:00',10]]])
  assert.deepEqual(await prepare('Сегодня с 18 до 20 есть час на работу'),[['project'],[],[['project','18:00',25]]])
  await chat()
  await send('Есть 20 минут с 13 до 14 на английский.')
  assert.deepEqual(await run(()=>[planner.minutes,planner.items.map(x=>[x.kind,x.time])]),[20,[['duo','13:00']]])
  await click('later')
  const msg='С 13:00 до 14:00 занят. Вечером в 19:00 есть 15 минут. Хочу сегодня шахматы и заняться формой входа'
  await send(msg)
  assert.deepEqual(await run(()=>[planner.items.map(x=>[x.time,x.mins]),p.tasks.length,reservedHours(today()),sent.length]),[[['19:00',10],['19:10',5]],0,[],0])
  await picture('review')
  await click('editBusy')
  await picture('day')
  await field('to0','20:00');await submit('busyDay')
  assert.deepEqual(await run(()=>[reservedHours(today(),planner),planner.items.length,reservedHours(today())]),[[[780,1200]],0,[]])
  await click('later')
  assert.equal(await page.inputValue('#draft'),msg)
  await click('send');await click('acceptDay')
  assert.deepEqual(await run(()=>[reservedHours(today()),reservedHours(shift(today(),1)),sent.length,p.tasks.length]),[[[780,840]],[],0,2])
  await click('editBusy');await click('moreBusy')
  await field('from1','08:00');await field('to1','07:59');await submit('busyDay')
  assert.equal(await page.isVisible('#busyDay'),true)
  await field('to1','09:00');await submit('busyDay')
  assert.deepEqual(await run(()=>reservedHours(today())),[[480,540],[780,840]])
  await click('editBusy');await click('removeBusy:0');await submit('busyDay')
  assert.deepEqual(await run(()=>reservedHours(today())),[[780,840]])
  await run(()=>{go('today');settings()})
  await click('weekPattern');await click('editWeek:new')
  await picture('week')
  await submit('weekRule')
  assert.deepEqual((await active()).weekHours,[{days:'12345',span:[540,1080]}])
  await click('editWeek:new');await click('setWeek:67')
  await field('fromone','15:00');await page.check('#weekRule [name=fullone]')
  await submit('weekRule')
  await picture('hours')
  assert.deepEqual(await run(()=>[reservedHours(today()),reservedHours('2026-04-18'),p.tasks.length,sent.length]),[[[540,1080]],[[900,1440]],2,0])
  await click('hide')
  await click('main:agenda');await click('setDay:'+tomorrow);await click('buildDay');await click('wizardNext')
  await submit('planPrefs')
  assert.deepEqual(await run(()=>planner.items.map(t=>t.time)),['18:00'])
  await click('editBusy');await page.uncheck('#busyDay [name=weekOn]');await submit('busyDay')
  assert.deepEqual(await run(()=>planner.items.map(t=>t.time)),['13:15'])
  await click('draftTask:0');await field('time','18:45');await page.uncheck('#taskEdit [name=remind]');await submit('taskEdit')
  await page.check('[name=rememberDay]');await click('acceptDay')
  assert.deepEqual(await run(()=>[reservedHours(shift(today(),1)),reservedHours(shift(today(),2)),p.routine.time,p.routine.remind]),[[],[[540,1080]],'18:45',false])
  await page.reload()
  assert.deepEqual(await run(()=>[reservedHours(shift(today(),1)),reservedHours(shift(today(),2)),p.routine.time,p.routine.remind]),[[],[[540,1080]],'18:45',false])
  await run(()=>{startWizard();planner.step=1;render()})
  await field('time','19:30');await click('wizardDay:tomorrow')
  assert.equal(await page.inputValue('#planPrefs [name=time]'),'19:30')
  await click('wizardBack');await click('area:project');await click('wizardNext')
  await field('time','12:40');await field('minutes',12);await click('secondWindow');await field('secondTime','20:30');await field('secondMins',20)
  await page.selectOption('#planPrefs [name=priority]','project')
  await submit('planPrefs');await page.check('[name=rememberDay]');await click('acceptDay')
  await run(()=>startWizard(shift(today(),2)))
  assert.deepEqual(await run(()=>[planner.time,planner.minutes,planner.split,planner.secondTime,planner.secondMins,planner.priority]),['12:40',32,true,'20:30',20,'project'])
  assert.deepEqual(await run(()=>{
   const copy=JSON.parse(JSON.stringify(p))
   const valid=restoreProfile(copy,false)
   const result=[valid.weekHours.length,valid.dayPlans[shift(today(),1)].weekOff]
   for(const bad of [{days:'67',span:[0,1441]},{days:'1',span:[-1,300]},{days:'8',span:[2,3]},{days:'2',span:[120,0]}]){
    const user=JSON.parse(JSON.stringify(p));user.weekHours=[bad]
    try{restoreProfile(user,false);result.push(false)}catch{result.push(true)}
   }
   return result
  }),[2,true,true,true,true,true])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function onboarding(browser){
 const {page,errors,click,field,submit}=await createApp(browser)
 const run=fn=>page.evaluate(fn)
 try{
  await click('ownWords')
  await field('words','Спал шесть часов. Хочу сегодня только проект, не напоминай про учёбу. Есть 20 минут с 13 до 14. Занят с 13 до 13:30.')
  await submit('myWords');await click('wizardNext');await submit('planPrefs')
  assert.deepEqual(await run(()=>[planner.sleep,planner.items.map(t=>[t.kind,t.time,t.mins,t.remind]),sleepOf(getDay(today()))??null]),[6,[['project','13:30',20,false]],null])
  assert.equal(await page.isChecked('[name=recordSleep]'),false)
  await page.check('[name=recordSleep]');await click('acceptDay')
  assert.deepEqual(await run(()=>[p.tasks.length,sleepOf(getDay(today())),p.routine.time,p.routine.bounds]),[1,6,'13:00',[{time:'13:00',until:840}]])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function takenHour(browser){
 const {page,errors,click,send,submit,snap}=await createApp(browser,{width:320,height:568})
 const run=fn=>page.evaluate(fn)
 try{
  await click('later')
  await run(()=>{
   p.tasks.push({kind:'duo',time:'13:15',subject:'chess',title:'Шахматы',day:today(),id:'chess15',state:'todo',mins:10,remind:false})
   p.reminders.push({type:7,id:'music15',time:'13:30',subject:'music',days:'1234567',on:true,mins:10})
   p.visits.push({when:today()+'T18:00',mins:45,done:false,lead:0})
   save();go('chat')
  })
  await send('Составь план на сегодня. Я занят с 10:00 до 18:00. Хочу математику и проект вечером')
  assert.match(await page.innerText('#page'),/В занятые часы остаётся «Шахматы»/)
  await click('acceptDay')
  assert.equal(await run(()=>findTask('chess15').time),'13:15')
  await click('task:chess15')
  await click('findFree:chess15')
  assert.equal(await page.inputValue('#taskEdit [name=time]'),'18:45')
  assert.equal(await page.isChecked('#taskEdit [name=remind]'),false)
  await click('hide')
  assert.equal(await run(()=>findTask('chess15').time),'13:15')
  await click('repeatView:music15');await click('findFree:repeatmusic15')
  assert.equal(await page.inputValue('#taskEdit [name=time]'),'18:45')
  assert.equal(await page.isChecked('#taskEdit [name=remind]'),true)
  await submit('taskEdit')
  assert.deepEqual(await run(()=>[plannedTasks(today()).filter(t=>t.subject==='music').map(t=>t.time),plannedTasks(shift(today(),1)).map(t=>t.time)]),[['18:45'],['13:30']])
  await click('task:chess15');await click('findFree:chess15')
  assert.equal(await page.inputValue('#taskEdit [name=time]'),'19:30')
  await snap('schedule-320-picked')
  await submit('taskEdit')
  assert.deepEqual(await run(()=>[findTask('chess15').time,findTask('chess15').remind,p.visits[0].when]),['19:30',false,today+'T18:00'])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function morning(browser){
 const {page,errors,click,send,snap}=await createApp(browser,{width:360,height:720,accounts})
 const run=fn=>page.evaluate(fn)
 try{
  await click('later');await click('go:chat')
  await run(()=>initiate(8,true))
  assert.equal(await run(()=>['Я прошёл урок музыки','Вчера учил английский 20 минут','Сколько минут учиться?','Выпил 250 мл воды','Еда на 15 минут','Болит голова','Напомни в 19:00 шахматы'].filter(x=>dayRequest(x)).join('|')),'')
  await send('Времени нет')
  assert.deepEqual(await run(()=>[planner.rest,sent.length,planner.step,planner.items.length]),[true,0,2,0])
  await click('later')
  await send('До обеда занят, после есть десять минут')
  assert.deepEqual(await run(()=>[reservedHours(today(),planner),planner.items.map(t=>[t.time,t.mins])]),[[[0,795]],[['13:15',10]]])
  await click('later')
  await send('Спал шесть часов, сил мало')
  assert.deepEqual(await run(()=>[planner.sleep,planner.energy,planner.items.length,sleepOf(getDay(today()))??null]),[6,0,1,null])
  await snap('morning-day-review')
  await page.check('[name=recordSleep]')
  await click('acceptDay')
  assert.deepEqual(await run(()=>[sleepOf(getDay(today())),p.messages.at(-1).answered,sent.length,draft]),[6,'plan',0,''])
  await run(()=>go('chat'))
  assert.equal(await run(()=>!!dayRequest('Времени нет')),false)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  for(const w of [320,390]){await check(b,w);console.log('PASS availability',w)}
  await onboarding(b);console.log('PASS spoken onboarding with sleep and time constraints')
  await morning(b);console.log('PASS local morning answers')
  await takenHour(b);console.log('PASS finding another time without changing appointments or future lessons')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
