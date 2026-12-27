'use strict'
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function migration(browser){
 const {page,errors,click,field,submit,active}=await createApp(browser)
 const run=fn=>page.evaluate(fn)
 try{
  await click('later')
  // An old custom goal can share a name with a built-in subject. Overlapping totals stay separate.
  await run(()=>{
   const u=fresh('Старый профиль');u.ready3=true;u.v2=1
   u.studies=[{id:'mymath',name:'Математика',goal:10},{id:'myeng',name:'Английский',goal:15}]
   u.habits=[{id:'oldhabit',name:'Открыть книгу'}]
   u.days[today()]={food:[],moves:[],habits:{oldhabit:'yes',removed:'skip'},study:{mymath:9,myeng:6,eng:7,lost:11},
    lessons:[{id:'lesson1',source:'timer',topic:'mymath',amount:9,time:'08:15'}]}
   db.users.push(restoreProfile(u,false));login(u.id);go('study')
  })
  assert.deepEqual(await run(()=>day().study),{math:9,myeng:6,eng:7,lost:11})
  assert.equal(await run(()=>day().lessons[0].topic),'math')
  assert.equal(await run(()=>weeklyStats().metrics.study.sum),33)
  assert.equal(await run(()=>studyTitles().myeng),'Английский · своя цель')
  assert.equal(await run(()=>studyTitles(true).lost),undefined)
  assert.equal((await active()).goalArchive,undefined)
  await run(()=>go('journal'))
  assert.match(await page.innerText('.timeline'),/Привычка без названия/)
  assert.equal(await page.locator('.journal-entry[data-act="missingGoal:studies"]').count(),1)
  await click('missingGoal:habits')
  assert.equal(await page.locator('[data-act^="restoreHabit:"]').count(),0)
  await click('hide')
  await run(()=>go('study'));await click('edit:math');await click('archive:math')
  await run(()=>go('goals'));await click('edit:oldhabit');await click('archive:oldhabit')
  const archived=await active()
  const malformed=await run(()=>{
   const wrong=JSON.parse(JSON.stringify(p))
   wrong.goalArchive.studies.push({...wrong.goalArchive.studies[0]},{...wrong.studies[0]})
   wrong.goalArchive.habits.push({...wrong.goalArchive.habits[0]})
   let refused=false
   try{restoreProfile(wrong,false)}catch{refused=true}
   normalizeGoalArchive(wrong)
   return [refused,wrong.goalArchive]
  })
  assert.deepEqual(malformed,[true,archived.goalArchive])
  await run(()=>{
   const copy=JSON.parse(JSON.stringify(p))
   copy.id=uid();copy.name='Перенос'
   db.users.push(restoreProfile(copy,false));login(copy.id);go('study')
  })
  await page.reload()
  assert.deepEqual((await active()).goalArchive,archived.goalArchive)
  assert.deepEqual((await active()).days,archived.days)
  assert.equal(await run(()=>weeklyStats().subjects.filter(t=>t.id==='math'&&t.mins===9).length),1)
  await run(()=>go('study'));await click('newStudy')
  await field('title','Mathematics');await field('goal',35);await submit('goal')
  assert.deepEqual((await active()).studies.filter(t=>t.id==='math'),[{id:'math',name:'Математика',goal:35}])
  await run(()=>go('goals'));await click('edit');await field('title','Открыть книгу');await submit('goal')
  assert.deepEqual((await active()).habits,[{id:'oldhabit',name:'Открыть книгу'}])
  assert.deepEqual((await active()).days,archived.days)
  assert.equal((await active()).goalArchive,undefined)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function linkedGoals(browser){
 const {page,errors,click,field,submit,active}=await createApp(browser)
 const run=fn=>page.evaluate(fn)
 try{
  await click('later')
  await run(()=>{
   p.studies.push({id:'chess',name:'Шахматы',goal:15},{id:'dev',name:'Программирование',goal:25})
   p.tasks.push({id:'lesson',kind:'duo',subject:'chess',title:'Шахматы',state:'todo',day:date,time:'11:00',mins:10,remind:true})
   day().study.chess=7;save();go('study')
  })
  const before=await active(),notifications=await run(()=>timerList)
  await click('edit:chess');await click('archive:chess')
  assert.equal(await page.inputValue('#focus [name=topic]'),'chess')
  assert.equal(await page.locator('#focus option[value=chess]').count(),1)
  assert.equal(await page.locator('#page [data-act="edit:chess"]').count(),0)
  assert.deepEqual((await active()).tasks,before.tasks)
  assert.deepEqual(await run(()=>timerList),notifications)
  assert.equal(await run(()=>studyTitles().chess),undefined)
  await click('studyCoach')
  assert.equal(await page.inputValue('#practicePrompt [name=topic]'),'chess')
  await submit('practicePrompt')
  assert.match(await page.inputValue('#draft'),/Шахматы/)
  await run(()=>{draft='';coachDraft=false;go('study')})
  await submit('focus')
  assert.equal((await active()).focus.id,'chess')
  assert.equal(await run(()=>focusTitle()),'Шахматы')
  await click('cancelFocus')
  await run(()=>{p.tasks[0].state='skip';save();render()})
  assert.equal(await page.locator('#focus option[value=chess]').count(),0)
  await click('studyCoach')
  assert.equal(await page.locator('#practicePrompt option[value=chess]').count(),0)
  await click('hide')
  assert.equal((await active()).studies.length,1)
  await click('edit:dev');await click('archive:dev')
  await run(()=>profileForm())
  await field('dev',35)
  await submit('profileEdit')
  assert.deepEqual((await active()).studies,[{id:'dev',name:'Программирование',goal:35}])
  assert.equal((await active()).goalArchive.studies[0].id,'chess')
  const smoke=await run(()=>{
   const h=ensureHabit('smoke');day().habits[h.id]='yes';save();go('goals');return h.id
  })
  await click('edit:'+smoke);await click('archive:'+smoke)
  assert.equal(await run(()=>cleanDay(day(),'smoke')),true)
  assert.equal(await run(()=>ensureHabit('smoke').id),smoke)
  assert.equal(await run(()=>p.habits.length),0)
  await run(()=>{
   const yesterday=shift(date,-1)
   const t={day:date,id:'habit1',kind:'habit',route:'habit',state:'todo',habitId:habitBy('smoke').id,title:'Без сигарет',time:'10:00',mins:5}
   p.tasks.push(t)
   day(yesterday).uses=[{id:'use001',kind:'smoke',unit:'cigs',n:1,at:yesterday+'T08:00'}]
   finishTask(t,0,'',null,true,yesterday)
  })
  assert.deepEqual(await run(()=>[p.tasks[1].state,p.habits.length,p.goalArchive.habits.length]),['todo',0,1])
  await run(()=>{
   const yesterday=shift(date,-1)
   day(yesterday).uses=[]
   finishTask(p.tasks[1],0,'',null,true,yesterday)
  })
  assert.deepEqual((await active()).habits.map(h=>h.id),[smoke])
  assert.equal(await run(()=>cleanDay(day(shift(date,-1)),'smoke')),true)
  assert.equal((await active()).tasks.length,2)
  assert.equal((await active()).goalArchive.habits,undefined)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function exercise(browser,width){
 const {page,errors,dialogs,click,field,submit,active,read,snap}=await createApp(browser,{
  width,height:width===320?627:792,accounts:{items:[{id:'fake',type:'openai',name:'Test'}],chat:'fake'}
 })
 const run=fn=>page.evaluate(fn)
 const goTo=tab=>page.evaluate(tab=>go(tab),tab)
 const archive=async id=>{await click('edit:'+id);await click('archive:'+id)}
 const shot=async label=>{
  const problems=await run(()=>{
   const host=$('shade').hidden?$('shell'):$('sheet'),bad=[]
   if(host.scrollWidth>host.clientWidth+1)bad.push(host.id)
   for(const node of host.querySelectorAll('button,h2,h3,b,label')){
    const box=node.getBoundingClientRect()
    if(box.width&&(box.left< -2||box.right>innerWidth+2||node.scrollWidth>node.clientWidth+2))
     bad.push(node.dataset.act||node.textContent.slice(0,40))
   }
   return bad
  })
  assert.deepEqual(problems,[],label)
  await snap('goal-archive-'+width+'-'+label)
 }
 const discardConfirmation=async()=>{
  await run(()=>{window.acceptedConfirm=window.confirm;window.confirm=()=>false})
  try{await submit('goal')}finally{await run(()=>{window.confirm=window.acceptedConfirm;delete window.acceptedConfirm})}
 }
 try{
  await click('later')
  const id=(await active()).id,notices=await run(()=>timerList)
  const title='Испанский',label='Прочитать 10 страниц'
  await goTo('study');await click('newStudy')
  await field('title',title);await field('goal',25);await submit('goal')
  const subject=(await active()).studies[0].id
  await click('minutes:'+subject);await field('minutes',17);await submit('study')
  await page.selectOption('#focus [name=topic]',subject)
  await submit('focus');await archive(subject)
  assert.equal((await active()).studies[0].id,subject)
  await click('hide');await click('cancelFocus')
  await goTo('goals');await click('edit')
  await field('title',label);await submit('goal')
  const habit=(await active()).habits[0].id
  await click('habit:'+habit);await click('mark:'+habit+':yes')
  await run(()=>{
   const y=day(shift(date,-1)),old=day(shift(date,-8))
   y.study[p.studies[0].id]=13;y.habits[p.habits[0].id]='no'
   old.study[p.studies[0].id]=40;old.habits[p.habits[0].id]='skip'
   save()
  })
  const baseline=await active()
  await archive(habit)
  assert.deepEqual((await active()).habits,[])
  assert(!(await page.innerText('#page')).includes(label))
  await goTo('study');await archive(subject)
  const archived=await active()
  assert.deepEqual(archived.studies,[])
  assert.deepEqual(archived.goalArchive,{habits:baseline.habits,studies:baseline.studies})
  assert.deepEqual(archived.days,baseline.days)
  assert(!(await page.innerText('#page')).includes(title))
  assert.equal(await page.locator('#focus option[value="'+subject+'"]').count(),0)
  assert.deepEqual(await run(()=>weeklyStats().subjects),[{id:subject,title,mins:30}])
  assert.equal(await run(()=>weeklyStats().metrics.study.sum),30)
  assert(!(await run(()=>weekText(weeklyStats()))).includes(title))
  assert.equal(await run(()=>studyTitles()[p.goalArchive.studies[0].id]),undefined)
  await click('studyCoach')
  assert(!(await page.textContent('#sheet')).includes(title));await click('hide')
  await run(()=>survey())
  assert(!(await page.textContent('#sheet')).includes(label));await click('hide')
  await page.reload();await goTo('journal')
  const records=await run(()=>journalRows())
  assert.equal(records.filter(x=>x.title===title&&x.text.includes('17 мин')).length,1)
  assert.equal(records.filter(x=>x.title===label&&x.text.includes('Получилось')).length,1)
  await shot('journal')
  await click('week')
  assert.match(await page.textContent('#sheet'),/Испанский30 мин/)
  assert.match(await page.textContent('#sheet'),/Прочитать 10 страниц.*1 из 2/)
  await page.locator('[data-act="archivedHabit:'+habit+'"]').last().scrollIntoViewIfNeeded()
  await shot('week')
  await click('archivedHabit:'+habit)
  assert.match(await page.textContent('#sheet'),/Получилось/)
  assert.match(await page.textContent('#sheet'),/Сегодня нет/)
  assert.match(await page.textContent('#sheet'),/Пропуск/)
  await shot('habit-history')
  await click('journalDay:'+await run(()=>shift(today(),-1)))
  assert.match(await page.innerText('.timeline'),/13 мин/)
  assert.match(await page.innerText('.timeline'),/Сегодня нет/)
  await click('archivedStudy:'+subject)
  assert.match(await page.textContent('#sheet'),/40 мин/)
  await shot('study-history')
  await click('goalArchive:studies');await shot('list');await click('hide')
  await run(()=>{date=today();go('chat');draft='Идея для отдыха';prepare()})
  const context=await run(()=>JSON.stringify($('sheet').contextData))
  assert(!context.includes(title)&&!context.includes(label))
  await click('hide')
  await run(()=>{
   const other=fresh('Другой профиль');other.ready3=true;db.users.push(other);login(other.id)
  })
  assert.equal((await active()).goalArchive,undefined)
  assert.equal(await run(()=>archivedGoals('studies').length+archivedGoals('habits').length),0)
  await page.evaluate(id=>login(id),id)
  await goTo('study');await click('newStudy')
  await field('title',' ИСПАНСКИЙ ');await field('goal',30)
  await discardConfirmation()
  assert.equal((await active()).studies.length,0)
  assert.equal((await active()).goalArchive.studies[0].id,subject)
  await submit('goal')
  assert.deepEqual((await active()).studies,[{id:subject,name:title,goal:30}])
  assert.match(await page.innerText('#page'),/17 из 30 мин/)
  await click('newStudy');await field('title','испанский');await field('goal',30);await submit('goal')
  assert.equal((await active()).studies.length,1)
  await goTo('goals');await click('edit');await field('title',' прочитать  10 СТРАНИЦ ')
  await discardConfirmation()
  assert.equal((await active()).habits.length,0)
  await submit('goal')
  assert.deepEqual((await active()).habits,baseline.habits)
  assert.match(await page.innerText('#page'),/Получилось/)
  await click('habitPicker');await click('edit');await field('title',label);await submit('goal')
  assert.equal((await active()).habits.length,1)
  await click('hide')
  // Restore directly from each archive, again keeping the same IDs and diary.
  await archive(habit);await click('goalArchive:habits')
  await click('archivedHabit:'+habit);await click('restoreHabit:'+habit)
  await goTo('study');await archive(subject);await click('goalArchive:studies')
  await click('archivedStudy:'+subject);await click('restoreStudy:'+subject)
  const restored=await active()
  assert.equal(restored.goalArchive,undefined)
  assert.deepEqual(restored.days,baseline.days)
  assert.deepEqual(restored.habits,baseline.habits)
  assert.deepEqual(restored.studies,[{id:subject,name:title,goal:30}])
  assert.deepEqual(restored.tasks,baseline.tasks)
  assert.deepEqual(restored.messages,baseline.messages)
  assert.deepEqual(restored.reminders,baseline.reminders)
  assert.deepEqual(await run(()=>timerList),notices)
  assert.deepEqual(await run(()=>sent),[])
  assert.equal((await read()).users.length,2)
  assert(dialogs.some(t=>t.includes('Вернуть вместе с историей')))
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{
  for(const width of [320,390]){
   await exercise(browser,width)
   console.log('PASS goal-archive',width)
  }
  await migration(browser)
  console.log('PASS goal-archive old data and transfer')
  await linkedGoals(browser)
  console.log('PASS goal-archive active lesson, profile, and habit task')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
