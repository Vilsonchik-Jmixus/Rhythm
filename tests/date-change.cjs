'use strict'
// A local WebView stub with an explicit browser timezone. No machine settings change.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')
const ts='2026-04-14T23:59:14+03:00',mid='2026-04-15T00:10:00+03:00'
const cases=[]
const withZone=(browser,zone='Europe/Moscow')=>({newPage:async opts=>{
 const page=await browser.newPage({...opts,timezoneId:undefined})
 const dev=await page.context().newCDPSession(page)
 page.zone=id=>dev.send('Emulation.setTimezoneOverride',{timezoneId:id})
 await page.zone(zone)
 return page
}})

cases.push(['rollover-review',{instant:ts},async({click,send,run,page,advance,assert})=>{
 await click('later');await click('go:chat')
 await send('Сегодня выпил 250 мл воды, вчера выпил чашку кофе')
 await advance(120000)
 await click('saveReview')
 assert.deepEqual(await run(()=>[p.days['2026-04-14']?.water,p.days['2026-04-13']?.coffee?.length]),[250,1])
}])
cases.push(['focus-zone',{instant:mid},async({click,nav,submit,page,field,advance,run,assert})=>{
 await click('later');await nav('study')
 await page.selectOption('#focus [name=topic]','chess')
 await field('duration','10');await submit('focus')
 await page.zone('Europe/London');await advance(420000,true)
 await click('finish')
 assert.equal(await run(()=>p.days['2026-04-15']?.study?.chess),undefined)
 await click('finishFocusDay:2026-04-14')
 assert.deepEqual(await run(()=>[day('2026-04-14').study.chess,!!p.focus]),[7,false])
}])
cases.push(['project-zone',{instant:mid},async({click,page,field,submit,active,advance,run,assert})=>{
 await click('area:project');await click('wizardNext')
 await field('project','Экран');await submit('planPrefs');await click('acceptDay')
 const id=(await active()).tasks[0].id
 await click('startTask:'+id);await click('hide')
 await page.zone('Europe/London');await advance(420000,true)
 await click('focusPanel');await click('finish')
 const state=await run(()=>[today(),p.focus?.date,$('sheetTitle')?.textContent,$('toast').hidden])
 assert.equal(state[2],'За какой день записать?')
 await click('finishFocusDay:2026-04-14')
 await submit('finishTask')
 assert.deepEqual(await run(()=>[p.tasks[0].day,p.tasks[0].state,p.tasks[0].logged,!!p.focus]),['2026-04-14','done',7,false])
}])
cases.push(['profile-weight',{instant:ts},async({click,page,field,submit,advance,run,assert})=>{
 await click('later');await click('settings');await click('editProfile')
 await field('weight','76');await submit('profileEdit')
 await advance(120000,true)
 await click('settings');await click('editProfile')
 await field('nickname','Никита');await submit('profileEdit')
 const state=await run(()=>[today(),p.name,p.days['2026-04-14']?.weight,p.days['2026-04-15']?.weight])
 assert.equal(state[3],undefined)
}])
cases.push(['draft-health',{instant:ts},async({click,page,field,submit,advance,run,assert})=>{
 await click('later');await click('go:health');await field('note','Сохранить для врача')
 await page.locator('#health [name=note]').blur()
 await advance(120000,true)
 const after=await run(()=>[today(),date,$('health')?.elements.note.value])
 assert.equal(after[2],'Сохранить для врача')
}])
cases.push(['notice-health',{},async({click,page,field,notice,back,run,assert})=>{
 await click('later');await click('go:health');await field('note','Сохранить для врача')
 await notice(19)
 await back();await click('main:today');await click('go:health')
 assert.equal(await page.inputValue('#health [name=note]'),'Сохранить для врача')
}])

