'use strict'
// Confirm a complete message in the offline WebView, including actual plan,
// receipt and alarm state. A connected stub catches accidental AI requests.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')
const accounts={items:[{id:'local-test',type:'openai',name:'Тест'}],chat:'local-test',voice:'local-test'}
const phrase='Прошёл урок шахмат за десять минут и выпил 250 мл воды'
async function exercise(browser,width){
 const {page,click,field,submit,send,active,snap,errors}=await createApp(browser,{width,height:width===320?636:800,accounts})
 const run=f=>page.evaluate(f),ready=()=>page.locator('#sheet [data-act="saveReview"]').count()
 const inspect=async (name,large=false)=>{
  if(large)await run(()=>{
   const sizes=[...document.querySelectorAll('#sheet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [e,size] of sizes)e.style.setProperty('font-size',size*1.35+'px','important')
  })
  assert.equal(await run(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1),true)
  assert.doesNotMatch(await page.innerText('#sheet'),/undefined|null|NaN/)
  await snap('lesson-mixed-'+width+'-'+name)
 }
 const studyWater=()=>run(()=>[p.tasks.map(t=>[t.state,t.subject]),day().study,day().water||0,day().lessons?.length||0,timerList.map(t=>t.type)])
 const empty=[[['todo','chess']],{},0,0,[13]]
 try{
  await click('area:duo');await click('wizardNext');await click('subject:chess');await field('time','13:15');await submit('planPrefs');await click('acceptDay')
  const task=(await active()).tasks[0]
  await run(()=>go('chat'))
  await send(phrase);await inspect('review')
  assert.match(await page.innerText('#sheet'),/Отмечу урок из плана на 13:15/)
  assert.deepEqual(await studyWater(),empty)
  await click('adjustEvent:0')
  assert.equal(await page.inputValue('#lessonReport [name=linked]'),task.id)
  assert.equal(await page.inputValue('#lessonReport [name=minutes]'),'10')
  await inspect('edit')
  await field('minutes',7);await click('backReview');await click('hide')
  assert.deepEqual(await studyWater(),empty)
  assert.equal(await page.inputValue('#draft'),phrase)
  for(const text of [phrase,phrase.replace('десять','10'),phrase.replace(' и выпил','. Выпил'),phrase.replace(' и ',' '),
   'Выпила двести пятьдесят миллилитров воды и прошла урок шахмат за десять минут']){
   await send(text)
   assert.equal(await ready(),1,text)
   assert.deepEqual(await studyWater(),empty)
   await click('saveReview')
   assert.deepEqual(await studyWater(),[[['done','chess']],{chess:10},250,1,[]])
   const [count,lessonSource,changes,label]=await run(()=>[journalRows().filter(x=>x.category==='study').length,day().lessons[0].source,p.messages.at(-1).changes,p.messages.at(-1).logged])
   assert.equal(count,1);assert.equal(lessonSource,task.id);assert.equal(changes.length,2)
   assert.match(label,/Шахматы · 1 урок · 10 мин/);assert.match(label,/Вода · 250 мл/)
   if(text===phrase){
    await send(phrase);assert.equal(await ready(),0)
    await click('adjustEvent:0');assert.equal(await page.isChecked('#lessonReport [name=again]'),false)
    await submit('lessonReport');assert.equal(await page.locator('#lessonReport').count(),1)
    await click('hide')
    assert.deepEqual(await studyWater(),[[['done','chess']],{chess:10},250,1,[]])
   }
   await send('Отмени')
   assert.deepEqual(await studyWater(),empty);assert.deepEqual((await active()).tasks,[task])
  }
  await send('Уже занимался с утра')
  assert.equal(await page.inputValue('#lessonReport [name=lessonTopic]'),'')
  assert.equal(await page.inputValue('#lessonReport [name=minutes]'),'')
  await inspect('subject')
  await page.selectOption('#lessonReport [name=lessonTopic]','chess');await field('minutes',12)
  await submit('lessonReport')
  assert.deepEqual(await studyWater(),[[['done','chess']],{chess:12},0,1,[]])
  await send('Отмени')
  await send('Прошёл урок в Duolingo и выпил воды')
  assert.equal(await ready(),0)
  assert.match(await page.innerText('#sheet'),/Выбери предмет/)
  await inspect('clarify',true)
  await click('adjustEvent:0')
  await page.selectOption('[name=lessonTopic]','math')
  assert.match(await page.innerText('#linkInfo'),/Заменю «Шахматы» на «Математика»/)
  await field('minutes',9);await field('time','08:10');await submit('lessonReport')
  assert.equal(await ready(),0)
  await click('adjustEvent:1');await field('amount',300);await field('time','08:15');await submit('eventEdit')
  assert.match(await page.innerText('#sheet'),/заменю «Шахматы»/i)
  assert.deepEqual(await studyWater(),empty)
  await click('saveReview')
  assert.deepEqual(await studyWater(),[[['done','math']],{math:9},300,1,[]])
  assert.equal(await run(()=>day().lessons[0].time),'08:10')
  await send('Отмени');assert.deepEqual((await active()).tasks,[task])
  await send('Вчера прошёл урок шахмат и выпил 250 мл воды')
  await click('adjustEvent:0')
  await page.selectOption('#lessonReport [name=lessonDay]',await run(()=>today()))
  assert.equal(await page.inputValue('#lessonReport [name=linked]'),task.id)
  await submit('lessonReport');await click('saveReview')
  assert.deepEqual(await studyWater(),[[['done','chess']],{},0,0,[]])
  assert.equal(await run(()=>getDay(shift(today(),-1)).water),250)
  await send('Отмени');assert.deepEqual(await studyWater(),empty)
  await send('Прошёл урок шахмат за 10 минут и сделал что-то ещё')
  assert.equal(await ready(),0);assert.match(await page.innerText('#sheet'),/Не понял этот фрагмент/)
  await click('editReview');assert.match(await page.inputValue('#draft'),/сделал что-то/)
  await send('Прошёл два урока шахмат и выпил 250 мл воды')
  assert.equal(await ready(),0)
  await click('dropEvent:0');assert.equal(await ready(),1)
  await click('saveReview');assert.deepEqual(await studyWater(),[[['todo','chess']],{},250,0,[13]])
  await send('Отмени');assert.deepEqual(await studyWater(),empty)
  await send('Гулял полчаса, прошёл урок шахмат за пять минут, выпил чашку кофе, съел салат на 170 ккал и прошёл 8000 шагов')
  await click('saveReview')
  assert.deepEqual(await run(()=>[day().moves[0].minutes,day().study,day().coffee.length,day().food[0].k,day().steps,p.messages.at(-1).changes.length]),
   [30,{chess:5},1,170,8000,5])
  await send('Отмени')
  assert.deepEqual(await run(()=>[day().moves.length,day().coffee.length,day().food.length,day().steps||0]),[0,0,0,0])
  assert.deepEqual(await studyWater(),empty)
  // One archived habit and one new habit. Even a failure after creating
  // the new row must preserve the archive and its existing day mark.
  const beforeArchive=await run(()=>{
   const h=ensureHabit('vape');moveGoalToArchive('habits',h);day().habits[h.id]='yes';save()
   return [p.goalArchive,day().habits]
  })
  await send(phrase+' и покурил вейп и съел салат на 50000 ккал и выкурил две сигареты')
  const original=await run(()=>[p.habits.length,p.messages.length])
  await click('saveReview')
  assert.match(await page.innerText('#toast'),/Не сохранил/)
  assert.deepEqual(await studyWater(),empty)
  assert.deepEqual(await run(()=>[p.habits.length,p.messages.length,day().uses?.length||0]),[...original,0])
  assert.deepEqual(await run(()=>[p.goalArchive,day().habits]),beforeArchive)
  assert.deepEqual((await active()).goalArchive,beforeArchive[0])
  await click('adjustEvent:3');await field('amount',280);await submit('eventEdit')
  await click('saveReview');assert.equal(await run(()=>p.messages.at(-1).changes.length),5)
  await send('Отмени');assert.deepEqual(await studyWater(),empty)
  assert.deepEqual(await run(()=>[day().food.length,day().uses.length]),[0,0])
  assert.deepEqual(await run(()=>[p.goalArchive,day().habits]),beforeArchive)
  // Moving a task while reviewing must not save its companion entry either.
  await send(phrase);await run(()=>{p.tasks[0].time='14:10'})
  await click('saveReview');assert.equal(await ready(),0)
  assert.match(await page.innerText('#sheet'),/План изменился/)
  assert.deepEqual(await studyWater(),empty)
  await click('adjustEvent:0');await submit('lessonReport')
  await run(()=>{window.failSave=true});await click('saveReview')
  assert.equal(await page.isVisible('#writeProblem'),true)
  assert.deepEqual((await active()).tasks,[task])
  await run(()=>{window.failSave=false});await page.click('#retrySave')
  await page.reload();await run(()=>go('chat'))
  assert.deepEqual(await studyWater(),[[['done','chess']],{chess:10},250,1,[]])
  // Reject a stale receipt before removing any part, even for a reversed undo.
  await run(()=>{p.tasks[0].logged=8})
  await send('Отмени')
  assert.match(await page.innerText('#toast'),/Урок изменён/)
  assert.equal(await run(()=>day().water),250)
  await run(()=>{p.tasks[0].logged=10})
  await send('Отмени');assert.deepEqual(await studyWater(),empty)
  assert.deepEqual(await run(()=>[sent.length,duolingoOpened]),[0,0])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function repeat(browser){
 const {page,click,send,submit,active,errors}=await createApp(browser,{width:360,height:760,accounts})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>{
   p.reminders.push({type:7,on:true,id:'abc123456',subject:'chess',days:'1234567',name:'Шахматы',time:'13:15'})
   save();go('chat')
  })
  const original=(await active()).reminders
  await send(phrase)
  assert.match(await page.innerText('#sheet'),/13:15/)
  assert.equal(await run(()=>p.tasks.length),0)
  await click('hide')
  assert.equal((await active()).tasks.length,0)
  await send(phrase);await click('saveReview')
  assert.deepEqual(await run(()=>[plannedTasks(date).length,p.tasks.length,p.tasks[0].repeatId,p.tasks[0].state,day().study,day().water,timerList[0].skip]),
   [1,1,'abc123456','done',{chess:10},250,'2026-04-14'])
  await send('Отмени')
  assert.deepEqual(await run(()=>[p.tasks.length,plannedTasks(date)[0].projected,day().study,day().water||0,!!timerList[0].skip]),[0,true,{},0,false])
  await send('Прошёл урок шахмат за 10 минут');await submit('lessonReport')
  assert.deepEqual(await run(()=>[p.tasks.length,p.tasks[0].repeatId,p.tasks[0].state]),[1,'abc123456','done'])
  await send('Отмени');assert.equal((await active()).tasks.length,0)
  await send('Лучше английский');await click('switchLesson')
  assert.deepEqual(await run(()=>[p.tasks.length,plannedTasks(date).map(t=>t.subject),plannedTasks(shift(date,1)).map(t=>t.subject)]),[1,['eng'],['chess']])
  assert.deepEqual((await active()).reminders,original)
  await send('Прошёл урок английского за 15 минут и прошёл урок музыки за пять минут и выпил 200 мл воды')
  await click('saveReview')
  assert.deepEqual(await run(()=>[p.tasks.map(t=>t.state),day().study,day().water,day().lessons.length]),[['done','done'],{eng:15,music:5},200,2])
  await send('Отмени')
  assert.deepEqual(await run(()=>[p.tasks.length,p.tasks[0].state,p.tasks[0].subject,day().study,day().water||0]),[1,'todo','eng',{},0])
  assert.deepEqual(await run(()=>[sent.length,duolingoOpened]),[0,0])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  for(const width of [320,390]){await exercise(b,width);console.log('PASS mixed lesson review',width)}
  await repeat(b);console.log('PASS mixed and single lessons from repeating reminders')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
