'use strict'
const assert=require('node:assert/strict')
const {createApp,launch}=require('./webview.cjs')

async function exercise(browser,width,large){
 const {page,errors,click,field,submit,snap,active}=await createApp(browser,{width,height:width===320?627:792,access:false})
 const run=f=>page.evaluate(f)
 const check=async name=>{
  const problems=await page.evaluate(enlarge=>{
   const host=$('sheet'),issues=[]
   if(enlarge){
    const sizes=[...host.querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [el,size] of sizes){el.style.setProperty('font-size',size*1.35+'px','important');el.dataset.scaled='1'}
   }
   if(host.scrollWidth>host.clientWidth+1)issues.push(host.id)
   for(const el of host.querySelectorAll('button,h2,h3,small,label,p,.project-status,summary,select,input')){
    const rect=el.getBoundingClientRect()
    if(rect.width&&(rect.left< -2||rect.right>innerWidth+2||el.tagName==='BUTTON'&&el.scrollWidth>el.clientWidth+2))
     issues.push(el.dataset.act||el.className||el.tagName)
   }
   return issues
  },large)
  assert.deepEqual(problems,[],name)
  await snap('project-'+width+(large?'-135-':'-')+name)
 }
 try{
  await click('later')
  await run(()=>{
   p.routine.time='13:15'
   p.dayPlans[date]={busy:[[795,825]]}
   p.tasks.push({id:'scheduled',day:date,time:'13:45',mins:10,kind:'duo',subject:'eng',state:'todo',title:'Английский',remind:false})
   p.visits.push({id:'visit1',when:date+'T13:55',title:'Встреча',mins:20,lead:0,muted:true})
   save();go('study')
  })
  const before=await active(),notifications=await run(()=>timerList)
  await click('projectList');await click('projectNew')
  assert.equal(await page.inputValue('#myProject [name=deadline]'),'')
  assert.equal(await page.locator('.deadline-clear').isVisible(),false)
  await field('title','Приложение для учёбы')
  await field('goal','Прототип формы входа')
  await field('deadline','2026-04-13')
  await check('form')
  await submit('myProject')
  const created=await active(),x=created.workProjects[0],id=x.id
  assert.equal(x.deadline,'2026-04-13')
  assert.deepEqual(created,{...before,workProjects:[x]})
  assert.match(await page.innerText('.project-status'),/Срок был вчера · 13 апреля/)
  assert.match(await page.innerText('.project-card'),/продолжить в своём темпе/)
  assert.equal(await page.innerText('.project-idea h3'),'Набросать форму входа')
  await check('late')
  await click('projectSuggestion:'+id)
  assert.deepEqual(await run(()=>Object.fromEntries(new FormData($('taskEdit')))),{
   title:'Набросать форму входа',projectId:id,detail:'Обозначь поля логина и пароля и кнопку входа. Для начала хватит эскиза.',
   day:'2026-04-14',time:'14:20',mins:'15'
  })
  assert.equal(await page.isChecked('#taskEdit [name=remind]'),false)
  assert.equal(await page.isChecked('#taskEdit [name=pin]'),false)
  assert.deepEqual(await active(),created)
  await check('draft')
  await click('hide')
  assert.deepEqual(await active(),created)
  await click('projectList')
  assert.match(await page.innerText('#sheet'),/Срок был вчера/)
  await click('projectView:'+id);await click('projectStep:'+id)
  assert.equal(await page.inputValue('#taskEdit [name=title]'),'')
  assert.equal(await page.isChecked('#taskEdit [name=remind]'),false)
  await click('hide')
  await click('projectList');await click('projectView:'+id);await click('projectSuggestion:'+id)
  await field('title','Эскиз входа');await field('time','14:30');await field('mins',7)
  await submit('taskEdit')
  const planned=await active(),task=planned.tasks.at(-1)
  assert.deepEqual(planned.tasks.slice(0,-1),before.tasks)
  assert.deepEqual(planned.dayPlans,before.dayPlans)
  assert.deepEqual(planned.visits,before.visits)
  assert.deepEqual(planned.workProjects,created.workProjects)
  assert.deepEqual([task.projectId,task.title,task.mins,task.time,task.remind,task.pin],[id,'Эскиз входа',7,'14:30',false,false])
  assert.deepEqual(await run(()=>[timerList,permitCalls,sent]),[notifications,0,[]])
  await click('projectList');await click('projectView:'+id)
  assert.equal(await page.locator('.project-idea').count(),0)
  await click('projectToggle:'+id)
  assert.equal((await active()).workProjects[0].done,false)
  await run(()=>extraTime+=6*3600000)
  await click('task:'+task.id);await click('completeTask:'+task.id)
  await field('mins',7);await submit('finishTask')
  await click('projectList');await click('projectView:'+id)
  assert.equal(await page.innerText('.project-idea h3'),'Продумать пустые поля')
  assert.match(await page.innerText('#sheet'),/7 мин/)
  await click('projectEdit:'+id)
  await click('clearProjectDeadline')
  assert.equal(await page.inputValue('#myProject [name=deadline]'),'')
  assert.equal((await active()).workProjects[0].deadline,'2026-04-13')
  await run(()=>{window.previousConfirm=window.confirm;window.confirm=()=>false})
  await click('projectList')
  assert.equal(await page.isVisible('#myProject'),true)
  await run(()=>window.confirm=previousConfirm)
  await submit('myProject')
  assert.equal(Object.hasOwn((await active()).workProjects[0],'deadline'),false)
  assert.equal(await page.locator('.project-status').count(),0)
  await click('projectEdit:'+id);await field('deadline','2026-04-15');await submit('myProject')
  assert.match(await page.innerText('.project-status'),/Срок завтра · 15 апреля/)
  await check('next')
  await click('projectEdit:'+id);await field('deadline','2026-04-12');await submit('myProject')
  await click('projectToggle:'+id)
  assert.equal((await active()).workProjects[0].done,true)
  assert.equal(await page.innerText('.project-status'),'Проект завершён')
  assert.doesNotMatch(await page.innerText('#sheet'),/назад|Срок был|опозд|просроч/i)
  assert.match(await page.innerText('#sheet'),/Плановый срок · 12 апреля/)
  assert.equal(await page.locator('[data-act^="projectSuggestion:"],[data-act^="projectStep:"]').count(),0)
  await check('done')
  await click('projectList');await page.locator('summary').filter({hasText:'Завершённые'}).click()
  await click('projectView:'+id);await click('projectToggle:'+id)
  assert.match(await page.innerText('.project-status'),/Срок был 2 дня назад/)
  assert.deepEqual(await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false).workProjects),(await active()).workProjects)
  await page.reload();await run(()=>go('study'));await click('projectList');await click('projectView:'+id)
  assert.match(await page.innerText('.project-status'),/Срок был 2 дня назад/)
  assert.deepEqual(await run(()=>[sent,permitCalls,p.messages]),[[],0,[]])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function compatibility(browser){
 const {page,errors,active,click}=await createApp(browser,{width:320,height:627})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>{
   p.workProjects=[{id:'legacy',title:'Сайт <button> & "план"',goal:'Первый экран',done:false}]
   save();go('study')
  })
  const before=await active()
  assert.deepEqual(await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false).workProjects),before.workProjects)
  assert.deepEqual(await run(()=>[-21,-11,-1,0,1,2,5,21].map(n=>projectDeadline({deadline:shift(today(),n)}).label)),
   ['Срок был 21 день назад','Срок был 11 дней назад','Срок был вчера','Срок сегодня','Срок завтра','Срок через 2 дня','Срок через 5 дней','Срок через 21 день'])
  assert.match(await run(()=>projectDeadline({deadline:'2027-01-03'}).exact),/2027/)
  assert.equal(await run(()=>['2026-02-29','2026-13-01','1899-12-31','2100-01-01','bad',[]].every(deadline=>{
   try{const u=JSON.parse(JSON.stringify(p));u.workProjects[0].deadline=deadline;restoreProfile(u,false);return false}catch{return true}
  })),true)
  await click('projectList');await click('projectView:legacy')
  assert.equal(await page.innerText('#sheetTitle'),before.workProjects[0].title)
  assert.equal(await page.locator('#sheetTitle button,.project-status').count(),0)
  assert.equal(await page.innerText('.project-idea h3'),'Набросать первый экран')
  await click('projectEdit:legacy')
  await run(()=>saveProject($('myProject'),{title:'Изменено',goal:'',deadline:'2026-04-31'}))
  assert.equal(await page.isVisible('#myProject'),true)
  assert.deepEqual(await active(),before)
  await click('projectList')
  await page.getByText('Идеи для практики',{exact:true}).click()
  await click('projectView:idea1')
  await click('projectSuggestion:idea1')
  assert.equal(await page.inputValue('#taskEdit [name=projectId]'),'idea1')
  assert.equal(await page.inputValue('#taskEdit [name=title]'),'Подобрать три пары слов')
  assert.equal(await page.isChecked('#taskEdit [name=remind]'),false)
  await click('hide')
  assert.deepEqual(await active(),before)
  await run(()=>{p.dayPlans[date]={busy:[[0,1440]]};save()})
  const busy=await active()
  await click('projectList');await click('projectView:legacy');await click('projectSuggestion:legacy')
  assert.match(await page.innerText('#toast'),/свободного окна/)
  await click('hide')
  assert.deepEqual(await active(),busy)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  for(const [width,large] of [[320,false],[390,false],[320,true],[390,true]]){
   await exercise(browser,width,large)
   console.log('PASS project-deadline',width,large?'135%':'100%')
  }
  await compatibility(browser)
  console.log('PASS legacy projects, transfers, template ideas and occupied day')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