cases.push(['hidden-chat-draft',{instant:ts},async({click,page,field,submit,advance,back,run,assert})=>{
 await click('later');await click('go:chat')
 await page.fill('#draft','Напомни о покупках')
 await back();await advance(120000,true)
 const after=await run(()=>[tab,date,today(),draft,$('top').innerText])
 await click('meal');await field('title','Тост');await submit('food')
 assert.equal(await run(()=>p.days[today()]?.food?.[0]?.title),'Тост')
 assert.equal(await run(()=>draft),'Напомни о покупках')
}])
cases.push(['notice-before-resume',{instant:'2026-04-14T21:10:00+03:00'},async({click,field,submit,active,advance,back,page,run,assert})=>{
 await click('area:duo');await click('wizardNext');await click('subject:math');await field('time','21:30')
 await submit('planPrefs');await click('acceptDay')
 const id=(await active()).tasks[0].id
 await click('note');await field('text','На вечер');await field('reminder','2026-04-14T21:40');await submit('noteEdit')
 await click('startTask:'+id)
 await run(()=>{extraTime+=40*60000;window.openNotice('16');window.resumed()})
 assert.equal(await page.inputValue('#noteEdit [name=text]'),'На вечер')
 await back()
 await page.waitForSelector('#finishTask')
 assert.equal(await run(()=>p.tasks[0].state),'todo')
 await back()
 await click('main:today')
 await run(()=>extraTime+=3*3600000);await page.waitForTimeout(1250)
 assert.equal(await run(()=>date),await run(()=>today()))
}])
cases.push(['future-visit',{},async({click,field,submit,page,run,assert})=>{
 await click('later');await click('go:health');await click('visit')
 await field('when','2026-04-15T12:30')
 await page.check('#appointment [name=done]');await submit('appointment')
 assert.equal(await run(()=>p.visits.filter(v=>v.done).length),0)
}])
cases.push(['future-meal',{},async({click,field,submit,page,run,assert})=>{
 await click('later');await click('meal')
 await field('title','Ужин');await field('time','21:00');await field('k',450)
 await submit('food')
 assert.equal(await run(()=>day().food.length),0)
}])
cases.push(['food-day-time',{},async({click,field,submit,send,page,run,assert})=>{
 await click('later');await click('go:chat');await click('chatTools');await click('date')
 await field('date','2026-04-10');await submit('pickDate')
 await send('Сегодня в 08:15 съел салат на 250 ккал')
 await click('saveReview')
 assert.deepEqual(await run(()=>day(today()).food.map(x=>[x.title,x.meal,x.time])),[['Салат','Завтрак','08:15']])
}])
cases.push(['planner-expired',{instant:'2026-04-14T21:10:00+03:00'},async({click,field,submit,run,advance,page,assert})=>{
 await click('area:duo');await click('wizardNext');await click('subject:math');await field('time','21:30')
 await advance(3*3600000,true)
 if(await page.isVisible('#planPrefs'))await submit('planPrefs')
 if(await page.isVisible('[data-act=acceptDay]'))await click('acceptDay')
 const status=await run(()=>[today(),p.tasks.map(t=>[t.day,t.time,t.state,t.remind]),timerList])
 assert.equal(await run(()=>p.tasks.filter(t=>t.state==='todo'&&t.day<today()).length),0)
}])
async function schedule(app,day,time){
 const {click,field,submit,page}=app
 await click('later');await click('alerts')
 await field('start','00:00');await field('end','00:00');await submit('quiet')
 await click('hide');await click('main:agenda');await click('addPlan');await click('newTask:other')
 await field('day',day);await field('time',time);await field('title','Тест без тихих часов')
 await page.check('#taskEdit [name=remind]');await submit('taskEdit')
}
cases.push(['spring-gap',{zone:'Europe/Berlin',instant:'2026-03-28T21:00:00+01:00'},async app=>{
 const {advance,run,assert}=app
 await schedule(app,'2026-03-29','02:30')
 const before=await run(()=>[today(),secondsNow(),new Date('2026-03-29T02:30').toString(),timerList.length])
 await advance(305*60000,true)
 assert.ok(await run(()=>!p.tasks.length||timerList.length>0),'02:30 resolves to 03:30 but disappears at 03:05')
}])
cases.push(['fall-repeat',{zone:'Europe/Berlin',instant:'2026-10-25T02:50:00+02:00'},async app=>{
 const {click,run,assert,active}=app
 await schedule(app,'2026-10-25','04:30')
 const id=(await active()).tasks[0].id
 await click('task:'+id);await click('snoozeTask:'+id)
 assert.ok(await run(()=>timerList.length>0),'The snooze removed the alarm')
}])

