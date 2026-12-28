'use strict'
const assert=require('node:assert/strict')
const {createApp,launch}=require('./webview.cjs')

const ids=['time','goal','left','days','sum','count']
const answers=['20','>=','goal - done','30','total += n','n >= 10']
const original='print("old")'
const edited='if x < 42:\n    print("</textarea><button>not markup</button>")'
const solved=lang=>ids.map(id=>lang+'-'+id)

async function sizeCheck(page,large,label){
 const issues=await page.evaluate(enlarge=>{
  const sheet=$('sheet'),bad=[]
  if(enlarge){
   const sizes=[...sheet.querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of sizes){
    el.style.setProperty('font-size',size*1.35+'px','important')
    el.dataset.scaled='1'
   }
  }
  if(sheet.scrollWidth>sheet.clientWidth+1)bad.push(sheet.id)
  for(const el of sheet.querySelectorAll('button,h2,h3,summary,.code-tip,pre,textarea,p,.code-meta')){
   const box=el.getBoundingClientRect()
   if(box.width&&(box.left< -2||box.right>innerWidth+2||el.scrollWidth>el.clientWidth+3))
    bad.push(el.dataset.act||el.className||el.tagName)
  }
  return bad
 },large)
 assert.deepEqual(issues,[],label)
}
async function course(browser,width,large){
 const app=await createApp(browser,{width,height:width===320?627:792,access:false})
 const {page,errors,dialogs,click,field,submit,snap,active}=app
 const run=f=>page.evaluate(f),label=width+(large?'-135-':'-')
 const check=async name=>{
  await sizeCheck(page,large,label+name)
  if(name)await snap('code-course-'+label+name)
 }
 const select=async text=>{
  const options=await page.locator('#codePractice .code-option').allTextContents()
  assert.equal(options.length,3)
  assert.ok(options.includes(text),text)
  await click('codeChoice:'+options.indexOf(text))
 }
 try{
  await click('later')
  await run(()=>{
   p.language='Kotlin'
   p.tasks.push({id:'later1',kind:'duo',subject:'eng',state:'todo',title:'Английский',day:date,time:'11:00',mins:10})
   p.focus={id:'eng',date,start:Date.now(),end:Date.now()+25*60000,duration:25}
   day().study.eng=12
   day().code='print("old")'
   save();go('study')
  })
  const baseline=await active()
  assert.equal(baseline.codePractice,undefined)
  await click('learn');await check('entry')
  assert.match(await page.innerText('#practiceStart'),/Python и JavaScript/)
  await field('code',edited)
  await click('codePractice');await check('first')
  assert.equal(await page.locator('#practiceHome').isVisible(),false)
  assert.equal(await page.getAttribute('[data-act="codeLanguage:py"]','aria-pressed'),'true')
  assert.match(await page.innerText('.code-example'),/print\(mins\)/)
  assert.doesNotMatch(await page.innerText('#sheet'),/old|not markup/)
  await run(()=>window.back())
  assert.equal(await page.inputValue('#solution [name=code]'),edited)
  assert.equal((await active()).days['2026-04-14'].code,original)
  assert.deepEqual(dialogs,[])
  await click('codePractice');await click('codeHint')
  assert.match(await page.innerText('#codeTip'),/минуты/)
  await click('codeHint');await check('hint')
  assert.match(await page.innerText('#codeTip'),/mins = mins \+ 8/)
  await click('codeReveal')
  assert.equal(await page.innerText('#codeFeedback'),'Разбор')
  assert.deepEqual(await active(),baseline)
  await click('codeRetry');await select('8')
  assert.equal(await page.innerText('#codeFeedback'),'Проверим вместе')
  assert.match(await page.innerText('#codeReason'),/12 минут/)
  assert.deepEqual(await active(),baseline)
  await check('wrong')
  await click('codeRetry')
  for(const lang of ['py','js']){
   if(lang==='js')await click('codeLanguage:js')
   const before=lang==='js'?solved('py'):[]
   assert.equal(await page.getAttribute('[data-act="codeLanguage:'+lang+'"]','aria-pressed'),'true')
   for(const [i,answer] of answers.entries()){
    assert.match(await page.innerText('.code-meta'),new RegExp('Решено '+i+' из 6'))
    assert.match(await page.innerText('.code-example'),lang==='js'?/console\.log/:/print\(/)
    if(i===1)assert.equal(await page.getAttribute('[data-act="codeChoice:0"]','aria-label'),'больше или равно')
    await check(i===2||i===5?lang+'-'+ids[i]:'')
    await select(answer)
    assert.equal(await page.innerText('#codeFeedback'),'Верно!')
    assert.ok((await page.innerText('#codeReason')).length>=40)
    if([1,2,4,5].includes(i))assert.equal(await page.innerText('.code-example mark'),answer)
    assert.deepEqual((await active()).codePractice,{lang,solved:[...before,...solved(lang).slice(0,i+1)]})
    await check(i===5?lang+'-done':'')
    if(i===0){
     await click('codeRetry')
     await select(answer)
     assert.deepEqual((await active()).codePractice.solved,[...before,lang+'-time'])
    }
    if(i<5)await click('codeSelect:'+(i+1))
   }
  }
  assert.match(await page.innerText('#codePractice'),/Решены все 12 заданий на двух языках/)
  assert.equal(await page.locator('#codePractice [data-act="codeBack"].action').count(),1)
  await page.locator('.code-index summary').click();await check('index')
  await click('codeSelect:4');await select('total -= n')
  assert.match(await page.innerText('#codeReason'),/−5/)
  await click('codeReveal')
  assert.equal(await page.innerText('.code-example mark'),'total += n')
  await click('codeBack')
  assert.match(await page.innerText('#practiceStart'),/JavaScript · решено 6 из 6/)
  const done=await active()
  assert.deepEqual(done,{...baseline,codePractice:{lang:'js',solved:[...solved('py'),...solved('js')]}})
  assert.equal(await page.inputValue('#solution [name=code]'),edited)
  assert.equal(await page.locator('#solution button').count(),1)
  await submit('solution')
  assert.equal((await active()).days['2026-04-14'].code,edited)
  assert.deepEqual(await run(()=>[sent,duolingoOpened,permitCalls,draft]),[[],0,0,''])
  assert.deepEqual(await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false).codePractice),done.codePractice)
  await page.reload();await run(()=>go('study'));await click('learn')
  assert.equal(await page.inputValue('#solution [name=code]'),edited)
  assert.match(await page.innerText('.daily-code h2'),/Kotlin/)
  await click('reviewCode')
  assert.ok((await page.inputValue('#draft')).endsWith(edited))
  assert.match(await page.inputValue('#draft'),/Kotlin/)
  assert.deepEqual(await run(()=>[sent,duolingoOpened,p.messages]),[[],0,[]])
  assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[])
 }finally{await page.close()}
}
async function chatAndProfiles(browser){
 const {page,click,errors,dialogs,active}=await createApp(browser,{width:320,height:627,
  accounts:{items:[{id:'offline',type:'openai',name:'Test'}],chat:'offline'}})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>{
   p.trainer=false;p.hideReef=true;p.still=true;p.noLocal=true;p.language='JS'
   save();go('chat')
   setCurrentDraft({text:'Личный черновик',file:'data:application/pdf;base64,JVBERi0=',medical:true});render()
  })
  const draft=await run(()=>currentDraft())
  await click('chatTools');await click('codePractice')
  assert.equal(await page.getAttribute('[data-act="codeLanguage:js"]','aria-pressed'),'true')
  await click('codeHint')
  assert.equal(await page.locator('#codePractice .reef').count(),0)
  await click('codeChoice:1')
  assert.equal(await page.locator('#codePractice .reef').count(),0)
  await click('codeBack')
  assert.deepEqual(await run(()=>currentDraft()),draft)
  assert.deepEqual(await run(()=>[sent,p.messages,p.tasks,day().study]),[[],[],[],{}])
  const first=await active()
  assert.deepEqual(first.codePractice,{lang:'js',solved:['js-time']})
  await click('chatTools');await click('codePractice')
  assert.match(await page.innerText('.code-meta'),/Шаг 2/)
  await click('codeLanguage:py')
  assert.match(await page.innerText('.code-meta'),/Шаг 1/)
  await click('codeBack')
  assert.equal(await run(()=>{
   const variants=[{},[],{lang:'go',solved:[]},{lang:['js'],solved:[]},{lang:'py',solved:'py-sum'},
    {lang:'py',solved:['py-sum','py-sum']},{lang:'py',solved:['py-unknown']},{lang:'js',solved:[],code:'чужой текст'}]
   return variants.every(codePractice=>{
    try{restoreProfile({...JSON.parse(JSON.stringify(p)),codePractice},false);return false}catch{return true}
   })
  }),true)
  await run(()=>{
   setCurrentDraft(null);window.first=p.id
   const u=fresh('Новый');u.ready3=true;db.users.push(u);login(u.id);go('study')
  })
  await click('learn');await click('codePractice')
  assert.match(await page.innerText('.code-meta'),/Решено 0 из 6/)
  await click('codeChoice:1');await click('codeBack');await click('hide')
  assert.deepEqual((await active()).codePractice,{lang:'py',solved:['py-time']})
  await run(()=>login(first))
  assert.deepEqual((await active()).codePractice,{lang:'py',solved:['js-time']})
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[])
 }finally{await page.close()}
}
async function datesAndStorage(browser){
 const {page,click,field,errors,active}=await createApp(browser)
 const run=f=>page.evaluate(f)
 try{
  await click('later');await run(()=>{go('study');date=shift(today(),-1);render()})
  const before=await active()
  await click('learn');await click('codePractice')
  assert.match(await page.innerText('.code-meta'),/Без отметки/)
  await click('codeLanguage:js');await click('codeChoice:1')
  assert.deepEqual(await active(),before)
  await click('codeBack');await click('hide')
  await run(()=>{date=shift(today(),1);render()})
  await click('learn');assert.equal(await page.locator('#practiceHome [data-act="codePractice"]').count(),0)
  await click('hide')
  await run(()=>{date=today();render()})
  await click('learn');await field('code',edited);await click('codePractice')
  await run(()=>{codePracticeClick('codeChoice','99');codePracticeClick('codeLanguage','unknown');codePracticeClick('codeSelect','-2')})
  assert.deepEqual(await active(),before)
  await run(()=>window.failSave=true);await click('codeChoice:1')
  assert.equal(await page.isVisible('#writeProblem'),true)
  assert.equal((await active()).codePractice,undefined)
  await run(()=>window.failSave=false);await page.click('#retrySave')
  assert.deepEqual((await active()).codePractice,{lang:'py',solved:['py-time']})
  assert.equal(await page.inputValue('#solution [name=code]'),edited)
  assert.equal((await active()).days['2026-04-14'].code,undefined)
  assert.deepEqual(await run(()=>[sent,day().study,day().task||false]),[[],{},false])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  for(const [width,large] of [[320,false],[390,false],[320,true],[390,true]]){
   await course(browser,width,large)
   console.log('PASS code-practice',width,large?'135%':'100%')
  }
  await chatAndProfiles(browser);console.log('PASS local chat, profile isolation, restore validation')
  await datesAndStorage(browser);console.log('PASS dates, invalid actions and save recovery')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
