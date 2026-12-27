'use strict'
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function check(browser,width){
 const {page,errors,click,field,submit,send,active,snap}=await createApp(browser,{width,height:720})
 const run=f=>page.evaluate(f),goTo=t=>page.evaluate(t=>go(t),t)
 try{
  await click('later');await goTo('study')
  await click('newStudy')
  await field('title',' Шахматы ');await field('goal',10);await submit('goal')
  assert.deepEqual((await active()).studies,[{id:'chess',name:'Шахматы',goal:10}])
  await goTo('chat')
  await send('Прошёл урок шахмат за десять минут')
  await submit('lessonReport')
  await goTo('study')
  assert.match(await page.innerText('#page'),/10 из 10 мин/)
  assert.equal(await page.locator('#focus option').filter({hasText:'Шахматы'}).count(),1)
  await snap('goal-'+width)
  await click('newStudy');await field('title','CHESS');await field('goal',15);await submit('goal')
  assert.deepEqual((await active()).studies.map(t=>[t.id,t.goal]),[['chess',15]])
  await click('minutes:music')
  await click('studyGoal:music')
  await submit('goal')
  assert.deepEqual((await active()).studies.map(t=>[t.id,t.goal]),[['chess',15],['music',10]])
  await click('newStudy');await field('title','История');await field('goal',20);await submit('goal')
  assert.equal((await active()).studies[2].name,'История')
  const yesterday=await run(()=>shift(today(),-1))
  await run(()=>{
   p.studies.push({id:'local-id',name:'Математика',goal:20})
   const d=day(shift(today(),-1));d.study['local-id']=9;d.lessons=[{source:'timer',topic:'local-id',amount:9}]
   p.studies.push({id:'custom',name:'Английский',goal:13});d.study.custom=12;d.study.eng=7
   save()
  })
  await page.reload()
  const restored=await run(()=>p)
  assert.deepEqual(restored.days[yesterday].study,{math:9,custom:12,eng:7})
  assert.equal(restored.days[yesterday].lessons[0].topic,'math')
  assert.equal(await run(()=>studyTitles().custom),'Английский · своя цель')
  assert.equal(await run(()=>studyTitles().eng),'Английский')
  await run(()=>{
   const r=p.reminders.find(r=>r.type===2);r.on=true;r.time='13:15';r.days='1234567'
   p.tasks.push({id:'today-lesson',day:today(),time:'13:15',mins:10,state:'todo',kind:'duo',subject:'eng',title:'Английский',remind:true})
   p.tasks.push({id:'tomorrow-lesson',day:shift(today(),1),time:'15:15',mins:10,state:'todo',kind:'duo',subject:'eng',title:'Английский',remind:true})
   save()
  })
  assert.deepEqual(await run(()=>timerList.filter(t=>[2,11].includes(t.type)).map(t=>[t.type,t.skip||t.date])),[[2,'2026-04-14'],[11,'2026-04-14'],[11,'2026-04-15']])
  await goTo('agenda')
  assert.equal(await page.locator('[data-act="alarm:2"]').count(),0)
  await click('task:today-lesson');await click('taskSkip:today-lesson')
  assert.deepEqual(await run(()=>timerList.filter(t=>[2,11].includes(t.type)).map(t=>[t.type,t.skip||t.date])),[[2,'2026-04-14'],[11,'2026-04-15']])
  await click('moveDay:7')
  assert.equal(await page.locator('[data-act="alarm:2"]').count(),1)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390]){await check(b,width);console.log('PASS subject goals',width)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
