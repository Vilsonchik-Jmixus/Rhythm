'use strict'
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
const date='2026-04-14'
async function check(browser,old){
 const {page,errors,click,send,active,submit,field}=await createApp(browser,{width:360,height:720})
 const run=fn=>page.evaluate(fn)
 const receipt=async text=>{
  await send(text)
  await click('saveReview')
  const m=(await active()).messages.at(-1)
  assert.ok(m.changes?.length,text)
  if(old)await run(()=>{
   for(const a of p.messages.at(-1).changes){
    for(const k of ['delta','prevTime','time','linked'])delete a[k]
   }
   save()
  })
  return m.id
 }
 try{
  await click('later')
  await run(()=>go('chat'))
  const a=await receipt('Выпил 250 мл воды')
  const b=await receipt('Выпил 300 мл воды')
  const c=await receipt('Выпил 400 мл воды')
  await click('undoLog:'+b)
  assert.equal((await active()).days[date].water,650)
  await click('undoLog:'+a)
  assert.equal((await active()).days[date].water,400)
  await page.reload()
  await run(()=>go('chat'))
  await click('undoLog:'+c)
  assert.equal((await active()).days[date].water,undefined)
  const s=await receipt('Прошёл 1000 шагов')
  assert.doesNotMatch((await active()).messages.at(-1).logged,/мин/)
  const t=await receipt('Прошёл 2000 шагов')
  await click('undoLog:'+s)
  assert.equal((await active()).days[date].steps,2000)
  await click('undoLog:'+t)
  assert.equal((await active()).days[date].steps,undefined)
  const sleep=await receipt('Спал 7 часов')
  await run(()=>extraTime+=30*60000)
  const sleep2=await receipt('Спал 8 часов')
  await click('undoLog:'+sleep2)
  assert.equal((await active()).days[date].sleep,7)
  if(!old)assert.equal((await active()).days[date].sleepTime,'09:10')
  await run(()=>go('health'))
  await field('note','Сделал перерыв')
  await submit('health')
  await run(()=>go('chat'))
  assert.equal((await active()).days[date].sleep,7)
  const sleep3=await receipt('Спал 9 часов')
  await click('undoLog:'+sleep)
  assert.equal((await active()).days[date].sleep,9)
  await click('undoLog:'+sleep3)
  assert.equal((await active()).days[date].sleep,undefined)
  assert.equal((await active()).days[date].sleepTime,undefined)
  const mark=await receipt('Сегодня без вейпа')
  const habit=(await active()).habits.find(h=>h.tag==='vape')
  await run(()=>go('goals'))
  await click('habit:'+habit.id);await click('mark:'+habit.id+':skip')
  await run(()=>go('chat'))
  await click('undoLog:'+mark)
  assert.equal((await active()).days[date].habits[habit.id],'skip')
  assert.doesNotMatch((await active()).messages.at(-1).logged,/Отменено/)
  if(!old){
   const intake=await receipt('Выпил 330 мл воды')
   await run(()=>waterPanel())
   await click('addWater:250')
   await click('undoLog:'+intake)
   assert.equal((await active()).days[date].water,250)
   const newer=await receipt('Выпил 200 мл воды')
   await run(()=>waterPanel())
   await field('water','510')
   await submit('waterEdit')
   await click('undoLog:'+newer)
   assert.equal((await active()).days[date].water,510)
   assert.match(await page.innerText('#toast'),/свежие данные/)
  }else{
   // Version 2.3 recorded totals without a linked lessons array.
   await run(()=>{
    Object.assign(day().study,{eng:15,dev:31})
    for(const [type,prev,after] of [['eng',null,15],['dev',6,31]]){
     p.messages.push({id:'msg'+type,date,logged:'Минуты',changes:[{id:uid(),type,s:date,prev,after}]})
    }
    save();render()
   })
   await click('undoLog:msgeng')
   await click('undoLog:msgdev')
   assert.deepEqual((await active()).days[date].study,{dev:6})
  }
  await page.reload()
  assert.equal((await active()).days[date].habits[habit.id],'skip')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function recover(browser,signals){
 const {page,errors,click,send,active,field,submit}=await createApp(browser,{width:360,height:720})
 const run=fn=>page.evaluate(fn)
 try{
  await click('later')
  await run(()=>{
   p.tasks.push({id:'origin1',day:date,time:'13:15',kind:'duo',subject:'chess',title:'Шахматы',state:'todo',mins:10,remind:true,snoozeAt:+new Date(date+'T13:15')})
   save();go('chat')
  })
  await send('Прошёл урок шахмат за 10 минут')
  await submit('lessonReport')
  const m=(await active()).messages.at(-1)
  assert.ok(m.changes[0].previous.remind)
  await run(()=>{
   const copy=JSON.stringify(p)
   Ritm.transfer=id=>transferResult(id,copy)
   backup(true)
  })
  if(signals)await page.check('#recover [name=resumeReminders]')
  await field('password','test-copy-1234')
  await submit('recover')
  await run(()=>go('chat'))
  await click('undoLog:'+m.id)
  await page.reload()
  const t=(await active()).tasks[0]
  assert.deepEqual([t.state,t.remind,!!t.snoozeAt],['todo',signals,signals])
  assert.deepEqual(await run(()=>timerList.map(x=>x.type)),signals?[13]:[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  for(const old of [true,false]){
   await check(b,old);console.log('PASS out-of-order undo, manual corrections',old?'legacy':'current')
   await recover(b,old);console.log('PASS reminders after restore and undo',old?'on':'off')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
