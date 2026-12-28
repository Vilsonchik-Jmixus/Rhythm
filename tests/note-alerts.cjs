'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
const accounts={items:[{id:'slot',type:'openai',name:'Тест'}],chat:'slot'}
async function noteSignal(browser,w,large){
 const {page,errors,click,send,field,submit,snap,active}=await createApp(browser,{width:w,height:w===320?596:792,accounts,instant:'2026-04-14T20:31:00+03:00'})
 const run=f=>page.evaluate(f),goTo=t=>page.evaluate(t=>go(t),t)
 const snapshot=()=>run(()=>[p.notes,timerList,acks])
 const check=async name=>{
  if(large)await run(()=>{
   const pairs=[...document.querySelectorAll('#sheet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of pairs)el.style.setProperty('font-size',size*1.35+'px','important')
  })
  assert.doesNotMatch(await page.innerText('#sheet'),/undefined|NaN|null/)
  assert.equal(await run(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1),true)
  await snap('notes-'+name+'-'+w+(large?'-large':''))
 }
 try{
  await click('later')
  await run(()=>{
   window.acks=[];Ritm.reviewedNotice=(ref,due)=>acks.push([ref,due])
   p.notes.push(
    {day:shift(date,-2),id:'noteone',title:'Тренировка слуха',text:'Повторить ритм на слух',time:'09:15',reminder:date+'T21:15',pinned:true},
    {day:date,id:'notetwo',title:'Идея для проекта',text:'Показать прототип и записать вопросы',time:'16:00',reminder:date+'T21:15'},
    {day:date,id:'restored',title:'Глава о шахматах',text:'повторить материал',time:'12:00',savedReminder:shift(date,1)+'T17:00',reminder:''},
    {day:date,id:'muteditem',title:'Мой список покупок',text:'проверить',time:'13:10',reminder:date+'T23:15'},
    {day:date,id:'oldnote',title:'Вопросы к уроку',text:'задать',time:'08:15',reminder:date+'T09:00'})
   save();render()
  })
  const before=await snapshot()
  assert.equal(before[1].length,2)
  assert.doesNotMatch(JSON.stringify(before[1]),/Тренировка|Глава|Идея|ритм|Вопросы/)
  await goTo('chat')
  await send('Риф, найди заметку о шахматах')
  assert.equal(await page.inputValue('#queryNotes'),'шахматах')
  assert.match(await page.innerText('#noteList'),/Глава о шахматах/)
  assert.doesNotMatch(await page.innerText('#noteList'),/Идея для проекта/)
  await click('hide')
  await send('Покажи мои напоминания')
  assert.match(await page.innerText('#sheet'),/Напоминания о заметках/)
  await click('noteAlerts')
  assert.equal(await page.locator('#sheet [data-act^="noteSignal:"]:visible').count(),4)
  assert.match(await page.innerText('#sheet'),/Выключены после переноса/)
  await check('list')
  await click('noteSignal:noteone');await check('open')
  await click('deferNote:noteone')
  await field('when','2026-04-14T23:05')
  assert.equal(await page.isDisabled('#noteSignalEdit button.action'),true)
  await click('hide')
  assert.deepEqual(await snapshot(),before)
  await send('Мои заметки с напоминаниями')
  await click('noteSignal:restored');await click('note:restored')
  await click('restoreNoteTime:restored')
  assert.equal(await page.inputValue('#noteEdit [name=reminder]'),'2026-04-15T17:00')
  await click('hide')
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual((await active()).messages,[])
  const due=await run(()=>{extraTime+=45*60000;return window.notesDue=+new Date('2026-04-14T21:15')})
  await run(()=>window.openNotice('16','noteone',notesDue,2))
  assert.equal(await page.inputValue('#noteSignalEdit [name=when]'),'2026-04-15T08:00')
  assert.match(await page.innerText('#sheet'),/тихие часы/)
  await check('delay')
  await click('hide')
  assert.deepEqual((await snapshot())[0],before[0])
  assert.deepEqual(await run(()=>acks),[])
  await run(()=>window.openNotice('16','noteone',notesDue,2))
  await submit('noteSignalEdit')
  const [after,alarms,acks]=await snapshot()
  assert.deepEqual(after[0],{...before[0][0],reminder:'2026-04-15T08:00'})
  assert.deepEqual(after.slice(1),before[0].slice(1))
  assert.deepEqual(acks,[['noteone',due]])
  assert.deepEqual(alarms.map(t=>[t.type,t.ref,t.date,t.time]),[[16,'noteone','2026-04-15','08:00']])
  await run(()=>window.openNotice('16','noteone',notesDue,3))
  assert.equal(await page.isVisible('#sheet'),false)
  await run(()=>window.openNotice('16','notetwo',notesDue,3))
  await check('stop')
  await submit('noteSignalEdit')
  assert.equal((await active()).notes[1].reminder,'')
  assert.equal((await active()).notes[1].text,before[0][1].text)
  assert.deepEqual(await run(()=>window.acks),[['noteone',due],['notetwo',due]])
  await run(()=>{extraTime+=11*3600000;window.openNotice('16','noteone',notesDue,3)})
  assert.equal(await page.isVisible('#sheet'),false)
  await run(()=>window.openNotice('16','noteone',noteWhen(p.notes[0]),1))
  assert.equal(await page.inputValue('#noteEdit [name=text]'),before[0][0].text)
  assert.equal(await page.inputValue('#noteEdit [name=day]'),before[0][0].day)
  await click('hide')
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function staleDay(browser){
 const {page,click,errors,field,submit,active}=await createApp(browser,{accounts})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  const [selected,current,habit]=await run(()=>{
   date=shift(today(),-2)
   p.habits.push({id:'testhabit',name:'Чтение'})
   p.notes.push({day:date,id:'notex',title:'План',text:'Завершить обзор',time:'09:00',reminder:today()+'T09:15'})
   save();go('journal')
   noteSignalDraft(p.notes[0])
   window.firstDue=noteWhen(p.notes[0])
   return [date,today(),p.habits[0].id]
  })
  await field('when','2026-04-14T16:00')
  await run(()=>{extraTime+=6*60000;openNotice('16','notex',firstDue,3)})
  assert.equal(await run(()=>waitingNotices.length),1)
  await submit('noteSignalEdit')
  for(let i=0;i<30&&await run(()=>!!waitingNotices.length);i++)await page.waitForTimeout(70)
  assert.equal(await run(()=>waitingNotices.length),0)
  assert.deepEqual(await run(()=>[date,prevToday,tab]),[selected,current,'journal'])
  for(const a of [0,1,2,3]){
   await page.evaluate(a=>openNotice('16','notex',firstDue,a),a)
   assert.deepEqual(await run(()=>[date,prevToday,tab]),[selected,current,'journal'])
   assert.equal(await page.isVisible('#sheet'),false)
  }
  await run(()=>go('goals'))
  await click('habit:'+habit);await click('mark:'+habit+':no')
  const profile=await active()
  assert.equal(profile.days[selected].habits[habit],'no')
  assert.equal(profile.days[current]?.habits?.[habit],undefined)
  assert.equal(profile.notes[0].reminder,'2026-04-14T16:00')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function edgeCases(browser){
 const {page,click,errors,field,submit,active}=await createApp(browser,{accounts,access:false})
 const run=f=>page.evaluate(f)
 try{
  await click('later');await click('note');await field('text','Подготовить заметки')
  await field('reminder','2026-04-14T11:00');await submit('noteEdit')
  assert.equal(await run(()=>permitCalls),1)
  await run(()=>noteSignalDraft(p.notes[0]))
  await field('when','2026-04-14T12:00')
  await run(()=>{p.notes[0].reminder=date+'T15:00';save()})
  await submit('noteSignalEdit')
  assert.equal((await active()).notes[0].reminder,'2026-04-14T15:00')
  await click('hide')
  await run(()=>{noteSignalDraft(p.notes[0],true);$('noteSignalEdit').item.profile='different'})
  await submit('noteSignalEdit')
  assert.equal((await active()).notes[0].reminder,'2026-04-14T15:00')
  await click('hide')
  await run(()=>noteSignalDraft(p.notes[0]))
  await field('when','2026-04-14T16:00');await submit('noteSignalEdit')
  assert.equal((await active()).notes[0].reminder,'2026-04-14T16:00')
  assert.equal(await run(()=>permitCalls),2)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  for(const w of [320,390])for(const large of [false,true]){
   await noteSignal(b,w,large);console.log('PASS notes',w,large?'135%':'100%')
  }
  await staleDay(b);console.log('PASS stale and queued note actions preserve selected journal date')
  await edgeCases(b);console.log('PASS stale form, separate profile and notification permissions')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
