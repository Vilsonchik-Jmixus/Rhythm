'use strict'
const assert=require('node:assert/strict')
const {createApp,launch}=require('./webview.cjs')

const accounts={items:[{id:'mock',type:'openai',name:'Test'}],chat:'mock'}
const memo='Личная ситуация в дневнике'
const step='Выйти на воздух <личное> & посмотреть на облака'
const personal='Моя личная цель'
const privateWords=[memo,step,personal,'Совсем другая привычка','Чужая подсказка']
function privateCheck(value){
 const raw=JSON.stringify(value)
 for(const word of privateWords)assert(!raw.includes(word),word)
}
const questions={
 vape:'Как у меня с вейпом за неделю?',
 smoke:'Риф, как у меня дела с сигаретами за последние 7 дней?',
 alcohol:'Покажи статистику по алкоголю за 7 дней.',
 drink:'Что у меня с энергетиками за неделю?'
}

async function seed(page,kind,withStep){
 await page.evaluate(({kind,step,withStep,memo,personal})=>{
  p.vapeMode='sessions'
  p.trainer=false
  const h=ensureHabit(kind)
  h.name=personal
  if(withStep)p.personalSteps={[kind]:step}
  const entry=(back,fields,topic=kind)=>{
   const s=shift(date,-back),d=day(s)
   recordHabitEntry(d,{id:uid(),kind:topic,unit:modeKey(topic),at:s+'T08:20',paid:0,urge:0,n:0,note:memo,...fields},topic===kind?h:null)
  }
  day().habits[h.id]='yes';day(shift(date,-1)).habits[h.id]='yes'
  entry(0,{urge:8,pause:{after:4,seconds:23}})
  entry(1,{urge:6,pause:{after:0,seconds:51}})
  entry(2,{urge:'есть'})
  entry(2,{n:3,unit:kind==='vape'?'puffs':modeKey(kind),paid:11.15})
  entry(3,{paid:221.25})
  day(shift(date,-4)).habits[h.id]='skip'
  entry(5,kind==='vape'?{n:0.3,unit:'ml'}:{n:1})
  // Neither another habit on the same day nor a previous week may leak in.
  entry(0,{n:998,paid:843,note:'Совсем другая привычка'},kind==='smoke'?'drink':'smoke')
  entry(7,{n:997,paid:904})
  save();go('chat')
 },{kind,step,withStep,memo,personal})
}

