'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
const today='2026-04-14',tomorrow='2026-04-15'
const accounts={items:[{id:'sample',name:'test',type:'openai',host:'api.openai.com'}],chat:'sample',voice:'sample'}
async function scenario(browser,width,steps){
 const {page,errors,click,field,submit,snap,active,send}=await createApp(browser,{width,height:width===320?568:798,instant:today+'T13:15:02+03:00',accounts})
 const run=(fn,arg)=>page.evaluate(fn,arg),chat=()=>run(()=>go('chat'))
 const screen=async tag=>{
  const result=await run(()=>[$('sheet').scrollWidth<=$('sheet').clientWidth+1,$('sheet').innerText.match(/undefined|NaN|null/)])
  await snap('nudge-'+width+'-'+tag)
  assert.deepEqual(result,[true,null],tag)
 }
 const show=(mode=0,from='daily01',type=13)=>run(([m,ref,code])=>openNotice(String(code),ref,wallStamp(today(),'13:15'),m),[mode,from,type])
 try{
  await click('later')
  await run(()=>{
   window.acked=[]
   Ritm.reviewedNotice=(ref,due)=>acked.push([ref,due])
   p.reminders.push({type:7,days:'1234567',on:true,subject:'chess',id:'daily01',time:'13:15',mins:10})
   p.tasks.push({kind:'duo',time:'13:15',subject:'math',state:'todo',mins:10,id:'task010',day:today(),remind:true,title:'Математика'})
   save()
  })
  await steps({page,run,click,field,submit,active,send,chat,screen,show})
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function normal({run,show,click,page,screen}){
 await show()
 await screen('daily')
 assert.equal(await run(()=>p.tasks.length),1)
 await click('laterHour:repeatdaily01')
 assert.deepEqual(await run(()=>[p.tasks.map(t=>[t.subject,t.time,t.state]),plannedTasks(shift(today(),1)).map(t=>[t.subject,t.time]),timerList.map(v=>[v.type,v.skip||'']),acked.map(x=>x[0])]),[
  [['math','13:15','todo'],['chess','14:15','todo']],[['chess','13:15']],[[13,today],[13,'']],['daily01']])
 await show(3)
 assert.ok(await run(()=>zHidden()))
 await show(0,'task010',12)
 await screen('task')
 const action=await page.locator('[data-act="taskSkip:task010"]').boundingBox()
 assert.ok(action&&action.y+action.height<=page.viewportSize().height)
 await click('duo:task010');await click('pickDuo:music')
 assert.deepEqual(await run(()=>[p.tasks[0].subject,p.tasks[0].remind,p.returnLesson.id,duolingoOpened]),['music',false,'task010',1])
}
async function conflicts({run,show,click,page,screen,field,submit}){
 await run(()=>{p.visits.push({when:today()+'T13:25',mins:90,title:'Визит'});save()})
 await show(0,'task010',12);await click('snoozeTask:task010')
 assert.equal(await page.inputValue('#laterReview [name=when]'),'14:55')
 assert.equal(await run(()=>p.tasks[0].time),'13:15')
 await screen('visit')
 await field('when','13:30');await submit('laterReview')
 assert.match(await page.innerText('#laterStatus'),/занято/)
 await field('when','22:00');await submit('laterReview')
 assert.match(await page.innerText('#laterStatus'),/тихие/)
 await field('when','15:00');await submit('laterReview')
 assert.equal(await run(()=>p.tasks[0].time),'15:00')
 await run(()=>p.dayPlans[today()]={busy:[[900,970]]})
 await show(2)
 assert.equal(await page.inputValue('#laterReview [name=when]'),'16:10')
 await click('hide')
 assert.equal(await run(()=>p.tasks.length),1)
 await show(2)
 await submit('laterReview')
 assert.deepEqual(await run(()=>[p.tasks.at(-1).time,p.tasks.at(-1).repeatId,plannedTasks(shift(today(),1))[0].time]),['16:10','daily01','13:15'])
 await run(()=>{p.quiet=['16:20','08:00'];extraTime+=3*3600000;go('agenda')})
 const t=await run(()=>p.tasks.at(-1))
 await click('task:'+t.id);await click('laterHour:'+t.id)
 assert.match(await page.innerText('#sheet'),/тихие часы/)
 assert.equal(await page.inputValue('#laterReview [name=when]'),'')
 assert.equal(await run(()=>p.tasks.at(-1).time),'16:10')
}
async function reviews({run,click,show,page,screen}){
 await show(1);await screen('start')
 assert.deepEqual(await run(()=>[p.tasks.length,duolingoOpened]),[1,0])
 await click('hide')
 await show(3);await screen('skip')
 assert.deepEqual(await run(()=>[p.tasks.length,duolingoOpened]),[1,0])
 await click('confirmAction')
 assert.deepEqual(await run(()=>[p.tasks.at(-1).state,p.reminders.at(-1).on,timerList[0].skip]),['skip',true,today])
 await show(2,'task010',12)
 assert.equal(await page.inputValue('#laterReview [name=when]'),'14:15')
 await click('hide')
 await show(1,'task010',12)
 await click('chooseAction');await click('pickDuo:eng')
 assert.deepEqual(await run(()=>[p.tasks[0].subject,p.returnLesson.id,duolingoOpened]),['eng','task010',1])
}
async function mood({run,show,click,screen}){
 const ref=await run(()=>{
  p.reminders=p.reminders.filter(t=>t.type!==7);p.tasks=[]
  const item=p.reminders.find(t=>t.type===19)
  Object.assign(item,{on:true,time:'13:15',days:'1234567'});save()
  return timerList[0].ref
 })
 assert.ok(ref)
 await show(0,ref,19)
 await screen('mood')
 assert.equal(await run(()=>p.tasks.length),0)
 await click('pickDuo:music')
 assert.deepEqual(await run(()=>[duolingoOpened,p.tasks.map(t=>[t.subject,t.time,t.remind]),timerList.map(t=>[t.type,t.skip])]),[1,[['music','13:15',false]],[[19,today]]])
 await run(()=>{p.tasks=[];delete p.returnLesson;save()})
 await show(2,ref,19);await click('hide');await show(0,ref,19)
 await click('laterHour:mood'+ref)
 assert.deepEqual(await run(()=>[p.tasks.map(t=>[t.subject,t.time]),timerList.map(t=>[t.type,t.skip||''])]),[[['','14:15']],[[19,today],[19,'']]])
 const next=await run(()=>{extraTime+=3600001;return p.tasks[0]})
 await run(o=>openNotice('19',o.id,o.snoozeAt,3),next)
 await click('confirmAction')
 assert.deepEqual(await run(()=>[p.tasks[0].state,timerList.map(o=>[o.type,o.skip])]),['skip',[[19,today]]])
}
async function stale({run,show,click,submit,page}){
 await show(3,'task010',11)
 assert.equal(await run(()=>zHidden()),true)
 await show(3,'task010',12)
 await run(()=>p.tasks[0].time='13:16')
 await click('confirmAction')
 assert.equal(await run(()=>p.tasks[0].state),'todo')
 await show(2)
 await run(()=>{p.reminders.at(-1).on=false})
 await submit('laterReview')
 assert.equal(await run(()=>p.tasks.length),1)
 await run(()=>{
  p.tasks[0].time='13:15';go('chat');draft='Незаконченный текст';render();save()
 })
 await show(3,'task010',12)
 assert.deepEqual(await run(()=>[draft,zHidden(),waitingNotices[0].action]),['Незаконченный текст',true,3])
 await run(()=>{draft='';go('agenda');resumeNotices()})
 assert.match(await page.innerText('#sheetTitle'),/Пропустить/)
 await run(()=>{extraTime+=4*3600000})
 await click('confirmAction')
 assert.equal(await run(()=>p.tasks[0].state),'todo')
}
async function changeByChat({run,click,submit,send,page,screen,chat}){
 await run(()=>{p.tasks[0].time='16:00';save()})
 await chat();await send('Перенеси математику на час')
 assert.equal(await page.inputValue('#laterReview [name=when]'),'17:00')
 await click('hide')
 assert.equal(await page.inputValue('#draft'),'Перенеси математику на час')
 await send('Риф, перенеси математику на семь вечера')
 await submit('laterReview')
 assert.deepEqual(await run(()=>[draft,p.tasks[0].time]),['','19:00'])
 await chat();await send('Отложи на пятнадцать минут')
 await screen('multiple')
 await click('pickChange:repeatdaily01')
 assert.equal(await page.inputValue('#laterReview [name=when]'),'13:30')
 await submit('laterReview')
 assert.equal(await run(()=>p.tasks.at(-1).repeatId),'daily01')
 await chat();await send('Сегодня пропущу шахматы')
 assert.equal(await run(()=>p.tasks.at(-1).state),'todo')
 await click('confirmAction')
 assert.deepEqual(await run(()=>[draft,p.tasks.at(-1).state,plannedTasks(shift(today(),1)).map(t=>t.subject)]),['','skip',['chess']])
 assert.deepEqual(await run(()=>['Я вчера пропустил урок','Не пропускай шахматы','Перенеси математику на завтра','А если пропустить шахматы?','Напомни через 15 минут позвонить','Перенеси шахматы на 26:75'].filter(s=>changeDayIntent(s))),[])
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390])for(const fn of [normal,conflicts,reviews,mood,stale,changeByChat]){
  await scenario(b,width,fn);console.log('PASS',width,fn.name)
 }}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
