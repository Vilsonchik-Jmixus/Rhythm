'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
const today='2026-04-14',tomorrow='2026-04-15'
async function exercise(browser,name,options,steps){
 const app=await createApp(browser,options)
 const {page,errors,click}=app
 try{
  await click('later')
  await steps({...app,run:(body,arg)=>page.evaluate(body,arg),view:t=>page.evaluate(t=>go(t),t)})
  assert.deepEqual(errors,[])
  assert.equal(await page.evaluate(()=>sent.length),0)
  console.log('PASS '+name)
 }catch(e){
  await app.snap('failure-'+name).catch(()=>{})
  console.error(name,(await page.locator('body').innerText()).slice(-530))
  throw e
 }finally{await page.close()}
}
async function parsing({run,send,click,page,active,submit,view,field}){
 const samples=[
  ['в двадцать один ноль пять поговорить',today,'21:05','','поговорить',''],
  ['завтра в восемь тридцать утра встать',tomorrow,'08:30','','встать',''],
  ['в 20 часов 30 минут приготовить ужин',today,'20:30','','приготовить ужин',''],
  ['через 1 час 30 минут позвонить маме',today,'10:40','','позвонить маме',''],
  ['завтра в 18:00 купить учебник английского',tomorrow,'18:00','','купить учебник английского',''],
  ['в пятницу в 10 про урок шахмат','2026-04-17','10:00','','про урок шахмат','chess'],
  ['в этот вторник в 12:00 проект',today,'12:00','','проект',''],
  ['во вторник в семь утра математика','2026-04-21','07:00','','математика','math'],
  ['16 апреля в 19:00 музыка','2026-04-16','19:00','','музыка','music'],
  ['1 января в 19:00 праздник','2027-01-01','19:00','','праздник',''],
  ['25.04.2026 в 7:15 утра зарядка','2026-04-25','07:15','','зарядка',''],
  ['2026-05-01 в полдень спектакль','2026-05-01','12:00','','спектакль',''],
  ['через полтора часа написать Кате',today,'10:40','','написать Кате',''],
  ['через час и пять минут отдохнуть',today,'10:15','','отдохнуть',''],
  ['через полчаса сделать разминку',today,'09:40','','сделать разминку',''],
  ['через двадцать пять минут сделать разминку',today,'09:35','','сделать разминку',''],
  ['через две недели купить рис','2026-04-28','','','купить рис',''],
  ['через три дня в 17:00 о встрече','2026-04-17','17:00','','о встрече',''],
  ['по понедельникам и средам в 14:30 шахматы',today,'14:30','13','шахматы','chess'],
  ['по будням в 10:00 пройти урок музыки',today,'10:00','12345','пройти урок музыки','music'],
  ['каждый день в семь вечера позаниматься английским',today,'19:00','1234567','позаниматься английским','eng'],
  ['каждую пятницу в 7:30 вечера шахматы',today,'19:30','5','шахматы','chess'],
  ['по выходным играть в шахматы',today,'','67','играть в шахматы','chess']
 ]
 for(const [text,...expected] of samples){
  const values=await run(text=>{
   const t=reminderParts('Напомни мне '+text)
   return t.error||[t.day,t.time,t.repeat,t.title,reminderSubject(t.title)]
  },text)
  assert.deepEqual(values,expected,text)
 }
 for(const text of ['завтра в 25:30 отдохнуть','в 9:30 и в 21:00 почитать','ежедневно завтра в 10:00 попробовать',
   'каждый вторник и каждую пятницу в 07:00 отдохнуть','31 апреля в 12:30 обед','в 10 и в 12 позвонить','через 0 минут погулять']){
  assert.ok(await run(t=>reminderParts('Напомни '+t).error,text),text)
 }
 await view('chat')
 await send('Напомни завтра в 18:00 купить учебник английского')
 assert.equal(await page.inputValue('#taskEdit [name=title]'),'купить учебник английского')
 assert.equal((await active()).tasks.length,0)
 await submit('taskEdit')
 assert.deepEqual(await run(()=>p.tasks.map(t=>[t.kind,t.title,t.day,t.time])),[['other','купить учебник английского',tomorrow,'18:00']])
 await view('chat')
 await send('Напомни через 1 час 30 минут позвонить')
 assert.equal(await page.inputValue('#taskEdit [name=time]'),'10:40')
 assert.equal(await page.inputValue('#taskEdit [name=day]'),today)
 await click('hide')
 await send('Напомни 16 апреля в 18:00 музыку')
 assert.equal(await page.inputValue('#taskEdit [name=subject]'),'music')
 assert.equal(await page.inputValue('#taskEdit [name=day]'),'2026-04-16')
 await click('hide')
 await send('Напомни в 08:40 позвонить')
 assert.equal(await page.inputValue('#taskEdit [name=day]'),tomorrow)
 await click('hide')
 await send('Напомни в 9:30 и в 17:00 полить цветы')
 assert.match(await page.innerText('#sheetTitle'),/Уточни/)
 await click('manualRepeat')
 assert.equal(await page.locator('#alarmForm [name=days]:checked').count(),0)
 await click('hide')
 await send('Напомни по понедельникам и средам в 14:30 шахматы')
 assert.deepEqual(await run(()=>new FormData($('alarmForm')).getAll('days')),['1','3'])
 await field('time','09:00')
 await page.selectOption('#alarmForm [name=subject]','math')
 assert.equal(await page.inputValue('#alarmForm [name=name]'),'Математика')
 await submit('alarmForm')
 assert.equal(await run(()=>timerList.find(t=>t.type===12).time),'09:00')
 assert.equal(await run(()=>draft),'')
}
async function repeat({run,view,send,page,click,field,submit,snap,active},width){
 await view('chat')
 await send('Напомни по будням в 10:00 шахматы 15 минут')
 assert.equal(await page.inputValue('#alarmForm [name=subject]'),'chess')
 assert.equal(await page.inputValue('#alarmForm [name=mins]'),'15')
 await snap('reminder-schedule-'+width,true)
 await submit('alarmForm')
 const record=(await active()).reminders.find(r=>r.type===7)
 assert.deepEqual([record.days,record.mins,record.subject],['12345',15,'chess'])
 assert.deepEqual(await run(()=>[permitCalls,timerList.map(o=>[o.type,o.ref,o.name||'',o.days])]),[1,[[13,record.id,'','12345']]])
 await view('today')
 assert.match(await page.innerText('.main-cover'),/Шахматы/)
 await view('agenda')
 assert.doesNotMatch(await page.innerText('#page'),/День свободен/)
 assert.match(await page.innerText('#page'),/Разрешить уведомления Android/)
 await snap('reminder-agenda-'+width,true)
 await click('repeatView:'+record.id)
 await click('repeatDone:'+record.id)
 await click('hide')
 assert.equal((await active()).tasks.length,0)
 await run(()=>{access=true;p.privateDuo=true;save()})
 assert.equal(await run(()=>timerList[0].type),18)
 await run(id=>{extraTime+=51*60000;window.openNotice('18',id,+new Date('2026-04-14T10:00'))},record.id)
 assert.match(await page.innerText('#sheet'),/Шахматы/)
 await snap('reminder-open-'+width)
 await click('repeatChoose:'+record.id)
 await click('repeatPick:'+record.id+':music')
 assert.equal(await run(()=>duolingoOpened),1)
 await run(()=>{extraTime+=11*60000;window.resumed()})
 await field('mins',11)
 await submit('finishTask')
 assert.deepEqual(await run(()=>[p.tasks.map(t=>[t.subject,t.state,t.mins]),getDay(today()).study,timerList[0].skip]),[[['music','done',15]],{music:11},today])
 assert.equal((await active()).reminders.at(-1).subject,'chess')
 await run(id=>window.openNotice('18',id),record.id)
 assert.match(await page.innerText('#sheetTitle'),/Готово/)
 await click('hide')
 await page.reload()
 assert.deepEqual(await run(()=>[p.tasks.length,plannedTasks(today()).length,plannedTasks(shift(today(),1))[0].subject]),[1,1,'chess'])
 await view('agenda')
 await click('setDay:'+tomorrow)
 await click('repeatView:'+record.id)
 assert.equal(await page.locator('#sheet [data-act^="repeatStart:"]').count(),0)
 await click('repeatOnce:'+record.id)
 await field('time','11:30')
 await page.selectOption('#taskEdit [name=subject]','math')
 await submit('taskEdit')
 assert.deepEqual(await run(()=>[plannedTasks(date).map(t=>[t.time,t.subject]),timerList.map(t=>[t.type,t.skip||''])]),[[['11:30','math']],[[18,today+','+tomorrow],[18,'']]])
 assert.equal(await run(()=>document.documentElement.scrollWidth-innerWidth),0)
}
async function outdated({page,run,click,view,submit,field}){
 await run(()=>{
  p.quiet=['00:00','00:00']
  p.reminders.push({name:'Шахматы',type:7,on:true,days:'2',time:'10:00',subject:'chess',id:'chess001'})
  save();go('agenda')
  extraTime+=55*60000
  window.openNotice('13','chess001',+new Date('2026-04-14T10:00'))
 })
 assert.match(await page.innerText('#sheetTitle'),/Урок/)
 await click('repeatChoose:chess001')
 await run(()=>extraTime+=4*3600000)
 await click('repeatPick:chess001:math')
 assert.deepEqual(await run(()=>[p.tasks.length,duolingoOpened]),[0,0])
 await run(()=>{extraTime-=4*3600000;p.reminders.at(-1).time='15:00';save();window.openNotice('13','chess001')})
 assert.equal(await run(()=>zHidden()),true)
 assert.match(await page.innerText('#toast'),/не действует/)
 await run(()=>{p.reminders.at(-1).time='09:45';save();window.openNotice('13','chess001',+new Date('2026-04-14T10:00'))})
 assert.equal(await run(()=>zHidden()),true)
 await run(()=>{p.reminders.at(-1).time='23:35';save();extraTime+=14*3600000+10*60000;window.openNotice('13','chess001')})
 assert.equal(await run(()=>zHidden()),true)
 assert.deepEqual(await run(()=>[today(),p.tasks.length,duolingoOpened]),[tomorrow,0,0])
 await run(()=>{p.reminders.at(-1).days='1234567';save()})
 await view('agenda')
 await click('repeatView:chess001')
 await click('repeatDone:chess001')
 await field('mins',8)
 await submit('finishTask')
 assert.deepEqual(await run(()=>[day().study.chess,p.tasks.length,timerList[0].skip]),[8,1,tomorrow])
 await click('setDay:2026-04-16')
 await click('repeatView:chess001')
 await click('repeatSkip:chess001')
 assert.equal(await run(()=>p.tasks.at(-1).state),'skip')
}
async function settings({run,page,view,click,submit,field,active,dialogs,snap}){
 await run(()=>profileForm())
 await field('eng',20)
 await field('morning','07:00')
 await submit('profileEdit')
 await run(()=>coaching())
 await click('coachOn')
 assert.match(dialogs.at(-1),/тихие часы/)
 assert.match(await page.innerText('#sheet'),/07:00 .*тихие часы/i)
 assert.equal(await run(()=>timerList.some(r=>r.type===8)),false)
 await click('hide')
 await run(()=>profileForm())
 await field('morning','')
 await field('eng','')
 await submit('profileEdit')
 assert.match(dialogs.at(-1),/в архив/)
 await run(()=>profileForm())
 assert.equal(await page.inputValue('#profileEdit [name=eng]'),'')
 assert.equal(await page.inputValue('#profileEdit [name=morning]'),'')
 assert.equal(await run(()=>archivedGoals('studies').find(h=>h.id==='eng').goal),20)
 await click('hide')
 await run(()=>{coachAct('coachOff');hide();alerts()})
 await field('start','21:12')
 await field('end','08:34')
 await run(()=>{window.dispatchEvent(new Event('focus'));access=true;window.notificationAccess('','on');window.resumed()})
 assert.deepEqual(await run(()=>[$('quiet').elements.start.value,$('quiet').elements.end.value]),['21:12','08:34'])
 await submit('quiet')
 assert.deepEqual((await active()).quiet,['21:12','08:34'])
 const i=await run(()=>p.reminders.findIndex(r=>r.type===4))
 await page.locator('#sheet details summary').click()
 await click('alarm:'+i)
 await page.check('#alarmForm [name=on]')
 await field('time','23:30')
 await submit('alarmForm')
 assert.equal((await active()).dialogue,false)
 assert.match(await page.innerText('#toast'),/тихих часов/)
 await field('time','20:35')
 await submit('alarmForm')
 assert.equal((await active()).dialogue,true)
 await click('hide')
 await run(()=>{extraTime+=686*60000;window.openNotice('4')})
 assert.equal(await run(()=>tab),'chat')
 assert.match(await page.innerText('#thread'),/итоги/)
}
async function personal({run,page,click,view,send,submit,field,active}){
 await view('chat')
 for(const name of ['Забрать ключи','Купить лёд']){
  await send('Напомни каждый день в 10:00 '+name)
  assert.equal(await page.inputValue('#alarmForm [name=name]'),name)
  await submit('alarmForm')
 }
 const ids=await run(()=>timerList.map(t=>t.ref))
 assert.equal(new Set(ids).size,2)
 assert.equal(await run(()=>JSON.stringify(timerList).includes('лёд')),false)
 await run(id=>{extraTime+=51*60000;window.openNotice('7',id)},ids[1])
 assert.equal(await page.inputValue('#alarmForm [name=name]'),'Купить лёд')
 await click('hide')
 await run(id=>window.openNotice('7',id),ids[0])
 assert.equal(await page.inputValue('#alarmForm [name=name]'),'Забрать ключи')
 await click('hide')
 await run(()=>{access=false;visit()})
 await field('when','2026-04-15T08:30')
 await field('lead',60)
 assert.match(await page.innerText('#visitSignal'),/07:30.*тихие часы/)
 await field('when','2026-04-15T11:30')
 assert.match(await page.innerText('#visitSignal'),/10:30.*разрешение/)
 await click('hide')
 await run(()=>{p.focus={title:'Проверить сборку',start:Date.now(),duration:5,end:Date.now()+300000,date:today()};focusPanel()})
 assert.match(await page.innerText('#timerNotice'),/Таймер идёт/)
 await click('permit')
 await run(()=>{access=true;window.notificationAccess('','on')})
 assert.equal(await page.locator('#timerNotice').count(),0)
}
async function studySchedule({run,page,view,click,field,submit,active}){
 await view('study')
 await click('weeklyCourse')
 await click('weeklyCourse:music')
 assert.equal(await page.inputValue('#alarmForm [name=subject]'),'music')
 await field('time','18:10')
 await submit('alarmForm')
 const record=(await active()).reminders.find(r=>r.type===7)
 await click('hide')
 assert.match(await page.innerText('#page'),/Duolingo по расписанию/)
 await click('repeatView:'+record.id);await click('hide')
 const i=await run(()=>p.reminders.findIndex(r=>r.type===19))
 await click('alarm:'+i)
 await page.check('#alarmForm [name=on]')
 await submit('alarmForm')
 await click('hide')
 assert.deepEqual(await run(()=>timerList.map(i=>[i.type,i.days])),[[19,'67'],[14,'12345']])
 await run(()=>{const w={day:date,time:'18:10',minutes:10,areas:['duo'],priority:'duo',subject:'music',energy:1};window.matches=makeDraft(w)})
 assert.equal(await run(()=>matches.tasks.length),0)
 assert.match(await run(()=>matches.waiting[0]),/уже есть/)
 await view('agenda')
 await click('repeatView:'+record.id);await click('repeatOnce:'+record.id)
 await field('day','2026-04-18')
 await field('time','12:00')
 await submit('taskEdit')
 assert.equal(await run(()=>plannedTasks(today()).length),0)
 assert.deepEqual(await run(()=>timerList.map(i=>[i.type,i.skip||''])),[[19,'2026-04-18'],[14,'2026-04-14,2026-04-18'],[14,'']])
 await run(()=>{access=false;window.notificationAccess('','off')})
 assert.equal(await page.locator('#page .plan-permit').count(),1)
 await run(()=>{access=true;window.notificationAccess('','on')})
 assert.equal(await page.locator('#page .plan-permit').count(),0)
}
async function cancelledLesson({run,click,view,page,field}){
 await run(()=>{
  p.reminders.push({type:7,subject:'math',time:'10:00',days:'1234567',id:'math99',on:true,name:'Математика'})
  save()
 })
 await view('agenda')
 await click('repeatView:math99')
 await click('repeatChoose:math99')
 await click('repeatPick:math99:eng')
 await run(()=>window.resumed())
 await click('hide')
 assert.match(await page.innerText('#page'),/Английский/)
 assert.doesNotMatch(await page.innerText('#page'),/Математика/)
 assert.equal(await run(()=>p.tasks[0].state),'todo')
 assert.deepEqual(await run(()=>timerList.map(x=>[x.type,x.date||'',x.skip||''])),[[12,'',today],[11,today,'']])
 assert.equal(await run(()=>plannedTasks(shift(today(),1))[0].subject),'math')
 await run(()=>{p.reminders.push({type:7,time:'10:00',days:'1234567',id:'note999',on:true,name:'Конспект'});save();alerts();extraTime+=51*60000;window.openNotice('7','note999')})
 assert.equal(await page.inputValue('#alarmForm [name=name]'),'Конспект')
 await click('hide')
 await run(()=>alerts())
 await field('end','08:41')
 await run(()=>window.openNotice('7','note999'))
 assert.equal(await page.inputValue('#quiet [name=end]'),'08:41')
 await click('hide')
 await run(()=>window.resumed())
 assert.equal(await page.inputValue('#alarmForm [name=name]'),'Конспект')
}
async function main(){
 const browser=await launch()
 try{
  for(const [name,fn] of Object.entries({parsing,outdated,settings,personal,studySchedule,cancelledLesson}))if(!process.env.ONLY||process.env.ONLY===name)await exercise(browser,name,{width:360,height:720,access:name!=='settings'},fn)
  for(const width of [320,390])if(!process.env.ONLY||process.env.ONLY==='repeat')await exercise(browser,'repeat-'+width,{width,height:width===320?632:792,access:false},app=>repeat(app,width))
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