async function localReviews(browser,width,large,kind){
 const connected=kind==='vape'||kind==='alcohol',withStep=kind==='vape'||kind==='smoke'
 const {page,errors,click,field,active,snap,dialogs}=await createApp(browser,{
  width,height:width===320?627:792,accounts:connected?accounts:undefined
 })
 const run=f=>page.evaluate(f)
 const check=async name=>{
  const issues=await page.evaluate(enlarge=>{
   const host=$('sheet'),bad=[]
   if(enlarge){
    const sizes=[...host.querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [el,size] of sizes){el.style.setProperty('font-size',size*1.35+'px','important');el.dataset.scaled='1'}
   }
   if(host.scrollWidth>host.clientWidth+1)bad.push(host.id)
   for(const el of host.querySelectorAll('button,h2,h3,b,.week-advice,p,label,.week-fact,small')){
    const rect=el.getBoundingClientRect()
    if(rect.width&&(rect.left< -2||rect.right>innerWidth+2||el.scrollWidth>el.clientWidth+3))
     bad.push(el.dataset.act||el.className||el.tagName)
   }
   return bad
  },large)
  assert.deepEqual(issues,[],name)
  await snap('habit-coach-'+width+(large?'-135-':'-')+name)
 }
 try{
  await click('later')
  await run(()=>go('chat'))
  await page.fill('#draft',questions[kind])
  assert.match(await page.innerText('#route'),/на телефоне/)
  const blank=await active()
  await click('send')
  assert.equal(await run(()=>$('habitReview').owner.kind),kind)
  assert.equal(await page.inputValue('#draft'),'')
  assert.equal(await run(()=>currentDraft()),null)
  assert.match(await page.innerText('#habitReview'),/записей пока нет/)
  assert.equal(await page.locator('#habitReview .week-fact,[data-act=habitReviewAI]').count(),0)
  assert.deepEqual(await active(),blank)
  await check('empty')
  await click('habitReviewStep')
  assert.equal(await page.inputValue('[name=step]'),'')
  await click('hide')
  assert.deepEqual(await active(),blank)
  await seed(page,kind,withStep)
  if(kind==='drink')await run(()=>{p.hideReef=true;p.still=true;save();render()})
  const before=await active(),notifications=await run(()=>timerList)
  await page.fill('#draft',questions[kind]);await click('send')
  const report=await page.innerText('#habitReview')
  assert.match(report,/8 апр. — 14 апр./)
  assert.match(report,/2 из 4 с отметкой/)
  assert.match(report,/3 за 3 дня/)
  assert.match(report,/Утром.*3 разных дня/)
  assert.match(report,/7 → 2 из 10/)
  assert.match(report,/232,40/)
  assert.doesNotMatch(report,/998|997|843|904|23 сек|51 сек|08:20/)
  if(kind==='vape'){
   assert.match(report,/3 затяжки/);assert.match(report,/0,3 мл/)
   assert.doesNotMatch(report,/сеанс/)
  }
  assert.equal(await page.locator('#habitReview .reef').count(),kind==='drink'?0:1)
  assert.equal(await page.locator('[data-act=habitReviewAI]').count(),connected?1:0)
  assert.equal(await page.locator('#habitReview .week-advice button').count(),1)
  privateCheck(await run(()=>[$('sheet').innerHTML,draft,p.messages,timerList,sent,$('sheet').contextData]))
  await check('review')
  if(withStep){
   await click('revealPersonalStep')
   assert.equal(await page.textContent('#myStep'),step)
   assert.equal(await page.locator('#myStep *').count(),0)
   await check('revealed')
   await run(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));window.resumed()
   })
   assert.equal(await page.textContent('#myStep'),'')
   assert.equal(await page.getAttribute('[data-act=revealPersonalStep]','aria-expanded'),'false')
   await click('hide')
  }else{
   await click('quietSupport')
   const state=await run(()=>$('urgeBreak').session)
   assert.equal(state.quiet,true)
   assert.equal(state.kind,undefined)
   privateCheck(state)
   await click('pauseEnd');await click('hide')
  }
  assert.deepEqual(await active(),before)
  assert.deepEqual(await run(()=>timerList),notifications)
  assert.deepEqual(await run(()=>[draft,transcript,currentDraft(),sent]),['',false,null,[]])
  // Explicit local support is available even if automatic parsing is disabled.
  await run(()=>{p.noLocal=true;save();render()})
  await click('habitPicker');await click('quit:'+kind);await click('urge')
  await field('urge',8);await field('memo',memo)
  await click('support')
  assert.match(await page.innerText('#urgeHelp'),/Я рядом/)
  privateCheck(await page.textContent('#urgeHelp'))
  assert.equal(await page.getAttribute('[data-act=support]','aria-expanded'),'true')
  assert.equal(await page.locator('[data-act=urgeQuestion]').count(),connected?1:0)
  await check('support')
  await click('support')
  assert.equal(await page.textContent('#urgeHelp'),'')
  assert.equal(await page.inputValue('#urgeForm [name=urge]'),'8')
  assert.equal(await page.inputValue('#urgeForm [name=memo]'),memo)
  if(connected){
   await click('support')
   await run(()=>{window.realConfirm=window.confirm;window.confirm=()=>false})
   await click('urgeQuestion')
   assert.equal(await page.inputValue('#urgeForm [name=memo]'),memo)
   await run(()=>window.confirm=window.realConfirm)
   await click('urgeQuestion')
   assert.match(dialogs.at(-1),/без сохранения/)
   privateCheck(await page.inputValue('#draft'))
   assert.match(await page.inputValue('#draft'),/Сейчас мне хочется/)
   assert.equal(await run(()=>coachDraft),true)
  }else{
   await click('pauseReef');await click('pauseEnd')
   assert.equal(await page.inputValue('#pauseForm [name=memo]'),memo)
   await click('hide')
  }
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual((await active()).messages,[])
  assert.deepEqual((await active()).days,before.days)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function edgeCases(browser){
 const {page,click,send,errors,active}=await createApp(browser)
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  const cases=[
   ['Риф, итоги по вейпу за неделю!','vape'],['Сколько дней без алкоголя за семь дней?','alcohol'],
   ['Сколько я выкурил сигарет за неделю?','smoke'],['Сколько выпила энергетиков за неделю?','drink'],
   ['Как дела с сигаретами за 7 дней?','smoke'],['Сколько отметок тяги к вейпу за неделю?','vape'],
   ['Сколько сигарет я выкурил за неделю?','smoke'],['Сколько было дней без алкоголя за неделю?','alcohol']
  ]
  const ignore=['Как бросить курить?','Я выкурил 3 сигареты','Неделя без сигарет','Хочу покурить','Сейчас тянет',
   'Как у меня с вейпом и сигаретами за неделю?','Как у друга с вейпом за неделю?','Не показывай итоги по алкоголю за неделю',
   'Прошлая неделя с вейпом','Как у меня с вейпом за прошлую неделю?','Как у меня с вейпом сегодня?',
   'Напомни обсудить алкоголь за неделю','Вейп','Как у меня с вейпом за месяц?','Как у меня с курением за неделю?',
   'Энергетик 300 мл','Итоги недели','Как у меня с математикой за неделю?',null,'']
  assert.deepEqual(await page.evaluate(data=>data.filter(([s,k])=>habitReviewIntent(s)!==k),cases),[])
  assert.deepEqual(await page.evaluate(data=>data.filter(s=>habitReviewIntent(s)!==''),ignore),[])
  assert.equal(await run(()=>openHabitReview('toString')),false)
  // One burst on a day and tied time windows are not a recurring time of day.
  await run(()=>{
   window.addUrge=(n,time)=>{
    const s=shift(date,-n)
    ;(day(s).uses??=[]).push({kind:'vape',id:uid(),unit:'puffs',n:0,urge:8,at:s+'T'+time})
   }
   for(const time of ['07:10','07:20','08:50'])addUrge(0,time)
  })
  assert.equal(await run(()=>habitStats('vape').common),'')
  await run(()=>{addUrge(1,'07:10');addUrge(2,'07:10')})
  assert.equal(await run(()=>habitStats('vape').commonDays),3)
  await run(()=>{for(let n=0;n<3;n++)addUrge(n,'18:10')})
  assert.equal(await run(()=>habitStats('vape').common),'')
  // Use only the seven calendar dates ending on the date the person selected.
  await page.evaluate(({memo,step})=>{
   p.personalSteps={vape:step}
   date='2026-01-02'
   day('2025-12-27').uses=[{kind:'vape',unit:'puffs',id:'legacy1',n:3,urge:0,at:'2025-12-27T13:00',note:memo}]
   save();go('chat')
  },{memo,step})
  await send(questions.vape)
  const past=await page.innerText('#habitReview')
  assert.match(past,/27 дек. 2025 — 2 янв. 2026/)
  assert.match(past,/3 затяжки/)
  assert.doesNotMatch(past,/Тяга|Отметки тяги|Показать мой шаг|мин/)
  privateCheck(await page.textContent('#habitReview'))
  await click('journalDay:2025-12-27')
  assert.deepEqual(await run(()=>[date,tab]),['2025-12-27','journal'])
  await run(()=>{date='2025-01-01';openHabitReview('vape')})
  assert.match(await page.innerText('#habitReview'),/записей пока нет/)
  await click('date');assert(await page.isVisible('#pickDate'))
  await run(()=>{date=shift(today(),1);openHabitReview('vape')})
  assert.equal(await page.locator('#habitReview').count(),0)
  assert.match(await page.innerText('#sheet'),/День впереди/)
  await run(()=>{date=today();openHabitReview('vape')})
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),step)
  const source=await active()
  await run(()=>{
   const u=fresh('Тестовый профиль');u.ready3=true;u.personalSteps={vape:'Чужая подсказка'}
   db.users.push(u);login(u.id);go('chat')
  })
  assert.notEqual((await active()).id,source.id)
  await send(questions.vape)
  privateCheck(await page.textContent('#habitReview'))
  assert.match(await page.innerText('#habitReview'),/записей пока нет/)
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),'Чужая подсказка')
  await click('hide')
  assert.deepEqual(await run(()=>[p.messages,sent]),[[],[]])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function modelPreview(browser){
 const {page,errors,dialogs,click,send,active}=await createApp(browser,{accounts})
 const run=f=>page.evaluate(f)
 try{
  await click('later');await seed(page,'vape',true)
  // Disabling automatic local parsing still allows an explicitly opened phone review.
  await run(()=>{p.noLocal=true;save();render()})
  await send(questions.vape)
  assert.equal(await page.locator('#habitReview').count(),0)
  assert.equal(await page.locator('[data-act=confirmSend]').count(),1)
  await click('hide')
  await run(()=>{
   setCurrentDraft({text:'Не потерять текст',file:'data:image/png;base64,AA==',medical:true})
   render();quit('vape')
  })
  const original=await run(()=>currentDraft())
  await click('habitCoach:vape')
  assert.deepEqual(await run(()=>currentDraft()),original)
  // A stale account cache cannot launch a draft after disconnection.
  await run(()=>accountsMock.chat='')
  await click('habitReviewAI')
  assert.equal(await page.locator('[data-act=habitReviewAI]').count(),0)
  assert.deepEqual(await run(()=>currentDraft()),original)
  await run(()=>{accountsMock.chat='mock';openHabitReview('vape')})
  await run(()=>{window.realConfirm=window.confirm;window.confirm=()=>false})
  await click('habitReviewAI')
  assert.deepEqual(await run(()=>currentDraft()),original)
  assert(await page.isVisible('#habitReview'))
  await run(()=>{
   window.confirm=window.realConfirm
   day(shift(date,-4)).habits[habitBy('vape').id]='no'
   openHabitReview('vape')
   getDay(shift(date,-2)).uses.find(e=>e.n>0).n=2;save()
  })
  assert.match(await page.innerText('#habitReview'),/за 1 день количество не указано/)
  const before=await active()
  await click('revealPersonalStep')
  await click('habitReviewAI')
  assert.match(dialogs.at(-1),/Заменить черновик/)
  const draftText=await page.inputValue('#draft')
  assert.match(draftText,/Вейп/)
  assert.match(draftText,/2 затяжки/);assert.match(draftText,/0,3 мл/)
  assert.match(draftText,/Дней без употребления — 2 из 5/)
  assert.match(draftText,/За 1 день количество не указано/)
  assert.match(draftText,/Отметок тяги — 3/)
  assert.doesNotMatch(draftText,/3 затяжки|08:20|08:|2026|апр|232|11,15|221|руб|₽|из 10|сек|пауз|утром|data:image/i)
  privateCheck(draftText)
  assert.deepEqual(await run(()=>[medical,attachment,coachDraft,sent]),[false,'',true,[]])
  const revised=draftText+'\nОтветь одним предложением.'
  await page.fill('#draft',revised);await click('send')
  assert.match(await page.textContent('#sheet'),/Ответь одним предложением/)
  assert.equal(await page.isChecked('#ctx'),false)
  assert.equal(await page.isChecked('#healthData'),false)
  assert.equal(await page.locator('#aiLog').count(),0)
  privateCheck(await run(()=>$('sheet').contextData))
  assert.deepEqual(await run(()=>sent),[])
  await click('hide')
  assert.equal(await page.inputValue('#draft'),revised)
  await click('send');await click('confirmSend')
  await page.locator('#thread .waiting').waitFor({state:'hidden'})
  assert.deepEqual(await run(()=>sent.map(q=>q.input.at(-1).content[0].text)),[revised])
  privateCheck(await run(()=>[sent,p.messages,timerList,Array.from(volatileForms)]))
  assert.deepEqual((await active()).days,before.days)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{
  await edgeCases(browser)
  console.log('PASS habit-coach phrases, repeated times, calendar range, private profile switch')
  await modelPreview(browser)
  console.log('PASS habit-coach noLocal, attachments, updated totals, editable draft and explicit approval')
  for(const args of [[320,false,'smoke'],[320,true,'vape'],[390,false,'drink'],[390,true,'alcohol']]){
   await localReviews(browser,...args)
   console.log('PASS habit-coach',args[2],args[0],args[1]?'135%':'100%')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
