'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function run(){
 const browser=await launch()
 try{
  const {page,click,field,submit,active,read,errors}=await createApp(browser,{access:false})
  const js=fn=>page.evaluate(fn)
  await click('later')
  await js(()=>{
   p.name='Утро & вечер';p.lessonTime='19:15'
   Object.assign(p,{autoWatch:true,autoBalance:true,coachAI:true,dialogue:true,voiceConsent:'fake',balance:63})
   p.visits.push({id:uid(),title:'Обследование',lead:30,when:today()+'T16:00',mins:30,done:false})
   p.tasks.push({id:uid(),day:today(),time:'16:45',title:'Проект «А & Б»',kind:'project',state:'todo',mins:15,remind:true})
   p.notes.push({id:uid(),day:today(),time:'08:15',title:'Моё <важное>',text:'x > y & «А»',reminder:today()+'T17:00'})
   p.personalSteps={vape:'Прогулка «<10 минут» & стакан воды'}
   p.goalArchive={studies:[{id:'course12',name:'Английские идиомы',goal:5}],habits:[{id:'book5',name:'Глава из книги'}]}
   p.reminders[0].on=true
   p.reminders.find(r=>r.type===8).on=true
   p.messages.push({id:uid(),date:today(),text:'Сегодня отметил',logged:'Проект <А & Б>',local:true})
   day().sleep=7
   day().food.push({id:uid(),title:'Плов',...servingMath({items:[],total:{k:1200},mode:'weight',portion:250,output:800})})
   save()
   window.oldData=JSON.stringify(p)
   window.erased=[]
   Ritm.erasePhoto=s=>erased.push(s)
   Ritm.transfer=(id,pass,restore)=>{if(restore&&pass.length>=10)transferResult(id,oldData)}
  })
  const before=await active()
  await js(()=>backup(true))
  await field('password','test-copy-1234')
  assert.equal(await page.isChecked('#recover [name=resumeReminders]'),false)
  await submit('recover')
  const muted=await active()
  assert.notEqual(muted.id,before.id)
  assert.equal(muted.name,'Утро & вечер · копия 1')
  assert.equal(await js(()=>profileCallName(p)),'Утро & вечер')
  assert.equal(muted.lessonTime,'19:15')
  assert.equal((await read()).users.length,2)
  assert.equal(muted.notes[0].text,'x > y & «А»')
  assert.equal(muted.notes[0].savedReminder,before.notes[0].reminder)
  assert.equal(muted.notes[0].reminder,'')
  assert.equal(muted.tasks[0].remind,false)
  assert.deepEqual(muted.personalSteps,before.personalSteps)
  assert.deepEqual(muted.goalArchive,before.goalArchive)
  assert.deepEqual(await js(()=>[day().food[0].batch.output,day().food[0].k]),[800,375])
  assert.equal(muted.visits[0].muted,true)
  assert.deepEqual(await js(()=>[timerList,permitCalls]),[[],0])
  for(const field of ['autoWatch','autoBalance','coachAI','dialogue','voiceConsent','balance'])assert(!muted[field])
  await js(()=>{go('journal');noteEditor(p.notes[0])})
  await click('restoreNoteTime:'+muted.notes[0].id)
  assert.equal(await page.inputValue('#noteEdit [name=reminder]'),before.notes[0].reminder)
  await submit('noteEdit')
  assert.deepEqual(await js(()=>[timerList.map(t=>t.type),permitCalls]),[[16],1])
  await js(()=>backup(true))
  await field('password','test-copy-1234')
  await page.check('[name=resumeReminders]')
  await submit('recover')
  assert.equal((await read()).users.length,3)
  assert.deepEqual(await js(()=>timerList.map(t=>t.type).sort((a,b)=>a-b)),[0,5,8,15,16])
  assert.equal((await active()).dialogue,true)
  assert.equal((await active()).name,'Утро & вечер · копия 2')
  assert.equal(await js(()=>restoredProfileName(p).name),'Утро & вечер · копия 3')
  assert.deepEqual(await js(()=>restoredProfileName({id:'alpha1234',name:'Второй · копия qwer · копия 1234'})),{name:'Второй',copy:0})
  assert.equal(await js(()=>profileCallName({id:'betaxyz1',name:'Своё · копия 0022'})),'Своё · копия 0022')
  assert.equal(await js(()=>profileCallName({id:1234,name:'Своё · копия 1234'})),'Своё · копия 1234')
  assert(await js(()=>{const v=restoredProfileName({id:'clean1',name:'а'+'😃'.repeat(44)});return v.name.length===63&&v.name.endsWith('😃')}))
  assert.equal((await active()).coachAI,false)
  assert.equal(await js(()=>sent.length),0)
  assert.equal(await js(()=>permitCalls),2)
  assert.equal((await read()).users[0].name,before.name)
  await js(()=>{
   for(const edit of [
    u=>{u.tasks[0].time='bad'},
    u=>{u.days['2026-99-81']=day()},
    u=>{u.days[today()].study=[]},
    u=>{u.days[today()].food[0].batch.portion=900},
    u=>{u.tasks[0].snoozeAt='oops'},
    u=>{u.notes[0].id='<id>'},
    u=>{u.quiet=['25:00','13:00']},
    u=>{u.personalSteps.vape='f'.repeat(141)},
    u=>{u.personalSteps.other='invalid'},
    u=>{u.goalArchive.habits.push(u.goalArchive.habits[0])},
    u=>{u.goalArchive.studies[0].goal=-1}
   ]){
    const u=JSON.parse(oldData);edit(u);transferResult(p.id,JSON.stringify(u))
   }
   transferResult(p.id,'error')
   const u=JSON.parse(oldData)
   u.days[today()].snap='12345678123456781234567812345678'
   const yes=window.confirm
   window.confirm=()=>false
   transferResult(p.id,JSON.stringify(u))
   window.confirm=yes
  })
  assert.equal((await read()).users.length,3)
  assert.equal((await js(()=>erased)).length,1)
  assert.deepEqual(errors,[])
  console.log('PASS profile backup, reminder opt-in, invalid files, cancel')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
