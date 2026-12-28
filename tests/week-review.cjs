'use strict'
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
const stub={items:[{id:'slot',type:'openai',name:'Тест'}],chat:'slot'}
async function scenario(browser,width,large){
 const {page,errors,click,send,field,active,submit,snap}=await createApp(browser,{width,height:width===320?596:792})
 const run=f=>page.evaluate(f),goTo=t=>page.evaluate(t=>go(t),t)
 const text=()=>page.innerText('#sheet')
 const inspect=async name=>{
  if(large)await run(()=>{
   const spans=[...document.querySelectorAll('#sheet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of spans)el.style.setProperty('font-size',size*1.35+'px','important')
  })
  const overflow=await run(()=>[...document.querySelectorAll('#sheet,.week-top,.week-chart,.week-fact,.week-habit,.habit-dates')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth]))
  assert.deepEqual(overflow,[],name)
  assert.doesNotMatch(await text(),/undefined|null|NaN|Модели и голос/)
  await snap('week-'+name+'-'+width+(large?'-large':''))
 }
 try{
  await click('later')
  await goTo('chat')
  await send('Риф, как прошла моя неделя?')
  assert.match(await text(),/Начнём с малого/)
  assert.deepEqual(await run(()=>[sent.length,p.messages.length]),[0,0])
  await click('hide')
  await run(()=>{
   const h={id:'myHabit',name:'Читать перед сном'}
   p.habits.push(h)
   for(let i=0;i<4;i++)day(shift(date,-i)).habits[h.id]=i===2?'no':'yes'
   day(shift(date,-4)).habits[h.id]='skip'
   p.firstDay=shift(date,-6);save()
  })
  await send('Итоги недели')
  assert.match(await text(),/4 дня с записями/)
  assert.match(await text(),/3 из 4/)
  assert.equal(await page.locator('#sheet [data-act="weekCoach"]').count(),0)
  await click('week');assert.doesNotMatch(await text(),/Нет записей за неделю/)
  await inspect('habits')
  // Each date in the strip is a read-only navigation target, never a toggle
  // on the unrelated end-of-week date.
  const dayKey=await run(()=>shift(today(),-2))
  const old=await run(()=>JSON.stringify(p.days))
  await page.locator('.habit-dates [data-act="journalDay:'+dayKey+'"]').click()
  assert.equal(await run(()=>date),dayKey)
  assert.equal(await run(()=>JSON.stringify(p.days)),old)
  assert.match(await page.innerText('.timeline'),/Сегодня нет/)
  await goTo('today')
  await run(()=>{
   p.habits.push({id:'sensitive',name:'Личное название привычки'})
   day().habits.sensitive='yes'
   p.notes.push({id:'private',day:date,time:'20:00',title:'Закрытый заголовок',text:'Содержимое заметки'})
   for(const [i,subject,mins,time] of [[6,'music',9,'19:00'],[4,'music',0,'19:30'],[2,'music',10,'19:00'],[1,'chess',0,'13:15']]){
    const s=shift(date,-i),d=day(s)
    const t={day:s,time,id:'done'+i,kind:'duo',subject,state:'done',logged:mins||null,mins:10,finished:time,result:'Личный отзыв об уроке'}
    p.tasks.push(t)
    if(mins)addLessonMinutes(d,subject,mins,t.id)
    d.sleep=7.5
   }
   day().food.push({id:'1',title:'Без веса',k:null},{id:'2',title:'Каша',k:444})
   day(shift(date,-1)).food.push({id:'3',title:'Рис',k:320})
   save();render()
  })
  const rollup=await run(()=>weeklyStats())
  assert.equal(rollup.metrics.study.sum,19)
  assert.deepEqual(rollup.subjects,[{id:'music',title:'Музыка',mins:19},{id:'chess',title:'Шахматы',mins:0}])
  assert.equal(rollup.metrics.food.avg,320)
  assert.equal(rollup.metrics.food.count,1)
  assert.equal(rollup.partial.filter(Boolean).length,1)
  assert.equal(rollup.done.length,4)
  assert.deepEqual(await run(()=>preferredPeriod(weeklyStats())),{time:'19:00',label:'вечер',n:3,named:'Музыка'})
  const start=await run(()=>JSON.stringify([p.tasks,p.reminders,p.routine]))
  await goTo('journal');await click('week')
  await inspect('overview')
  assert.match(await text(),/19 мин/)
  assert.match(await text(),/Шахматы/)
  assert.match(await text(),/4 урока/)
  assert.equal(await page.locator('.week-check').count(),2)
  await click('weekTasks');await click('weekPlanDay:'+dayKey)
  assert.equal(await run(()=>date),dayKey)
  assert.match(await page.innerText('#page'),/Музыка/)
  await goTo('today');await goTo('journal');await click('week')
  await click('weekSubject:chess')
  assert.match(await text(),/без минут/)
  const yesterday=await run(()=>shift(today(),-1))
  await click('journalDay:'+yesterday)
  assert.equal(await run(()=>date),yesterday)
  assert.match(await page.innerText('.timeline'),/Шахматы/)
  await goTo('today');await goTo('journal')
  await click('week');await click('metric:food')
  assert.match(await text(),/Дни с пропусками калорий/)
  await inspect('meals')
  await click('weekOnPhone')
  assert.doesNotMatch(await text(),/Закрытый заголовок|Содержимое заметки|Личный отзыв об уроке/)
  await inspect('coach')
  await click('tryLessonTime')
  assert.equal(await page.inputValue('[name=time]'),'19:00')
  await inspect('pref')
  await click('hide')
  assert.equal((await active()).lessonTime,undefined)
  await goTo('chat');await send('Что я успел за неделю?')
  await click('tryLessonTime');await submit('lessonPreference')
  assert.equal((await active()).lessonTime,'19:00')
  assert.equal(await run(()=>JSON.stringify([p.tasks,p.reminders,p.routine])),start)
  await page.reload();await goTo('study')
  await click('duo');await click('pickDuo:math')
  assert.equal(await page.inputValue('[name=time]'),'19:00')
  await click('hide')
  await goTo('chat');await send('Обсудим мою неделю')
  await click('tryLessonTomorrow')
  assert.equal(await page.inputValue('[name=time]'),'19:00')
  assert.equal(await page.inputValue('[name=subject]'),'')
  assert.equal(await page.isChecked('input[name=remind]'),false)
  await click('hide');assert.equal(await run(()=>p.tasks.length),4)
  await run(()=>weekPattern());await click('lessonPref');await click('clearLessonTime')
  assert.equal((await active()).lessonTime,undefined)
  assert.equal(await run(()=>sent.length),0)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function edgeCases(browser){
 const {page,errors,click,send,active}=await createApp(browser,{accounts:stub})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>{
   p.habits=[{name:'Личная привычка',id:'h'}]
   day().habits.h='yes'
   day().food.push({id:'1',k:167,title:'Секретное блюдо',time:'09:10'})
   p.hideNutrition=true
   p.tasks.push(...[0,1,2].map(n=>({id:'t'+n,kind:'duo',subject:'eng',state:'done',day:date,time:'19:00',mins:10})))
   p.tasks.push({id:'other',kind:'project',title:'Секретное дело',day:date,state:'done',time:'19:30',mins:5})
   p.notes.push({id:'n',text:'Секретная заметка',title:'Личное',day:date,time:'12:00'})
   p.readAloud=true;window.lastSpeech='';window.stops=0
   Ritm.readAloud=(id,s)=>{lastSpeech=s;window.readAloudStatus(id,'playing')};Ritm.stopReading=()=>stops++
   save();go('chat')
  })
  assert.equal(await run(()=>preferredPeriod(weeklyStats())),null)
  assert.equal(await run(()=>weeklyStats().metrics.study.count),0)
  await send('Разбери мою неделю')
  assert.equal(await run(()=>sent.length),0)
  await click('readAloud:week')
  assert.match(await run(()=>lastSpeech),/3 урока/)
  assert.doesNotMatch(await run(()=>lastSpeech),/Секрет|ккал|167/)
  await click('week')
  assert.equal(await run(()=>stops),1)
  assert.match(await page.innerText('.week-top'),/3 урока/)
  assert.equal(await page.locator('#sheet [data-act="metric:food"]').count(),0)
  await click('weekCoach')
  const draft=await page.inputValue('#draft')
  assert.match(draft,/Английский 3 урока/)
  assert.match(draft,/положительных отметок 1 из 1/)
  assert.doesNotMatch(draft,/привычка|Секрет|167|ккал/)
  assert.equal(await run(()=>sent.length),0)
  await click('send');assert.equal(await run(()=>sent.length),0)
  await click('hide')
  assert.equal(await run(()=>['напомни завтра разобрать неделю','Меню на неделю','Что мне купить на неделю?','Заметка. Итоги недели','Как будет выглядеть следующая неделя?'].some(weekIntent)),false)
  assert.equal(await run(()=>{
   p.tasks[1].day=shift(date,-1);p.tasks[2].day=shift(date,-2);p.tasks[2].reportOnly=true;
   return preferredPeriod(weeklyStats())
  }),null)
  assert.equal(await run(()=>{p.dayPlans[shift(date,1)]={rest:true};return tomorrowIdea()}),null)
  assert.equal(await run(()=>{const s=shift(date,1);p.dayPlans[s]={};p.tasks.push({kind:'duo',day:s,id:'reserved',time:'18:00',state:'todo',mins:10});return tomorrowIdea()}),null)
  assert.equal((await active()).lessonTime,undefined)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  for(const w of [320,390])for(const enlarged of [false,true]){
   await scenario(b,w,enlarged)
   console.log('PASS week',w,enlarged?'135%':'100%')
  }
  await edgeCases(b);console.log('PASS explicit sharing, read aloud, untimed lessons, rest and repeat guards')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
