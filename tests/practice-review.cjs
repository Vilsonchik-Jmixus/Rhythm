'use strict'
const assert=require('node:assert/strict')
const {createApp,launch}=require('./webview.cjs')

async function exercise(browser,width,large){
 const {page,click,field,submit,snap,active,errors,dialogs}=await createApp(browser,{
  width,height:width===320?627:720,accounts:{items:[{id:'offline',type:'openai',name:'Test'}],chat:'offline'}
 })
 const run=fn=>page.evaluate(fn)
 const chooseDay=async date=>{
  await click('date');await field('date',date);await submit('pickDate');await click('learn')
 }
 const check=async label=>{
  if(large)await run(()=>{
   const nodes=[...$('sheet').querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of nodes){el.style.setProperty('font-size',size*1.35+'px','important');el.dataset.scaled='1'}
  })
  const issues=await run(()=>{
   const root=$('sheet'),bad=[]
   if(root.scrollWidth>root.clientWidth+1)bad.push(root.id)
   for(const el of root.querySelectorAll('button,h2,b,label,.big,textarea')){
    const box=el.getBoundingClientRect()
    if(box.width&&(box.left< -2||box.right>innerWidth+2||el.scrollWidth>el.clientWidth+3))
     bad.push(el.dataset.act||el.className||el.tagName)
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  await snap('practice-'+width+(large?'-135-':'-')+label)
 }
 try{
  await click('later');await click('hub');await click('go:study');await click('learn')
  const word=await run(()=>currentWord),wrong=(word+7)%30
  await check('start')
  // Four passes in one day used to move the due date from 16 to 28 April.
  for(let i=0;i<4;i++){
   await click('quiz:'+word)
   assert.equal(await page.getAttribute('#wordPrompt','lang'),'en')
   await click('guess:'+word)
   assert.deepEqual((await active()).cards[word],{level:1,next:'2026-04-16'})
   assert.equal(await run(()=>day().quiz),'ok')
   if(i===1)assert.match(await page.textContent('#sheet'),/Тренировка/)
   await click('learn')
  }
  await click('quiz:'+word);await click('guess:'+wrong)
  assert.deepEqual((await active()).cards[word],{level:1,next:'2026-04-16'})
  assert.equal(await run(()=>day().quiz),'ok')
  await click('learn')
  const before=await active()
  await run(()=>window.back());await chooseDay('2026-03-15')
  assert.equal(await run(()=>currentWord),word)
  await click('quiz:'+word);await click('guess:'+wrong)
  assert.deepEqual(await run(()=>p.cards),before.cards)
  assert.equal(await run(()=>day().quiz),undefined)
  assert.deepEqual((await active()).ledger,before.ledger)
  await check('past')
  await click('hide');await chooseDay('2026-04-15')
  assert.equal(await page.locator('#sheet [data-act^="quiz:"]').count(),0)
  assert.equal(await run(()=>$('solution').elements.code.readOnly),true)
  await click('hide');await chooseDay('2026-04-14')
  await click('hide')

  // Existing profiles keep the old {level,next} shape. Invalid and unknown cards are not questions.
  await run(()=>{
   Object.assign(p.cards,{2:{level:0,next:'2026-04-13'},3:{level:2,next:'2026-04-14'},
    4:{level:4,next:'2026-04-15'},5:{level:1,next:'invalid'},999:{level:2,next:'2026-04-11'}})
   save()
  })
  await page.reload();await run(()=>go('study'));await click('learn')
  assert.deepEqual(await run(()=>dueCards()),[2,3])
  await check('queue')
  await click('review')
  assert.equal(await run(()=>currentWord),2)
  await click('guess:9')
  assert.deepEqual((await active()).cards[2],{level:0,next:'2026-04-15'})
  await check('retry')
  await click('quiz:2');await click('guess:2')
  assert.deepEqual((await active()).cards[2],{level:0,next:'2026-04-15'})
  await click('review');assert.equal(await run(()=>currentWord),3)
  await click('guess:3')
  assert.deepEqual((await active()).cards[3],{level:3,next:'2026-04-21'})
  assert.deepEqual(await run(()=>dueCards()),[])
  await click('learn');await click('quiz:'+word);await click('guess:'+word)
  assert.deepEqual((await active()).cards[word],{level:1,next:'2026-04-16'})
  await click('hide');await run(()=>{extraTime+=86400000;window.resumed()})
  assert.equal(await run(()=>date),'2026-04-15')
  await click('learn')
  assert.deepEqual(await run(()=>dueCards()),[2,4])
  await click('review');await click('guess:9');await click('quiz:2');await click('guess:2')
  assert.deepEqual((await active()).cards[2],{level:0,next:'2026-04-16'})
  assert.equal(await run(()=>day().quiz),'again')
  await click('review');await click('guess:4')
  assert.deepEqual((await active()).cards[4],{level:4,next:'2026-04-29'})
  assert.equal(await run(()=>day().quiz),'again')
  assert.deepEqual(await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false).cards),(await active()).cards)
  await click('learn')

  // Reviewing uses what was typed, and never starts a provider request.
  const initial='first_version()',edited='new_version()'
  assert.equal(await page.isDisabled('[data-act=reviewCode]'),true)
  await field('code',initial);await submit('solution')
  await field('code',edited)
  assert.equal(await page.innerText('[data-act=reviewCode]'),'Сохранить и проверить с ИИ')
  await page.locator('[data-act=reviewCode]').scrollIntoViewIfNeeded()
  await check('review')
  await click('reviewCode')
  assert.deepEqual(dialogs,[])
  assert.equal((await active()).days['2026-04-15'].code,edited)
  assert((await page.inputValue('#draft')).endsWith('\n'+edited))
  assert(!(await page.inputValue('#draft')).includes(initial))
  assert.deepEqual(await run(()=>[sent,coachDraft,medical,attachment]),[[],true,false,''])
  await click('send')
  assert.match(await page.textContent('#sheet'),/new_version\(\)/)
  assert.doesNotMatch(await page.textContent('#sheet'),/first_version\(\)/)
  await click('hide')

  // Keep a different draft and its attachment on cancellation. Saving the solution still succeeds.
  await run(()=>{
   setCurrentDraft({text:'Личный черновик',file:'data:application/pdf;base64,JVBERi0=',medical:true})
   go('study')
  })
  await click('learn')
  const source='\nif a < 3:\n    print("<button> & проверка")\n'
  await field('code',source)
  await click('codeTask')
  assert.equal(await page.inputValue('#solution [name=code]'),source)
  await run(()=>{window.originalDialog=window.confirm;window.confirm=()=>false})
  try{await click('reviewCode')}finally{await run(()=>{window.confirm=window.originalDialog;delete window.originalDialog})}
  assert.equal(await page.inputValue('#solution [name=code]'),source)
  assert.equal((await active()).days['2026-04-15'].code,source)
  assert.deepEqual(await run(()=>[draft,attachment,medical]),['Личный черновик','data:application/pdf;base64,JVBERi0=',true])
  await click('reviewCode')
  assert.equal(dialogs.length,1);assert.match(dialogs[0],/Заменить черновик/)
  assert((await page.inputValue('#draft')).endsWith(source))
  assert.deepEqual(await run(()=>[attachment,medical,coachDraft]),['',false,true])
  await run(()=>{setCurrentDraft(null);go('study')});await click('learn')
  assert.equal(await page.inputValue('#solution [name=code]'),source)
  await field('code','   ')
  assert(await page.isDisabled('[data-act=reviewCode]'))
  await field('code','retry_version()')
  await run(()=>window.failSave=true);await click('reviewCode')
  assert(await page.isVisible('#writeProblem'))
  assert.equal((await active()).days['2026-04-15'].code,source)
  assert.equal(await run(()=>draft),'')
  await run(()=>window.failSave=false);await page.click('#retrySave')
  assert.equal((await active()).days['2026-04-15'].code,'retry_version()')
  assert.deepEqual(await run(()=>[sent,p.messages,draft]),[[],[],''])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  for(const [width,large] of [[320,false],[360,false],[320,true]]){
   await exercise(browser,width,large)
   console.log('PASS practice-review',width,large?'135%':'100%')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
