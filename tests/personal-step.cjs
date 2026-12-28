'use strict'
// Synthetic users, a mock request bridge and local assets only.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function offline(browser){
 const {page,errors,click,field,submit,send,active}=await createApp(browser,{width:320,height:627})
 try{
  await click('later');await click('go:chat');await click('habitPicker')
  const examples=[
   ['smoke','Хочу закурить','Пройтись по двору'],
   ['vape','Тянет к вейпу','А'.repeat(140)],
   ['drink','Хочу выпить энергетик','Включить любимый трек'],
   ['alcohol','Тянет к алкоголю','Позвонить другу']
  ]
  for(const [kind,,text] of examples){
   await click('quit:'+kind);await click('personalStep:'+kind)
   await field('step',text);await submit('personalStepEdit')
  }
  await click('hide')
  const saved=await active()
  assert.equal(saved.habits.length,0)
  for(const [kind,phrase,text] of examples){
   await send(phrase)
   await click('revealPersonalStep')
   assert.equal(await page.textContent('#myStep'),text,kind)
   assert(await page.evaluate(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1))
   await click('hide')
  }
  assert.deepEqual(await active(),saved)
  await click('habitPicker');await click('quit:drink');await click('personalStep:drink')
  await click('erasePersonalStep')
  const remaining={...saved.personalSteps}
  delete remaining.drink
  assert.deepEqual((await active()).personalSteps,remaining)
  assert.deepEqual(await page.evaluate(()=>[sent,p.messages,timerList]),[[],[],[]])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function exercise(browser,width,large){
 const account={id:'mock',type:'openai',name:'Test'}
 const {page,errors,dialogs,click,field,submit,send,read,active,snap}=await createApp(browser,{
  width,height:width===320?627:792,animate:large,accounts:{items:[account],chat:'mock'}
 })
 const run=fn=>page.evaluate(fn)
 const original='Выйти на воздух <личное> & «веранда»'
 const edited='Поставить любимую песню на кухне'
 const other='Посмотреть на огни за окном'
 const memo='Личная заметка о тяге'
 const privateText=[original,edited,other,memo]
 const checkPrivate=data=>{
  for(const text of privateText)assert(!JSON.stringify(data).includes(text),text)
 }
 const checkLayout=async label=>{
  if(large)await run(()=>{
   const sizes=[...$('sheet').querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of sizes){
    el.style.setProperty('font-size',size*1.35+'px','important')
    el.dataset.scaled='1'
   }
  })
  const issues=await run(()=>{
   const sheet=$('sheet'),bad=[]
   if(sheet.scrollWidth>sheet.clientWidth+1)bad.push('sheet')
   for(const el of sheet.querySelectorAll('button,h2,h3,label,input,textarea,.step-reminder,p')){
    const box=el.getBoundingClientRect()
    if(box.width&&(box.left< -2||box.right>innerWidth+2||el.scrollWidth>el.clientWidth+3))
     bad.push([el.tagName,el.name||el.dataset.act||el.className,el.scrollWidth,el.clientWidth])
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  await snap('personal-step-'+width+(large?'-135-':'-')+label)
 }
 try{
  await click('later')
  await run(()=>{
   p.trainer=false;p.noLocal=true
   p.focus={id:'eng',date:today(),start:Date.now(),end:Date.now()+600000,duration:10}
   save();render()
  })
  await click('go:chat');await click('habitPicker');await click('quit:smoke')
  const before=await active(),notifications=await run(()=>timerList)
  assert.equal(before.personalSteps,undefined)
  await click('urge')
  assert.equal(await page.locator('#myStep').count(),0)
  await click('hide')
  await run(()=>quit('smoke'));await click('personalStep:smoke')
  assert.equal(await page.inputValue('[name=step]'),'')
  assert.equal(await page.locator('[data-act=erasePersonalStep]').count(),0)
  await checkLayout('editor')
  await field('step','   ');await submit('personalStepEdit')
  await run(()=>savePersonalStep({step:'a'.repeat(141)}))
  assert.equal((await active()).personalSteps,undefined)
  await field('step','Передумал');await click('hide')
  assert.equal((await active()).personalSteps,undefined)
  assert(!JSON.stringify(await read()).includes('Передумал'))
  await run(()=>quit('smoke'));await click('personalStep:smoke')
  await field('step','  '+original+'  ');await submit('personalStepEdit')
  assert.deepEqual((await active()).personalSteps,{smoke:original})
  assert.deepEqual(await run(()=>[p.habits,p.messages,day().uses||[]]),[[],[],[]])
  checkPrivate(await page.innerText('#sheet'))
  assert.deepEqual(await run(()=>timerList),notifications)
  await page.reload();await run(()=>go('chat'))

  // The quiet minute has no kind, no step and no side effects, even after revealing a hint.
  const saved=await active()
  await send('Хочу закурить')
  checkPrivate(await page.textContent('#sheet'))
  assert.equal(await page.getAttribute('[data-act=revealPersonalStep]','aria-expanded'),'false')
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),original)
  assert.equal(await page.locator('#myStep *').count(),0)
  await checkLayout('chat')
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),'')
  await click('revealPersonalStep');await click('quietSupport')
  assert.equal(await page.locator('#myStep').count(),0)
  checkPrivate(await run(()=>[$('urgeBreak').session,document.body.textContent,draft,p.messages,timerList,sent]))
  await run(()=>extraTime+=61000)
  await page.locator('#sheetTitle').filter({hasText:'Пауза завершена'}).waitFor()
  await click('hide')
  assert.deepEqual(await active(),saved)
  assert.deepEqual(await run(()=>timerList),notifications)
  assert.deepEqual(await run(()=>sent),[])
  for(const text of ['Сейчас тянет','Хочу покурить','Тянет к вейпу','Хочу выпить энергетик','Тянет к алкоголю']){
   await send(text)
   assert.equal(await page.locator('#myStep').count(),0,text)
   await click('hide')
  }
  await send('Сейчас тянет');await click('recordSupport:smoke')
  await field('urge',7);await field('memo',memo)
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),original)
  await run(()=>{
   Object.defineProperty(document,'hidden',{value:true,configurable:true})
   document.dispatchEvent(new Event('visibilitychange'))
   delete document.hidden
   document.dispatchEvent(new Event('visibilitychange'))
   window.resumed()
  })
  assert.equal(await page.textContent('#myStep'),'')
  assert.equal(await page.getAttribute('[data-act=revealPersonalStep]','aria-expanded'),'false')
  assert.equal(await page.inputValue('#urgeForm [name=urge]'),'7')
  assert.equal(await page.inputValue('#urgeForm [name=memo]'),memo)
  await click('pauseReef');await click('pauseEnd');await click('hide')
  assert.deepEqual(await active(),saved)

  await run(()=>{p.hideReef=true;p.still=true;render();quit('smoke')})
  await click('personalStep:smoke')
  assert.equal(await page.inputValue('[name=step]'),original)
  await field('step',edited)
  await run(()=>window.failSave=true);await submit('personalStepEdit')
  assert(await page.isVisible('#writeProblem'))
  assert.equal((await active()).personalSteps.smoke,original)
  await run(()=>window.failSave=false);await page.click('#retrySave')
  assert.deepEqual((await active()).personalSteps,{smoke:edited})
  assert(!JSON.stringify(await read()).includes(original))
  await run(()=>quit('smoke'));await click('urge');await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),edited)
  assert.equal(await page.locator('#sheet .reef').count(),0)
  await checkLayout('tracker')
  await field('memo',memo);await submit('urgeForm')
  const entry=await run(()=>day().uses[0])
  assert.equal(entry.note,memo)
  assert(!JSON.stringify(entry).includes(edited))
  assert.deepEqual(await run(()=>sent),[])
  // A deliberately approved mock request with history and health must omit both step and memo.
  await click('habitCoach:smoke')
  checkPrivate(await page.innerText('#habitReview'))
  await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),edited)
  await click('habitReviewAI')
  checkPrivate(await page.inputValue('#draft'))
  await click('send');await page.check('#ctx')
  await page.click('#sheet details.optional > summary');await page.check('#healthData')
  checkPrivate(await run(()=>$('sheet').contextData))
  await click('confirmSend')
  await page.locator('#thread .waiting').waitFor({state:'hidden'})
  assert.equal(await run(()=>sent.length),1)
  checkPrivate(await run(()=>[sent,p.messages,p.memory,timerList,Array.from(volatileForms)]))

  // A second profile can keep a different hint for the same kind.
  await run(()=>{
   const u=fresh('Другой профиль');u.ready3=true;db.users.push(u);login(u.id);go('chat')
  })
  const second=await active()
  assert.notEqual(before.id,second.id)
  await send('Хочу закурить')
  assert.equal(await page.locator('#myStep').count(),0)
  await click('hide');await run(()=>quit('smoke'));await click('personalStep:smoke')
  assert.equal(await page.inputValue('[name=step]'),'')
  await field('step',other);await submit('personalStepEdit')
  await page.evaluate(id=>{login(id);go('chat')},before.id)
  await send('Хочу закурить');await click('revealPersonalStep')
  assert.equal(await page.textContent('#myStep'),edited)
  assert.equal(await page.locator('#sheet .reef').count(),0)
  await click('hide')
  await run(()=>{date=shift(today(),-1);quit('smoke')});await click('urge')
  assert.equal(await page.locator('#myStep').count(),0)
  await click('hide');await run(()=>{date=today();quit('smoke')})
  await click('personalStep:smoke')
  await run(()=>{
   const accept=window.confirm
   window.confirm=()=>false
   try{supportChatClick('erasePersonalStep')}finally{window.confirm=accept}
  })
  assert.equal((await active()).personalSteps.smoke,edited)
  await click('erasePersonalStep')
  assert.equal((await active()).personalSteps,undefined)
  assert.deepEqual((await read()).users.find(u=>u.id===second.id).personalSteps,{smoke:other})
  assert(!JSON.stringify(await read()).includes(edited))
  await click('urge');assert.equal(await page.locator('#myStep').count(),0)
  checkPrivate(dialogs)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  await offline(browser)
  console.log('PASS personal-step offline, 4 kinds')
  for(const [width,large] of [[320,false],[320,true],[390,false]]){
   await exercise(browser,width,large)
   console.log('PASS personal-step',width,large?'135%':'100%')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