for(const type of [15,19])cases.push(['stale-'+type,{instant:'2026-04-14T21:10:00+03:00'},async({click,field,submit,run,assert})=>{
 await click(type===15?'area:project':'area:duo')
 await click('wizardNext')
 if(type===15)await field('project','Прототип')
 else await click('subject:none')
 await field('time','21:30');await submit('planPrefs');await click('acceptDay')
 assert.equal(await run(()=>timerList[0].type),type)
 await run(()=>{extraTime+=3*3600000})
 await run(type===15?()=>{window.openNotice('15');window.resumed()}:()=>{window.openNotice('19');window.resumed()})
 const state=await run(()=>[date,$('sheetTitle')?.textContent,$('sheet').innerText,$('page').innerText.slice(0,200)])
 assert.ok(state[0]==='2026-04-14'||state[2].includes('14 апр.'),'Original lesson or project date absent')
}])
cases.push(['visit-over-midnight',{},async({click,field,submit,run,assert})=>{
 await click('later');await click('main:agenda');await click('addPlan');await click('visit')
 await field('title','Приём');await field('when','2026-04-14T23:45');await field('mins','60');await submit('appointment')
 await click('setDay:2026-04-15');await click('buildDay');await click('wizardNext');await click('subject:math')
 await field('time','00:15');await field('minutes','10');await submit('planPrefs')
 const state=await run(()=>[p.visits.map(v=>[v.when,v.mins]),planner.items.map(t=>[t.day,t.time,t.mins]),reservedVisits('2026-04-15')])
 assert.ok(state[1].every(t=>t[1]>='00:45'),'Plan overlaps with visit from previous day')
}])
cases.push(['summary',{},async({click,field,submit,send,run,assert})=>{
 await click('later');await click('main:agenda');await click('addPlan');await click('visit')
 await field('title','Приём');await field('when','2026-04-14T13:15');await submit('appointment')
 await click('addPlan');await click('noteRemind');await field('title','Важная заметка')
 await field('text','Подтверждение записи');await field('reminder','2026-04-14T10:00');await submit('noteEdit')
 await click('main:today');await click('go:chat');await send('Что у меня сегодня?')
 const answer=await run(()=>p.messages.at(-1)?.text)
 assert.match(answer,/10:00/);assert.match(answer,/13:15/);assert.doesNotMatch(answer,/Подтверждение записи/)
}])

cases.push(['notification-target',{},async({click,run,page,back})=>{
 await click('later')
 await run(()=>{
  for(const time of ['09:12','09:13']){
   p.notes.push({id:uid(),day:date,time,title:'Личная заметка',text:'Заметка в '+time,reminder:date+'T'+time})
   p.tasks.push({id:uid(),day:date,time,title:'Проект в '+time,remind:true,mins:1,kind:'project',state:'todo'})
  }
  save()
 })
 assert.deepEqual(await run(()=>timerList.map(x=>[x.type,!!x.ref])),[[15,true],[15,true],[16,true],[16,true]])
 assert.doesNotMatch(await run(()=>JSON.stringify(timerList)),/Проект|Заметка/)
 await run(()=>{extraTime+=300000;window.openNotice('16',p.notes[0].id)})
 assert.equal(await page.inputValue('#sheet textarea'),'Заметка в 09:12')
 await run(()=>window.openNotice('15',p.tasks[0].id))
 assert.equal(await page.inputValue('#sheet textarea'),'Заметка в 09:12')
 await back();await run(()=>window.resumed())
 assert.match(await page.innerText('#sheet'),/Проект в 09:12/)
 assert.doesNotMatch(await page.innerText('#sheet'),/Проект в 09:13/)
}])
cases.push(['chat-day-anchored',{instant:ts},async({click,run,advance,page})=>{
 await click('later');await click('go:chat')
 await run(()=>{const msg={id:uid(),date,text:'Вода',referenceDay:today(),suggestions:[{type:'water',when:'yesterday',amount:250}]};p.messages.push(msg);render()})
 await advance(120000)
 await run(()=>{date='2026-04-14';render()})
 await page.locator('[data-act^="aiPreview:"]').click()
 assert.match(await page.innerText('#sheet'),/13 апр/)
 await click('saveReview')
 assert.equal(await run(()=>getDay('2026-04-13').water),250)
}])
const runCases=async cases=>{
 const b=await launch()
 try{
  for(const [name,opts,fn] of cases){
   if(process.env.ONLY&&!process.env.ONLY.split(',').includes(name))continue
   const app=await createApp(withZone(b,opts.zone),opts)
   const {page,errors}=app
   const run=fn=>page.evaluate(fn)
   const nav=t=>page.evaluate(t=>go(t),t)
   const advance=async(ms,settle=false)=>{
    await page.evaluate(ms=>{extraTime+=ms;window.resumed()},ms)
    if(settle)await page.waitForTimeout(1150)
   }
   const back=()=>page.evaluate(()=>window.back())
   const notice=code=>page.evaluate(code=>window.openNotice(String(code)),code)
   try{
    if(errors.length)throw Error('Broken build')
    await fn({...app,run,nav,advance,back,notice,assert})
    assert.deepEqual(errors,[])
    console.log('PASS',name)
   }catch(e){console.error('FAIL',name);throw e}
   finally{await page.close()}
  }
 }finally{await b.close()}
}
runCases(cases).catch(e=>{console.error(e);process.exitCode=1})
