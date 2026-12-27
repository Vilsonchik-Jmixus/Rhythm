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
   p.name='Утро & вечер'
   Object.assign(p,{autoWatch:true,autoBalance:true,coachAI:true,dialogue:true,voiceConsent:'fake',balance:63})
   p.visits.push({id:uid(),title:'Обследование',lead:30,when:today()+'T16:00',mins:30,done:false})
   p.tasks.push({id:uid(),day:today(),time:'16:45',title:'Проект «А & Б»',kind:'project',state:'todo',mins:15,remind:true})
   p.notes.push({id:uid(),day:today(),time:'08:15',title:'Моё <важное>',text:'x > y & «А»',reminder:today()+'T17:00'})
   p.reminders[0].on=true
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
  assert.equal((await read()).users.length,2)
  assert.equal(muted.notes[0].text,'x > y & «А»')
  assert.equal(muted.notes[0].savedReminder,before.notes[0].reminder)
  assert.equal(muted.notes[0].reminder,'')
  assert.equal(muted.tasks[0].remind,false)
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
  assert.deepEqual(await js(()=>timerList.map(t=>t.type).sort((a,b)=>a-b)),[0,5,15,16])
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
    u=>{u.quiet=['25:00','13:00']}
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
